import { useEffect, useMemo, useState } from 'react';
import type { CSSProperties, PointerEvent } from 'react';
import {
  CARD_BY_ID,
  CHARACTER_DEFS,
  ENEMY_BY_ID,
  ENEMY_DEFS,
  EVENT_BY_ID,
  POTION_BY_ID,
  RELIC_BY_ID,
  RELIC_DEFS,
  TALISMAN_BY_ID,
  TALISMAN_DEFS
} from './game/content';
import {
  abandonRun,
  buyShopCard,
  buyShopPotion,
  buyShopRelic,
  chooseEvent,
  completeReward,
  endTurn,
  enterNode,
  getCardDef,
  getCurrentActMap,
  getIntentText,
  leaveEvent,
  leaveShop,
  navigate,
  playCard,
  removeShopCard,
  rerollRewardCards,
  restRemoveCard,
  restHeal,
  restUpgrade,
  rewardRerollCost,
  skipRewardCard,
  startNewRun,
  getDailyChallengeSeed,
  statusLabel,
  takeRewardCard,
  usePotion,
  visibleDeck
} from './game/engine';
import {
  loadSave,
  mergeRunIntoSave,
  persistSave,
  resetProgress
} from './game/storage';
import { audioManager } from './game/audio';
import { downloadSave, uploadSave, validateSaveData } from './game/saveExport';
import { ACHIEVEMENTS, checkAchievements, formatProgress, type Achievement } from './game/achievements';
import type { CardDef, CardInstance, CharacterClass, MapNode, NodeType, RunState, SaveData, Screen, StatusMap } from './game/types';

type ShellScreen = 'menu' | 'codex' | 'settings' | 'achievements';
type CardTiltStyle = CSSProperties & {
  '--tilt-x': string;
  '--tilt-y': string;
  '--shine-x': string;
  '--shine-y': string;
};

const neutralCardTilt: CardTiltStyle = {
  '--tilt-x': '0deg',
  '--tilt-y': '0deg',
  '--shine-x': '50%',
  '--shine-y': '35%'
};

const nodeGlyph: Record<string, string> = {
  battle: '剑',
  elite: '煞',
  event: '异',
  shop: '市',
  rest: '息',
  boss: '魁'
};

const nodeText: Record<string, string> = {
  battle: '战斗',
  elite: '精英',
  event: '事件',
  shop: '商店',
  rest: '休息',
  boss: '首领'
};

const screenTitle: Record<Screen, string> = {
  menu: '主菜单',
  map: '荒路图',
  combat: '战斗',
  reward: '战利',
  shop: '鬼市',
  event: '异闻',
  rest: '歇脚',
  codex: '图鉴',
  settings: '设置',
  victory: '通关',
  defeat: '败退'
};

const nodeDetails: Record<
  NodeType,
  {
    title: string;
    description: string;
    risk: string;
    reward: string;
    action: string;
    hints: string[];
  }
> = {
  battle: {
    title: '荒路遇妖',
    description: '野雾里有影子贴地而行，普通妖物会拦路试探你的牌组节奏。',
    risk: '低到中等伤害，适合积攒铜钱和卡牌。',
    reward: '战利、卡牌三选一，可能见到遗物。',
    action: '拔剑前行',
    hints: ['脚印很浅，妖物多半先手试探。', '若牌组偏慢，优先保留防御牌。', '这类岔路通常能稳定补强牌组。']
  },
  elite: {
    title: '精怪盘踞',
    description: '路边旧祠无风自响，精怪占据此处，胜后往往能拿到更重的机缘。',
    risk: '高伤害与异常状态，可能逼出休息点治疗。',
    reward: '更高铜钱、稀有牌和遗物机会。',
    action: '叩祠挑战',
    hints: ['铃声三短一长，像是在催战。', '有遗物支撑时，这里是拉开强度的机会。', '生命偏低时，先看后续是否接休息点。']
  },
  event: {
    title: '异闻夜谈',
    description: '灯下有人讲旧事，也可能是一场专门等你的试探。',
    risk: '选择会带来失血、诅咒或失去铜钱。',
    reward: '可能获得删牌、升级、遗物或稀有牌。',
    action: '掀帘问异',
    hints: ['纸窗后有人影，却没有脚。', '事件适合修整牌组结构。', '有些代价现在疼，后面会省很多麻烦。']
  },
  shop: {
    title: '鬼市开摊',
    description: '铜灯照着湿漉漉的摊布，商贩会卖牌、遗物，也能替你除去一张旧牌。',
    risk: '没有战斗风险，但会消耗铜钱。',
    reward: '定向购买卡牌、遗物或删牌。',
    action: '入市交易',
    hints: ['铜钱越多，鬼市越像一场捷径。', '删掉弱牌通常比多买一张普通牌更稳。', '折扣遗物会影响之后几层的打法。']
  },
  rest: {
    title: '破庙歇脚',
    description: '檐下香灰未冷，可以调息回血，也能研符升级或焚去一张牌。',
    risk: '没有直接危险，但会消耗一次强化机会。',
    reward: '治疗、升级或删牌，稳住后续路线。',
    action: '入庙歇脚',
    hints: ['火盆还热，适合整理牌组。', '若生命安全，升级关键牌收益更高。', '删牌能让核心组合更快出现。']
  },
  boss: {
    title: '城隍倒影',
    description: '路尽处水面倒悬，首领守着本幕出口。',
    risk: '持续高压、多阶段意图，检验整幕构筑。',
    reward: '通过本幕，进入更深的夜。',
    action: '踏入倒影',
    hints: ['倒影比本体先动。', '进首领前确认牌组有稳定防御。', '遗物、升级和删牌都会在这里兑现。']
  }
};

export default function App() {
  const [save, setSave] = useState<SaveData>(() => loadSave());
  const [run, setRun] = useState<RunState | undefined>(() => save.currentRun);
  const [shellScreen, setShellScreen] = useState<ShellScreen>('menu');
  const [selectedCharacter, setSelectedCharacter] = useState<CharacterClass>('taoist');

  useEffect(() => {
    if ('serviceWorker' in navigator && import.meta.env.PROD) {
      const registerSw = () => {
        navigator.serviceWorker.register('/sw.js').catch(() => {
          // Service Worker registration failure is non-critical
        });
      };
      window.addEventListener('load', registerSw, { once: true });
      if (document.readyState === 'complete') {
        registerSw();
      }
    }
  }, []);

  useEffect(() => {
    persistSave(save);
  }, [save]);

  useEffect(() => {
    if (!run) return;
    setSave((current) => mergeRunIntoSave(current, run));
  }, [run]);

  const startRun = () => {
    const seed = `夜行-${Date.now().toString(36)}`;
    setRun(startNewRun(seed, selectedCharacter));
    setShellScreen('menu');
  };

  const startDailyChallenge = () => {
    const seed = getDailyChallengeSeed();
    setRun(startNewRun(seed, selectedCharacter, 5));
    setShellScreen('menu');
  };

  if (!run) {
    return (
      <main className={`app-shell ${save.settings.reducedMotion ? 'reduced-motion' : ''}`}>
        {shellScreen === 'menu' && (
          <MainMenu
            save={save}
            selectedCharacter={selectedCharacter}
            onSelectCharacter={setSelectedCharacter}
            onNewRun={startRun}
            onDailyChallenge={startDailyChallenge}
            onContinue={() => setRun(save.currentRun)}
            onCodex={() => setShellScreen('codex')}
            onSettings={() => setShellScreen('settings')}
            onAchievements={() => setShellScreen('achievements')}
          />
        )}
        {shellScreen === 'codex' && <Codex save={save} onBack={() => setShellScreen('menu')} />}
        {shellScreen === 'achievements' && <AchievementsScreen save={save} onBack={() => setShellScreen('menu')} />}
        {shellScreen === 'settings' && (
          <Settings
            save={save}
            onBack={() => setShellScreen('menu')}
            onChange={setSave}
            onReset={() => {
              const next = resetProgress();
              setSave(next);
              setRun(undefined);
            }}
            audioState={audioManager.getState()}
            onAudioToggle={() => audioManager.toggleMute()}
            onBgmVolumeChange={(v) => audioManager.setBgmVolume(v)}
            onSfxVolumeChange={(v) => audioManager.setSfxVolume(v)}
            onExportSave={() => downloadSave(save)}
            onImportSave={async () => {
              const data = await uploadSave();
              if (data && validateSaveData(data.saveData)) {
                setSave(data.saveData);
              }
            }}
          />
        )}
      </main>
    );
  }

  return (
    <main className={`app-shell ${save.settings.reducedMotion ? 'reduced-motion' : ''}`}>
      <GameChrome
        run={run}
        save={save}
        setRun={setRun}
        setSave={setSave}
        onNewRun={startRun}
        onExit={() => {
          setRun(undefined);
          setShellScreen('menu');
        }}
      />
    </main>
  );
}

function MainMenu({
  save,
  selectedCharacter,
  onSelectCharacter,
  onNewRun,
  onDailyChallenge,
  onContinue,
  onCodex,
  onSettings,
  onAchievements
}: {
  save: SaveData;
  selectedCharacter: CharacterClass;
  onSelectCharacter: (c: CharacterClass) => void;
  onNewRun: () => void;
  onDailyChallenge: () => void;
  onContinue: () => void;
  onCodex: () => void;
  onSettings: () => void;
  onAchievements: () => void;
}) {
  const currentRun = save.currentRun;
  const coverCards = ['taomu_sword', 'paper_guard', 'bell_strike'];

  return (
    <section className="menu-screen">
      <div className="cover-ambient" aria-hidden="true">
        <span className="fog fog-a" />
        <span className="fog fog-b" />
        <span className="paper-fleck fleck-a" />
        <span className="paper-fleck fleck-b" />
      </div>

      <div className="cover-copy">
        <div className="title-mark">夜行录</div>
        <p className="menu-kicker">水墨志怪 Roguelike 卡牌</p>
        <h1>志怪牌旅</h1>
        <p className="menu-lead">持符入夜，沿荒路斩妖、问异、逛鬼市，直到城隍倒影现身。</p>

        <div className="character-select">
          <h3>选择职业</h3>
          <div className="character-grid">
            {CHARACTER_DEFS.map((char) => (
              <button
                key={char.id}
                className={`character-card ${selectedCharacter === char.id ? 'selected' : ''}`}
                onClick={() => onSelectCharacter(char.id)}
              >
                <strong>{char.name}</strong>
                <span>{char.description}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="menu-actions cover-actions">
          {currentRun && (
            <button className="primary-action" onClick={onContinue}>
              继续行旅
            </button>
          )}
          <button className="primary-action" onClick={onNewRun}>
            新开一局
          </button>
          <button className="daily-challenge" onClick={onDailyChallenge}>
            每日挑战
          </button>
          <button onClick={onCodex}>图鉴</button>
          <button onClick={onAchievements}>成就</button>
          <button onClick={onSettings}>设置</button>
        </div>
        {currentRun && (
          <div className="continue-strip">
            <strong>未完行旅</strong>
            <span>第 {currentRun.act} 幕</span>
            <span>第 {currentRun.floor} 层</span>
            <span>
              命 {currentRun.hp}/{currentRun.maxHp}
            </span>
            <span>铜钱 {currentRun.gold}</span>
          </div>
        )}
        <div className="menu-ledger">
          <span>通关 {save.completedRuns}</span>
          <span>已识卡牌 {save.unlockedCardIds.length}</span>
          <span>已见遗物 {save.seenRelicIds.length}</span>
        </div>
      </div>

      <div className="cover-stage" aria-hidden="true">
        <div className="moon-seal">怪</div>
        <div className="ink-ridge ridge-back" />
        <div className="ink-ridge ridge-front" />
        <div className="gate-shadow">
          <span />
          <span />
        </div>
        <div className="lantern lantern-left" />
        <div className="lantern lantern-right" />
        <div className="spirit-silhouette">
          <span />
        </div>
      </div>

      <aside className="cover-side">
        <div className="route-preview" aria-label="夜路节点预览">
          {['战', '异', '市', '息', '首'].map((label, index) => (
            <span key={`${label}-${index}`}>{label}</span>
          ))}
        </div>
        <div className="cover-card-fan">
          {coverCards.map((cardId) => (
            <CardView key={cardId} card={cardId} />
          ))}
        </div>
        <div className="cover-note">
          <strong>今夜签</strong>
          <span>灯尽前，别让牌堆里只剩诅咒。</span>
        </div>
      </aside>
    </section>
  );
}

function GameChrome({
  run,
  save,
  setRun,
  setSave,
  onNewRun,
  onExit
}: {
  run: RunState;
  save: SaveData;
  setRun: (updater: RunState | undefined | ((current: RunState | undefined) => RunState | undefined)) => void;
  setSave: (updater: SaveData | ((current: SaveData) => SaveData)) => void;
  onNewRun: () => void;
  onExit: () => void;
}) {
  const [selectedEnemyUid, setSelectedEnemyUid] = useState<string | undefined>();
  const [selectedDeckUid, setSelectedDeckUid] = useState<string | undefined>();

  useEffect(() => {
    if (run.combat && !run.combat.enemies.some((enemy) => enemy.uid === selectedEnemyUid && enemy.hp > 0)) {
      setSelectedEnemyUid(run.combat.enemies.find((enemy) => enemy.hp > 0)?.uid);
    }
  }, [run.combat, selectedEnemyUid]);

  const updateRun = (next: RunState) => setRun(next);
  const backScreen = run.previousScreen && run.previousScreen !== run.screen ? run.previousScreen : 'map';

  return (
    <>
      <header className="topbar">
        <button className="brand-button" onClick={() => updateRun(navigate(run, 'map'))}>
          夜行录
        </button>
        <div className="run-stats">
          <span>第 {run.act} 幕</span>
          <span>第 {run.floor} 层</span>
          <span>
            命 {run.hp}/{run.maxHp}
          </span>
          <span>铜钱 {run.gold}</span>
          <span>种子 {run.seed}</span>
        </div>
        <nav className="top-actions">
          <button onClick={() => updateRun(navigate(run, 'map'))}>地图</button>
          <button onClick={() => updateRun(navigate(run, 'codex'))}>图鉴</button>
          <button onClick={() => updateRun(navigate(run, 'settings'))}>设置</button>
          <button onClick={() => updateRun(abandonRun(run))}>弃局</button>
        </nav>
      </header>

      <section className={`game-layout ${save.settings.compactCards ? 'compact-cards' : ''}`}>
        <div className="main-stage">
          <h2>{screenTitle[run.screen]}</h2>
          {run.screen === 'map' && <MapScreen run={run} onEnter={(nodeId) => updateRun(enterNode(run, nodeId))} />}
          {run.screen === 'combat' && run.combat && (
            <CombatScreen
              run={run}
              selectedEnemyUid={selectedEnemyUid}
              onSelectEnemy={setSelectedEnemyUid}
              onPlay={(handIndex) => updateRun(playCard(run, handIndex, selectedEnemyUid))}
              onEndTurn={() => updateRun(endTurn(run))}
              onUsePotion={(potionUid) => updateRun(usePotion(run, potionUid, selectedEnemyUid))}
            />
          )}
          {run.screen === 'reward' && (
            <RewardScreen
              run={run}
              onTakeCard={(cardId) => updateRun(takeRewardCard(run, cardId))}
              onReroll={() => updateRun(rerollRewardCards(run))}
              onSkip={() => updateRun(skipRewardCard(run))}
              onContinue={() => updateRun(completeReward(run))}
            />
          )}
          {run.screen === 'shop' && (
            <ShopScreen
              run={run}
              selectedDeckUid={selectedDeckUid}
              onSelectDeck={setSelectedDeckUid}
              onBuyCard={(index) => updateRun(buyShopCard(run, index))}
              onBuyPotion={(index) => updateRun(buyShopPotion(run, index))}
              onBuyRelic={(index) => updateRun(buyShopRelic(run, index))}
              onRemove={() => selectedDeckUid && updateRun(removeShopCard(run, selectedDeckUid))}
              onLeave={() => updateRun(leaveShop(run))}
            />
          )}
          {run.screen === 'event' && (
            <EventScreen
              run={run}
              onChoose={(choiceId) => updateRun(chooseEvent(run, choiceId))}
              onLeave={() => updateRun(leaveEvent(run))}
            />
          )}
          {run.screen === 'rest' && (
            <RestScreen
              run={run}
              selectedDeckUid={selectedDeckUid}
              onSelectDeck={setSelectedDeckUid}
              onHeal={() => updateRun(restHeal(run))}
              onUpgrade={() => updateRun(restUpgrade(run, selectedDeckUid))}
              onRemove={() => updateRun(restRemoveCard(run, selectedDeckUid))}
            />
          )}
          {run.screen === 'codex' && (
            <Codex save={save} onBack={() => updateRun(navigate(run, backScreen))} />
          )}
          {run.screen === 'settings' && (
            <Settings
              save={save}
              onBack={() => updateRun(navigate(run, backScreen))}
              onChange={setSave}
              onReset={() => {
                const next = resetProgress();
                setSave(next);
                setRun(undefined);
              }}
              audioState={audioManager.getState()}
              onAudioToggle={() => audioManager.toggleMute()}
              onBgmVolumeChange={(v) => audioManager.setBgmVolume(v)}
              onSfxVolumeChange={(v) => audioManager.setSfxVolume(v)}
              onExportSave={() => downloadSave(save, run)}
              onImportSave={async () => {
                const data = await uploadSave();
                if (data && validateSaveData(data.saveData)) {
                  setSave(data.saveData);
                  if (data.currentRun) {
                    setRun(data.currentRun);
                  }
                }
              }}
            />
          )}
          {run.screen === 'victory' && <EndScreen title="夜尽天明" body="城隍倒影散入晨雾，本次行旅通关。" onNewRun={onNewRun} onExit={onExit} />}
          {run.screen === 'defeat' && <EndScreen title="灯灭路断" body="这一次，志怪把你的名字写回了夜里。" onNewRun={onNewRun} onExit={onExit} />}
        </div>
        {!['codex', 'settings', 'victory', 'defeat'].includes(run.screen) && (
          <DeckSidebar run={run} selectedDeckUid={selectedDeckUid} onSelectDeck={setSelectedDeckUid} />
        )}
      </section>
    </>
  );
}

function MapScreen({ run, onEnter }: { run: RunState; onEnter: (nodeId: string) => void }) {
  const map = getCurrentActMap(run);
  const positions = useMemo(() => mapNodePositions(map.rows), [map.rows]);
  const nodes = useMemo(() => map.rows.flat(), [map.rows]);
  const defaultSelectedNodeId =
    run.availableNodeIds[0] ??
    nodes.find((node) => !run.completedNodeIds.includes(node.id))?.id ??
    nodes[0]?.id;
  const [selectedNodeId, setSelectedNodeId] = useState<string | undefined>(defaultSelectedNodeId);
  const [hintIndex, setHintIndex] = useState(0);
  const selectedNode = nodes.find((node) => node.id === selectedNodeId);
  const selectedDetail = selectedNode ? nodeDetails[selectedNode.type] : undefined;
  const selectedAvailable = selectedNode ? run.availableNodeIds.includes(selectedNode.id) : false;
  const selectedCompleted = selectedNode ? run.completedNodeIds.includes(selectedNode.id) : false;
  const selectedPosition = selectedNode ? positions[selectedNode.id] : undefined;

  useEffect(() => {
    if (!selectedNodeId || !nodes.some((node) => node.id === selectedNodeId)) {
      setSelectedNodeId(defaultSelectedNodeId);
      setHintIndex(0);
    }
  }, [defaultSelectedNodeId, nodes, selectedNodeId]);

  return (
    <div className="map-board">
      <div className="map-atmosphere" aria-hidden="true">
        <span />
        <span />
      </div>
      <svg className="map-lines" viewBox="0 0 100 100" aria-hidden="true">
        {nodes.flatMap((node) =>
          node.connections.map((targetId) => {
            const start = positions[node.id];
            const end = positions[targetId];
            const active = selectedNodeId === node.id || selectedNodeId === targetId;
            return (
              <line
                key={`${node.id}-${targetId}`}
                className={active ? 'active' : undefined}
                x1={start.x}
                y1={start.y}
                x2={end.x}
                y2={end.y}
              />
            );
          })
        )}
      </svg>
      {selectedPosition && <span className="map-focus-ring" style={{ left: `${selectedPosition.x}%`, top: `${selectedPosition.y}%` }} />}
      {nodes.map((node) => {
        const position = positions[node.id];
        const available = run.availableNodeIds.includes(node.id);
        const completed = run.completedNodeIds.includes(node.id);
        const selected = selectedNodeId === node.id;
        return (
          <button
            key={node.id}
            type="button"
            className={`map-node ${node.type} ${available ? 'available' : ''} ${completed ? 'completed' : ''} ${selected ? 'selected' : ''} ${!available && !completed ? 'locked' : ''}`}
            style={{ left: `${position.x}%`, top: `${position.y}%` }}
            onClick={() => {
              setSelectedNodeId(node.id);
              setHintIndex(0);
            }}
            onDoubleClick={() => {
              if (available) onEnter(node.id);
            }}
            aria-pressed={selected}
            title={nodeText[node.type]}
          >
            <span>{nodeGlyph[node.type]}</span>
            <small>{nodeText[node.type]}</small>
            <i className="node-spark" />
          </button>
        );
      })}
      {selectedNode && selectedDetail && (
        <aside className="map-detail-panel">
          <header>
            <span className={`detail-glyph ${selectedNode.type}`}>{nodeGlyph[selectedNode.type]}</span>
            <div>
              <h3>{selectedDetail.title}</h3>
              <small>
                第 {selectedNode.row + 1} 道 / {selectedNode.col + 1} 标 · {nodeText[selectedNode.type]}
              </small>
            </div>
            <em className={selectedAvailable ? 'open' : selectedCompleted ? 'done' : 'locked'}>
              {selectedAvailable ? '可前往' : selectedCompleted ? '已走过' : '未连通'}
            </em>
          </header>
          <p>{selectedDetail.description}</p>
          <div className="detail-switches">
            {['观气', '听铃', '记路'].map((label, index) => (
              <button
                key={label}
                type="button"
                className={hintIndex === index ? 'selected' : ''}
                onClick={() => setHintIndex(index)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="omen-scroll">{selectedDetail.hints[hintIndex]}</div>
          <dl className="node-proscons">
            <div>
              <dt>风险</dt>
              <dd>{selectedDetail.risk}</dd>
            </div>
            <div>
              <dt>收获</dt>
              <dd>{selectedDetail.reward}</dd>
            </div>
          </dl>
          <footer>
            <button
              type="button"
              className="primary-action"
              disabled={!selectedAvailable}
              onClick={() => onEnter(selectedNode.id)}
            >
              {selectedAvailable ? selectedDetail.action : selectedCompleted ? '旧路已沉' : '待路脉显现'}
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedNodeId(defaultSelectedNodeId);
                setHintIndex(0);
              }}
            >
              看可走路口
            </button>
          </footer>
        </aside>
      )}
    </div>
  );
}

function CombatScreen({
  run,
  selectedEnemyUid,
  onSelectEnemy,
  onPlay,
  onEndTurn,
  onUsePotion
}: {
  run: RunState;
  selectedEnemyUid?: string;
  onSelectEnemy: (uid: string) => void;
  onPlay: (handIndex: number) => void;
  onEndTurn: () => void;
  onUsePotion: (potionUid: string) => void;
}) {
  const combat = run.combat;
  const [pileView, setPileView] = useState<'draw' | 'discard' | 'exhaust' | undefined>();
  const [showPotions, setShowPotions] = useState(false);
  
  if (!combat) {
    return <div className="combat-screen">加载中...</div>;
  }
  const pileCards =
    pileView === 'draw'
      ? combat.drawPile
      : pileView === 'discard'
        ? combat.discardPile
        : pileView === 'exhaust'
          ? combat.exhaustPile
          : [];
  const pileTitle = pileView === 'draw' ? '抽牌堆' : pileView === 'discard' ? '弃牌堆' : '消耗堆';

  return (
    <div className="combat-screen">
      <div className="enemy-row">
        {combat.enemies.map((enemy) => (
          <button
            key={enemy.uid}
            className={`enemy-panel ${selectedEnemyUid === enemy.uid ? 'selected' : ''} ${enemy.hp <= 0 ? 'dead' : ''}`}
            disabled={enemy.hp <= 0}
            onClick={() => onSelectEnemy(enemy.uid)}
          >
            <div className="enemy-sigil" />
            <strong>{ENEMY_BY_ID[enemy.enemyId].name}</strong>
            <HealthBar current={enemy.hp} max={enemy.maxHp} />
            <span>格挡 {enemy.block}</span>
            <span className={`intent ${enemy.move.intent}`}>{getIntentText(enemy)}</span>
            <StatusLine statuses={enemy.statuses} />
          </button>
        ))}
      </div>

      <div className="player-ribbon">
        <div className="orb">灵力 {combat.energy}</div>
        <HealthBar current={run.hp} max={run.maxHp} />
        <span>格挡 {combat.block}</span>
        <StatusLine statuses={combat.playerStatuses} />
        <button className="primary-action" onClick={onEndTurn}>
          结束回合
        </button>
      </div>

      <div className="hand-row">
        {combat.hand.map((card, index) => {
          const def = getCardDef(card);
          return (
            <CardView
              key={card.uid}
              card={card}
              disabled={combat.energy < def.cost}
              onClick={() => onPlay(index)}
            />
          );
        })}
      </div>

      <div className="combat-ledger">
        <button onClick={() => setPileView('draw')}>抽牌 {combat.drawPile.length}</button>
        <button onClick={() => setPileView('discard')}>弃牌 {combat.discardPile.length}</button>
        <button onClick={() => setPileView('exhaust')}>消耗 {combat.exhaustPile.length}</button>
        <button onClick={() => setShowPotions(!showPotions)}>药水 {run.potions.length}</button>
        <span>第 {combat.turn} 回合</span>
      </div>

      {showPotions && (
        <section className="potion-panel">
          <header>
            <h3>药水</h3>
            <button onClick={() => setShowPotions(false)}>关闭</button>
          </header>
          {run.potions.length > 0 ? (
            <div className="potion-grid">
              {run.potions.map((potion) => {
                const potionDef = POTION_BY_ID[potion.potionId];
                return (
                  <button
                    key={potion.uid}
                    className="potion-tile"
                    onClick={() => {
                      onUsePotion(potion.uid);
                      setShowPotions(false);
                    }}
                    style={{ borderColor: potionDef?.color || '#888' }}
                  >
                    <strong style={{ color: potionDef?.color || '#fff' }}>{potionDef?.name || potion.potionId}</strong>
                    <span>{potionDef?.description}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <p>没有药水</p>
          )}
        </section>
      )}

      {pileView && (
        <section className="pile-panel">
          <header>
            <h3>{pileTitle}</h3>
            <button onClick={() => setPileView(undefined)}>关闭</button>
          </header>
          {pileCards.length > 0 ? (
            <div className="card-grid small-cards">
              {pileCards.map((card) => (
                <CardView key={card.uid} card={card} />
              ))}
            </div>
          ) : (
            <p>空</p>
          )}
        </section>
      )}

      <ol className="combat-log">
        {combat.log.map((line, index) => (
          <li key={`${line}-${index}`}>{line}</li>
        ))}
      </ol>
    </div>
  );
}

function RewardScreen({
  run,
  onTakeCard,
  onReroll,
  onSkip,
  onContinue
}: {
  run: RunState;
  onTakeCard: (cardId: string) => void;
  onReroll: () => void;
  onSkip: () => void;
  onContinue: () => void;
}) {
  const reward = run.reward;
  if (!reward) return null;
  const rerollCost = rewardRerollCost(run);
  return (
    <div className="reward-screen">
      <div className="reward-line">
        <span>铜钱 +{reward.gold}</span>
        {reward.relicId && <span>遗物《{RELIC_BY_ID[reward.relicId].name}》</span>}
      </div>
      {reward.cardChoices.length > 0 ? (
        <>
          <h3>选择一张牌</h3>
          <div className="card-grid">
            {reward.cardChoices.map((cardId) => (
              <CardView key={cardId} card={cardId} onClick={() => onTakeCard(cardId)} />
            ))}
          </div>
          <button disabled={run.gold < rerollCost} onClick={onReroll}>
            重掷牌奖励 {rerollCost} 铜钱
          </button>
          <button onClick={onSkip}>跳过牌奖励</button>
        </>
      ) : (
        <p>牌奖励已处理。</p>
      )}
      <button className="primary-action" onClick={onContinue}>
        收下战利
      </button>
    </div>
  );
}

function ShopScreen({
  run,
  selectedDeckUid,
  onSelectDeck,
  onBuyCard,
  onBuyPotion,
  onBuyRelic,
  onRemove,
  onLeave
}: {
  run: RunState;
  selectedDeckUid?: string;
  onSelectDeck: (uid: string) => void;
  onBuyCard: (index: number) => void;
  onBuyPotion: (index: number) => void;
  onBuyRelic: (index: number) => void;
  onRemove: () => void;
  onLeave: () => void;
}) {
  const shop = run.shop;
  if (!shop) return null;
  return (
    <div className="shop-screen">
      <section>
        <h3>牌摊</h3>
        <div className="card-grid">
          {shop.cards.map((item, index) => (
            <div className={`shop-item ${item.sold ? 'sold' : ''}`} key={`${item.cardId}-${index}`}>
              <CardView card={item.cardId} />
              <button disabled={item.sold || run.gold < item.price} onClick={() => onBuyCard(index)}>
                {item.sold ? '已售' : `${item.price} 铜钱`}
              </button>
            </div>
          ))}
        </div>
      </section>
      <section>
        <h3>药水 ({run.potions.length}/3)</h3>
        <div className="potion-shop">
          {shop.potions.map((item, index) => {
            const potion = POTION_BY_ID[item.potionId];
            return (
              <button
                key={`${item.potionId}-${index}`}
                className="potion-tile"
                disabled={item.sold || run.gold < item.price || run.potions.length >= 3}
                onClick={() => onBuyPotion(index)}
                style={{ borderColor: potion?.color || '#888' }}
              >
                <strong style={{ color: potion?.color || '#fff' }}>{potion?.name || item.potionId}</strong>
                <span>{potion?.description}</span>
                <em>{item.sold ? '已售' : `${item.price} 铜钱`}</em>
              </button>
            );
          })}
        </div>
      </section>
      <section>
        <h3>遗物</h3>
        <div className="relic-shop">
          {shop.relics.map((item, index) => (
            <button
              key={`${item.relicId}-${index}`}
              className="relic-tile"
              disabled={item.sold || run.gold < item.price}
              onClick={() => onBuyRelic(index)}
            >
              <strong>{RELIC_BY_ID[item.relicId].name}</strong>
              <span>{RELIC_BY_ID[item.relicId].description}</span>
              <em>{item.sold ? '已售' : `${item.price} 铜钱`}</em>
            </button>
          ))}
        </div>
      </section>
      <section>
        <h3>删牌</h3>
        <div className="deck-picks">
          {visibleDeck(run).map((card) => (
            <button
              key={card.uid}
              className={selectedDeckUid === card.uid ? 'selected' : ''}
              onClick={() => onSelectDeck(card.uid)}
            >
              {getCardDef(card).name}
            </button>
          ))}
        </div>
        <button disabled={!selectedDeckUid || shop.removed || run.gold < shop.removePrice} onClick={onRemove}>
          {shop.removed ? '已删牌' : `移除所选牌 ${shop.removePrice} 铜钱`}
        </button>
      </section>
      <button className="primary-action" onClick={onLeave}>
        离开鬼市
      </button>
    </div>
  );
}

function EventScreen({
  run,
  onChoose,
  onLeave
}: {
  run: RunState;
  onChoose: (choiceId: string) => void;
  onLeave: () => void;
}) {
  const eventState = run.event;
  const event = eventState ? EVENT_BY_ID[eventState.eventId] : undefined;
  if (!event || !eventState) return null;
  return (
    <div className="event-screen">
      <h3>{event.title}</h3>
      <p>{event.body}</p>
      {eventState.resolved ? (
        <>
          <div className="event-result">{eventState.result}</div>
          <button className="primary-action" onClick={onLeave}>
            继续赶路
          </button>
        </>
      ) : (
        <div className="choice-list">
          {event.choices.map((choice) => (
            <button key={choice.id} onClick={() => onChoose(choice.id)}>
              <strong>{choice.label}</strong>
              <span>{choice.description}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function RestScreen({
  run,
  selectedDeckUid,
  onSelectDeck,
  onHeal,
  onUpgrade,
  onRemove
}: {
  run: RunState;
  selectedDeckUid?: string;
  onSelectDeck: (uid: string) => void;
  onHeal: () => void;
  onUpgrade: () => void;
  onRemove: () => void;
}) {
  const selectedCard = run.deck.find((card) => card.uid === selectedDeckUid);
  const selectedUpgradeable = Boolean(
    selectedCard && !selectedCard.upgraded && CARD_BY_ID[selectedCard.cardId].upgrade
  );
  return (
    <div className="rest-screen">
      <div className="rest-actions">
        <button className="primary-action" onClick={onHeal}>
          调息：恢复 {Math.ceil(run.maxHp * 0.3)} 生命
        </button>
        <button className="primary-action" disabled={!selectedUpgradeable} onClick={onUpgrade}>
          研符：升级所选牌
        </button>
        <button className="danger" disabled={!selectedDeckUid || run.deck.length <= 1} onClick={onRemove}>
          焚牌：移除所选牌
        </button>
      </div>
      <div className="rest-board">
        <section>
          <h3>牌组</h3>
          <div className="deck-picks wide">
            {visibleDeck(run).map((card) => (
              <button
                key={card.uid}
                className={selectedDeckUid === card.uid ? 'selected' : ''}
                onClick={() => onSelectDeck(card.uid)}
              >
                {getCardDef(card).name}
              </button>
            ))}
          </div>
        </section>
        <section className="upgrade-preview">
          <h3>预览</h3>
          {selectedCard ? (
            <div className="preview-pair">
              <CardView card={selectedCard} />
              {selectedUpgradeable && <CardView card={{ ...selectedCard, upgraded: true }} />}
            </div>
          ) : (
            <p>未选牌</p>
          )}
        </section>
      </div>
    </div>
  );
}

function DeckSidebar({
  run,
  selectedDeckUid,
  onSelectDeck
}: {
  run: RunState;
  selectedDeckUid?: string;
  onSelectDeck: (uid: string) => void;
}) {
  return (
    <aside className="side-panel">
      <section>
        <h3>牌组 {run.deck.length}</h3>
        <div className="mini-deck">
          {visibleDeck(run).map((card) => (
            <button
              key={card.uid}
              className={selectedDeckUid === card.uid ? 'selected' : ''}
              onClick={() => onSelectDeck(card.uid)}
              title={getCardDef(card).description}
            >
              <span>{getCardDef(card).cost}</span>
              {getCardDef(card).name}
            </button>
          ))}
        </div>
      </section>
      <section>
        <h3>遗物 {run.relics.length}</h3>
        <div className="relic-list">
          {run.relics.map((relicId) => (
            <div key={relicId} className="relic-chip" title={RELIC_BY_ID[relicId].description}>
              <span>{RELIC_BY_ID[relicId].name}</span>
              <small>{RELIC_BY_ID[relicId].rarity}</small>
            </div>
          ))}
        </div>
      </section>
    </aside>
  );
}

function Codex({ save, onBack }: { save: SaveData; onBack: () => void }) {
  const seenRelics = RELIC_DEFS.filter((relic) => save.seenRelicIds.includes(relic.id));
  const seenEnemies = ENEMY_DEFS.filter((enemy) => save.seenEnemyIds.includes(enemy.id));
  const unlockedCards = save.unlockedCardIds.map((id) => CARD_BY_ID[id]).filter(Boolean);
  return (
    <div className="codex-screen">
      <button onClick={onBack}>返回</button>
      <h2>行旅图鉴</h2>
      <section>
        <h3>卡牌</h3>
        <div className="card-grid">
          {unlockedCards.map((card) => (
            <CardView key={card.id} card={card.id} />
          ))}
        </div>
      </section>
      <section>
        <h3>遗物</h3>
        <div className="relic-shop">
          {seenRelics.map((relic) => (
            <div key={relic.id} className="relic-tile">
              <strong>{relic.name}</strong>
              <span>{relic.description}</span>
              <em>{relic.rarity}</em>
            </div>
          ))}
        </div>
      </section>
      <section>
        <h3>符箓</h3>
        <div className="relic-shop">
          {TALISMAN_DEFS.map((talisman) => (
            <div key={talisman.id} className="relic-tile">
              <strong>{talisman.name}</strong>
              <span>{talisman.description}</span>
              <em>{talisman.effect.trigger}</em>
            </div>
          ))}
        </div>
      </section>
      <section>
        <h3>敌影</h3>
        <div className="enemy-codex">
          {seenEnemies.length === 0 ? <p>尚未遭遇。</p> : seenEnemies.map((enemy) => <span key={enemy.id}>{enemy.name}</span>)}
        </div>
      </section>
    </div>
  );
}

function AchievementsScreen({ save, onBack }: { save: SaveData; onBack: () => void }) {
  const achievements = checkAchievements(save);
  const unlockedCount = achievements.filter((a) => a.unlocked).length;
  const totalCount = achievements.length;

  return (
    <div className="achievements-screen">
      <button onClick={onBack}>返回</button>
      <h2>修行成就</h2>
      <div className="achievements-summary">
        <span className="achievements-progress">{unlockedCount}/{totalCount}</span>
        <span className="achievements-label">已解锁</span>
      </div>
      <div className="achievements-grid">
        {achievements.map((achievement) => (
          <div
            key={achievement.id}
            className={`achievement-card ${achievement.unlocked ? 'unlocked' : 'locked'}`}
          >
            <span className="achievement-icon">{achievement.icon}</span>
            <div className="achievement-info">
              <strong>{achievement.name}</strong>
              <p>{achievement.description}</p>
              <span className="achievement-progress">
                {achievement.maxProgress > 1 &&
                  `${achievement.progress}/${achievement.maxProgress}`
                }
                {achievement.maxProgress === 1 &&
                  (achievement.unlocked ? '已完成' : '未完成')
                }
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Settings({
  save,
  onBack,
  onChange,
  onReset,
  audioState,
  onAudioToggle,
  onBgmVolumeChange,
  onSfxVolumeChange,
  onExportSave,
  onImportSave
}: {
  save: SaveData;
  onBack: () => void;
  onChange: (updater: SaveData | ((current: SaveData) => SaveData)) => void;
  onReset: () => void;
  audioState: { isMuted: boolean; bgmVolume: number; sfxVolume: number };
  onAudioToggle: () => void;
  onBgmVolumeChange: (volume: number) => void;
  onSfxVolumeChange: (volume: number) => void;
  onExportSave: () => void;
  onImportSave: () => void;
}) {
  return (
    <div className="settings-screen">
      <button onClick={onBack}>返回</button>
      <h2>设置</h2>
      
      <section className="settings-section">
        <h3>音效设置</h3>
        <label className="toggle-label">
          <input
            type="checkbox"
            checked={audioState.isMuted}
            onChange={onAudioToggle}
          />
          静音
        </label>
        <label className="slider-label">
          <span>背景音乐</span>
          <input
            type="range"
            min="0"
            max="100"
            value={audioState.bgmVolume * 100}
            onChange={(e) => onBgmVolumeChange(Number(e.target.value) / 100)}
          />
          <span>{Math.round(audioState.bgmVolume * 100)}%</span>
        </label>
        <label className="slider-label">
          <span>音效</span>
          <input
            type="range"
            min="0"
            max="100"
            value={audioState.sfxVolume * 100}
            onChange={(e) => onSfxVolumeChange(Number(e.target.value) / 100)}
          />
          <span>{Math.round(audioState.sfxVolume * 100)}%</span>
        </label>
      </section>
      
      <section className="settings-section">
        <h3>界面设置</h3>
        <label>
          <input
            type="checkbox"
            checked={save.settings.compactCards}
            onChange={(event) => onChange((current) => ({ ...current, settings: { ...current.settings, compactCards: event.target.checked } }))}
          />
          紧凑卡牌
        </label>
        <label>
          <input
            type="checkbox"
            checked={save.settings.reducedMotion}
            onChange={(event) => onChange((current) => ({ ...current, settings: { ...current.settings, reducedMotion: event.target.checked } }))}
          />
          减少动效
        </label>
      </section>
      
      <section className="settings-section">
        <h3>存档管理</h3>
        <button onClick={onExportSave}>导出存档</button>
        <button onClick={onImportSave}>导入存档</button>
      </section>
      
      <button
        className="danger"
        onClick={() => {
          if (window.confirm('确定重置本地图鉴和当前进度？')) {
            onReset();
          }
        }}
      >
        重置进度
      </button>
    </div>
  );
}

function EndScreen({
  title,
  body,
  onNewRun,
  onExit
}: {
  title: string;
  body: string;
  onNewRun: () => void;
  onExit: () => void;
}) {
  return (
    <section className="end-screen">
      <h2>{title}</h2>
      <p>{body}</p>
      <div className="menu-actions">
        <button className="primary-action" onClick={onNewRun}>
          再走一局
        </button>
        <button onClick={onExit}>回主菜单</button>
      </div>
    </section>
  );
}

function CardView({
  card,
  onClick,
  disabled
}: {
  card: CardInstance | string;
  onClick?: () => void;
  disabled?: boolean;
}) {
  const def = getCardDef(card);
  const [tiltStyle, setTiltStyle] = useState<CardTiltStyle>(neutralCardTilt);
  const updateTilt = (event: PointerEvent<HTMLElement>) => {
    if (disabled) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    setTiltStyle({
      '--tilt-x': `${(0.5 - y) * 7}deg`,
      '--tilt-y': `${(x - 0.5) * 9}deg`,
      '--shine-x': `${x * 100}%`,
      '--shine-y': `${y * 100}%`
    });
  };
  const resetTilt = () => setTiltStyle(neutralCardTilt);
  const content = (
    <>
      <div className="card-head">
        <span className="card-cost">{def.cost}</span>
        <strong>{def.name}</strong>
      </div>
      <small>
        {typeLabel(def.type)} · {rarityLabel(def.rarity)} · {def.school}
      </small>
      <p>{def.description}</p>
    </>
  );
  if (onClick) {
    return (
      <button
        className={`game-card ${def.rarity} ${def.type}`}
        disabled={disabled}
        style={tiltStyle}
        onPointerMove={updateTilt}
        onPointerLeave={resetTilt}
        onPointerCancel={resetTilt}
        onClick={onClick}
      >
        {content}
      </button>
    );
  }
  return (
    <div
      className={`game-card ${def.rarity} ${def.type}`}
      style={tiltStyle}
      onPointerMove={updateTilt}
      onPointerLeave={resetTilt}
      onPointerCancel={resetTilt}
    >
      {content}
    </div>
  );
}

function HealthBar({ current, max }: { current: number; max: number }) {
  const width = `${Math.max(0, Math.min(100, (current / max) * 100))}%`;
  return (
    <div className="healthbar">
      <span style={{ width }} />
      <em>
        {current}/{max}
      </em>
    </div>
  );
}

function StatusLine({ statuses }: { statuses: StatusMap }) {
  const entries = Object.entries(statuses).filter(([, value]) => (value ?? 0) > 0) as Array<[keyof StatusMap, number]>;
  if (entries.length === 0) return <span className="status-line empty">无状态</span>;
  return (
    <span className="status-line">
      {entries.map(([status, amount]) => (
        <span key={status} className={`status ${status}`}>
          {statusLabel(status)} {amount}
        </span>
      ))}
    </span>
  );
}

function mapNodePositions(rows: MapNode[][]): Record<string, { x: number; y: number }> {
  const positions: Record<string, { x: number; y: number }> = {};
  rows.forEach((row, rowIndex) => {
    row.forEach((node, colIndex) => {
      positions[node.id] = {
        x: ((colIndex + 1) / (row.length + 1)) * 100,
        y: ((rowIndex + 1) / (rows.length + 1)) * 100
      };
    });
  });
  return positions;
}

function typeLabel(type: CardDef['type']): string {
  return {
    attack: '攻击',
    skill: '技能',
    power: '法门',
    curse: '诅咒'
  }[type];
}

function rarityLabel(rarity: CardDef['rarity']): string {
  return {
    starter: '初始',
    common: '普通',
    uncommon: '罕见',
    rare: '稀有',
    curse: '诅咒'
  }[rarity];
}
