
import { CARD_BY_ID, ENEMY_BY_ID, ENEMY_DEFS, POTION_BY_ID, RELIC_BY_ID, RELIC_DEFS, TALISMAN_BY_ID, EVENT_DEFS } from './content';
import { cloneRun, getCardDef, getStatus, statusLabel } from './utils';
import { completeCurrentNode, buildReward } from './reward';
import { generateShop } from './shop';
import { findNode } from './map';
import { pickEvent } from './event';
import {
  mutateRng,
  mutateRandomInt,
  mutateShuffle,
  mutateWeightedPick,
  mutatePick,
  pickCardRewards,
  pickRandomRelic
} from './mutators';
import type { CombatEnemy, CombatState, EnemyDef, EnemyMoveDef, NodeType, RunState, CardType, CardDef, Rarity, StatusName } from './types';

const HAND_SIZE = 5;
const BASE_ENERGY = 3;
const NEGATIVE_STATUSES: StatusName[] = ['weak', 'vulnerable', 'poison', 'bleed', 'burn', 'frail', 'sealed'];

export function createCard(run: RunState, cardId: string, upgraded = false) {
  const card = {
    uid: `c${run.nextCardUid++}`,
    cardId,
    upgraded
  };
  return card;
}

function addLog(combat: CombatState, text: string): void {
  combat.log = [text, ...combat.log].slice(0, 14);
}

function addStatus(statuses: Record<string, number>, status: string, amount: number): void {
  if (amount === 0) return;
  statuses[status] = Math.max(0, (statuses[status] ?? 0) + amount);
  if (statuses[status] === 0) {
    delete statuses[status];
  }
}

function tickStatus(statuses: Record<string, number>, status: string, amount = 1): void {
  addStatus(statuses, status, -amount);
}

export function aliveEnemies(combat: CombatState): CombatEnemy[] {
  return combat.enemies.filter((enemy) => enemy.hp > 0);
}

function chooseEnemyMove(run: RunState, enemyDef: EnemyDef): EnemyMoveDef {
  return mutateWeightedPick(run, enemyDef.moves);
}

export function enterNode(input: RunState, nodeId: string): RunState {
  const run = cloneRun(input);
  const node = findNode(run, nodeId);
  if (!node || !run.availableNodeIds.includes(nodeId)) {
    return run;
  }
  run.currentNodeId = nodeId;
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
    return startCombat(run, node.type);
  }
  if (node.type === 'shop') {
    run.shop = generateShop(run);
    run.screen = 'shop';
    return run;
  }
  if (node.type === 'event') {
    const event = pickEvent(run);
    run.event = { eventId: event.id };
    run.screen = 'event';
    return run;
  }
  run.screen = 'rest';
  return run;
}

export function startCombat(run: RunState, nodeType: NodeType): RunState {
  const enemyIds = pickEnemyGroup(run, nodeType);
  const drawPile = mutateShuffle(run, run.deck);
  const enemies: CombatEnemy[] = enemyIds.map((enemyId, index) => {
    const def = ENEMY_BY_ID[enemyId];
    return {
      uid: `${enemyId}-${index}`,
      enemyId,
      hp: def.maxHp,
      maxHp: def.maxHp,
      block: 0,
      statuses: {},
      move: chooseEnemyMove(run, def)
    };
  });
  run.combat = {
    id: `${run.currentNodeId ?? 'combat'}-${Date.now()}`,
    nodeType,
    turn: 1,
    energy: BASE_ENERGY,
    maxEnergy: BASE_ENERGY,
    block: 0,
    drawPile,
    hand: [],
    discardPile: [],
    exhaustPile: [],
    enemies,
    playerStatuses: {},
    phase: 'player',
    log: ['阴风起，敌意已现。'],
    playedThisTurn: {},
    relicOnce: {}
  };
  drawCards(run, HAND_SIZE);
  triggerRelics(run, 'combatStart');
  triggerTalismans(run, 'combatStart');
  checkVictory(run);
  run.screen = run.combat?.phase === 'victory' ? 'reward' : 'combat';
  return run;
}

function pickEnemyGroup(run: RunState, nodeType: NodeType): string[] {
  if (nodeType === 'boss') {
    const boss = ENEMY_DEFS.find((enemy) => enemy.act === run.act && enemy.tier === 'boss');
    return [boss?.id ?? ENEMY_DEFS.find((enemy) => enemy.tier === 'boss')!.id];
  }
  if (nodeType === 'elite') {
    const elites = ENEMY_DEFS.filter((enemy) => enemy.act === run.act && enemy.tier === 'elite');
    return [mutatePick(run, elites).id];
  }
  const normals = ENEMY_DEFS.filter((enemy) => enemy.act === run.act && enemy.tier === 'normal');
  const count = run.act === 1 && run.floor <= 2 ? 1 : mutateRng(run) > 0.62 ? 2 : 1;
  return Array.from({ length: count }, () => mutatePick(run, normals).id);
}

function drawCards(run: RunState, count: number): void {
  const combat = run.combat;
  if (!combat) return;
  for (let drawIndex = 0; drawIndex < count; drawIndex += 1) {
    if (combat.drawPile.length === 0) {
      if (combat.discardPile.length === 0) {
        return;
      }
      combat.drawPile = mutateShuffle(run, combat.discardPile);
      combat.discardPile = [];
      addLog(combat, '弃牌堆洗回抽牌堆。');
    }
    const card = combat.drawPile.shift();
    if (card) {
      combat.hand.push(card);
    }
  }
}

export function playCard(input: RunState, handIndex: number, targetEnemyUid?: string): RunState {
  const run = cloneRun(input);
  const combat = run.combat;
  if (!combat || combat.phase !== 'player') {
    return run;
  }
  const card = combat.hand[handIndex];
  if (!card) {
    return run;
  }
  const def: CardDef = getCardDef(card);
  if (combat.energy < def.cost) {
    addLog(combat, `灵力不足，无法打出《${def.name}》。`);
    return run;
  }
  const needsEnemy = def.effects.some((effect) => effect.kind === 'damage' || effect.kind === 'applyEnemyStatus');
  let target = targetEnemyUid ? combat.enemies.find((enemy) => enemy.uid === targetEnemyUid && enemy.hp > 0) : aliveEnemies(combat)[0];
  if (needsEnemy && !target) {
    addLog(combat, '没有可指定的敌人。');
    return run;
  }

  combat.energy -= def.cost;
  combat.hand.splice(handIndex, 1);
  combat.playedThisTurn[def.type] = (combat.playedThisTurn[def.type] ?? 0) + 1;
  addLog(combat, `打出《${def.name}》。`);

  let exhaustSelf = def.type === 'power';
  for (const effect of def.effects) {
    if (effect.kind === 'exhaustSelf') {
      exhaustSelf = true;
      continue;
    }
    if ((effect.kind === 'damage' || effect.kind === 'applyEnemyStatus') && (!target || target.hp <= 0)) {
      target = aliveEnemies(combat)[0];
    }
    applyCardEffect(run, effect, target);
  }

  triggerRelics(run, 'cardPlayed', { cardType: def.type });
  triggerTalismans(run, 'cardPlayed', { cardType: def.type, targetEnemy: target });

  if (exhaustSelf) {
    combat.exhaustPile.push(card);
  } else {
    combat.discardPile.push(card);
  }
  checkVictory(run);
  return run;
}

function applyCardEffect(run: RunState, effect: any, target?: CombatEnemy): void {
  const combat = run.combat;
  if (!combat) return;
  switch (effect.kind) {
    case 'damage': {
      if (!target) return;
      const hits = effect.hits ?? 1;
      for (let hit = 0; hit < hits; hit += 1) {
        const amount = calculatePlayerDamage(combat, target, effect.amount);
        damageEnemy(combat, target, amount, false);
        triggerRelics(run, 'damageDealt');
      }
      break;
    }
    case 'block':
      gainBlock(combat, effect.amount);
      break;
    case 'draw':
      drawCards(run, effect.amount);
      break;
    case 'energy':
      combat.energy += effect.amount;
      addLog(combat, `获得 ${effect.amount} 点灵力。`);
      break;
    case 'applyEnemyStatus':
      if (target) {
        addStatus(target.statuses, effect.status, effect.amount);
        addLog(combat, `${ENEMY_BY_ID[target.enemyId].name} 获得 ${effect.amount} 层${statusLabel(effect.status as any)}。`);
      }
      break;
    case 'applyPlayerStatus':
      addStatus(combat.playerStatuses, effect.status, effect.amount);
      addLog(combat, `获得 ${effect.amount} 层${statusLabel(effect.status as any)}。`);
      break;
    case 'heal':
      healRun(run, effect.amount);
      addLog(combat, `治疗 ${effect.amount} 点生命。`);
      break;
    case 'gainGold':
      run.gold += effect.amount;
      addLog(combat, `获得 ${effect.amount} 枚铜钱。`);
      break;
    case 'cleanse':
      cleansePlayer(combat, effect.amount);
      break;
    case 'createCard':
      for (let index = 0; index < effect.count; index += 1) {
        const created = createCard(run, effect.cardId);
        if (effect.destination === 'hand') {
          combat.hand.push(created);
        } else {
          combat.discardPile.push(created);
        }
      }
      addLog(combat, `生成 ${effect.count} 张《${CARD_BY_ID[effect.cardId].name}》。`);
      break;
    case 'damageAll':
      for (const enemy of aliveEnemies(combat)) {
        const amount = calculatePlayerDamage(combat, enemy, effect.amount);
        damageEnemy(combat, enemy, amount, true);
      }
      break;
    case 'loseHp':
      run.hp = Math.max(1, run.hp - effect.amount);
      addLog(combat, `失去 ${effect.amount} 点生命。`);
      break;
    case 'discard':
      for (let i = 0; i < effect.amount && combat.hand.length > 0; i += 1) {
        const randomIndex = Math.floor(Math.random() * combat.hand.length);
        combat.discardPile.push(combat.hand.splice(randomIndex, 1)[0]);
      }
      addLog(combat, `随机丢弃 ${effect.amount} 张手牌。`);
      break;
  }
}

function gainBlock(combat: CombatState, rawAmount: number): void {
  const dexterity = getStatus(combat.playerStatuses, 'dexterity');
  const frail = getStatus(combat.playerStatuses, 'frail') > 0 ? 0.75 : 1;
  const amount = Math.max(0, Math.floor((rawAmount + dexterity) * frail));
  combat.block += amount;
  addLog(combat, `获得 ${amount} 点格挡。`);
}

function calculatePlayerDamage(combat: CombatState, enemy: CombatEnemy, baseAmount: number): number {
  let amount = baseAmount + getStatus(combat.playerStatuses, 'strength');
  if (getStatus(combat.playerStatuses, 'weak') > 0) {
    amount = Math.floor(amount * 0.75);
  }
  if (getStatus(enemy.statuses, 'vulnerable') > 0) {
    amount = Math.ceil(amount * 1.5);
  }
  amount += getStatus(enemy.statuses, 'bleed');
  return Math.max(0, amount);
}

function damageEnemy(combat: CombatState, enemy: CombatEnemy, rawAmount: number, bypassBlock: boolean): void {
  if (enemy.hp <= 0) return;
  let amount = rawAmount;
  if (!bypassBlock && enemy.block > 0) {
    const blocked = Math.min(enemy.block, amount);
    enemy.block -= blocked;
    amount -= blocked;
  }
  if (amount > 0) {
    enemy.hp = Math.max(0, enemy.hp - amount);
    addLog(combat, `${ENEMY_BY_ID[enemy.enemyId].name} 受到 ${amount} 点伤害。`);
  }
  if (enemy.hp <= 0) {
    addLog(combat, `${ENEMY_BY_ID[enemy.enemyId].name} 消散。`);
  }
}

function damagePlayer(run: RunState, rawAmount: number): void {
  const combat = run.combat;
  if (!combat || rawAmount <= 0) return;
  let amount = rawAmount;
  if (combat.block > 0) {
    const blocked = Math.min(combat.block, amount);
    combat.block -= blocked;
    amount -= blocked;
  }
  const ward = getStatus(combat.playerStatuses, 'ward');
  if (amount > 0 && ward > 0) {
    const absorbed = Math.min(ward, amount);
    amount -= absorbed;
    tickStatus(combat.playerStatuses, 'ward', absorbed);
    addLog(combat, `护佑抵消 ${absorbed} 点伤害。`);
  }
  if (amount > 0) {
    run.hp = Math.max(0, run.hp - amount);
    addLog(combat, `你受到 ${amount} 点伤害。`);
    triggerTalismans(run, 'damageReceived', { damage: amount });
  }
  if (run.hp <= 0) {
    combat.phase = 'defeat';
    run.screen = 'defeat';
    addLog(combat, '夜色合拢，本次行旅终止。');
  }
}

export function endTurn(input: RunState): RunState {
  const run = cloneRun(input);
  const combat = run.combat;
  if (!combat || combat.phase !== 'player') {
    return run;
  }
  combat.discardPile.push(...combat.hand);
  combat.hand = [];
  combat.block = 0;
  combat.phase = 'enemy';
  addLog(combat, '回合结束。');

  for (const enemy of aliveEnemies(combat)) {
    enemy.block = 0;
    if (getStatus(enemy.statuses, 'sealed') > 0) {
      addLog(combat, `${ENEMY_BY_ID[enemy.enemyId].name} 被封印，行动受阻。`);
      tickStatus(enemy.statuses, 'sealed');
      continue;
    }
    resolveEnemyMove(run, enemy);
    if (run.hp <= 0) {
      return run;
    }
    if (run.combat?.phase === 'victory') {
      return run;
    }
    tickStatus(enemy.statuses, 'weak');
    tickStatus(enemy.statuses, 'vulnerable');
    tickStatus(enemy.statuses, 'frail');
  }

  tickStatus(combat.playerStatuses, 'weak');
  tickStatus(combat.playerStatuses, 'vulnerable');
  tickStatus(combat.playerStatuses, 'frail');

  for (const enemy of aliveEnemies(combat)) {
    enemy.move = chooseEnemyMove(run, ENEMY_BY_ID[enemy.enemyId]);
  }
  startPlayerTurn(run);
  return run;
}

function resolveEnemyMove(run: RunState, enemy: CombatEnemy): void {
  const combat = run.combat;
  if (!combat) return;
  const move = enemy.move;
  if (move.damage) {
    const hits = move.hits ?? 1;
    for (let hit = 0; hit < hits; hit += 1) {
      let amount = move.damage + getStatus(enemy.statuses, 'strength');
      if (getStatus(enemy.statuses, 'weak') > 0) {
        amount = Math.floor(amount * 0.75);
      }
      if (getStatus(combat.playerStatuses, 'vulnerable') > 0) {
        amount = Math.ceil(amount * 1.5);
      }
      damagePlayer(run, amount);
      const thorns = getStatus(combat.playerStatuses, 'thorns');
      if (thorns > 0) {
        damageEnemy(combat, enemy, thorns, true);
      }
      if (run.hp <= 0 || enemy.hp <= 0) break;
    }
  }
  if (move.block) {
    enemy.block += move.block;
    addLog(combat, `${ENEMY_BY_ID[enemy.enemyId].name} 获得 ${move.block} 点格挡。`);
  }
  if (move.applyPlayerStatus) {
    addStatus(combat.playerStatuses, move.applyPlayerStatus.status, move.applyPlayerStatus.amount);
    addLog(combat, `你获得 ${move.applyPlayerStatus.amount} 层${statusLabel(move.applyPlayerStatus.status as any)}。`);
  }
  if (move.applySelfStatus) {
    addStatus(enemy.statuses, move.applySelfStatus.status, move.applySelfStatus.amount);
    addLog(combat, `${ENEMY_BY_ID[enemy.enemyId].name} 获得 ${move.applySelfStatus.amount} 层${statusLabel(move.applySelfStatus.status as any)}。`);
  }
  checkVictory(run);
}

function startPlayerTurn(run: RunState): void {
  const combat = run.combat;
  if (!combat || combat.phase === 'defeat' || combat.phase === 'victory') return;
  combat.phase = 'player';
  combat.turn += 1;
  combat.energy = combat.maxEnergy;
  combat.block = 0;
  combat.playedThisTurn = {};
  combat.relicOnce = {};

  const sealed = getStatus(combat.playerStatuses, 'sealed');
  if (sealed > 0) {
    const lostEnergy = Math.min(combat.energy, sealed);
    combat.energy -= lostEnergy;
    tickStatus(combat.playerStatuses, 'sealed');
    addLog(combat, `封印压制，失去 ${lostEnergy} 点灵力。`);
  }

  const ritual = getStatus(combat.playerStatuses, 'ritual');
  if (ritual > 0) {
    addStatus(combat.playerStatuses, 'strength', ritual);
    addLog(combat, `仪式生效，获得 ${ritual} 层力量。`);
  }

  applyOngoingDamageToPlayer(run, 'poison');
  applyOngoingDamageToPlayer(run, 'bleed');
  applyOngoingDamageToPlayer(run, 'burn');
  for (const enemy of aliveEnemies(combat)) {
    applyOngoingDamageToEnemy(combat, enemy, 'poison');
    applyOngoingDamageToEnemy(combat, enemy, 'burn');
  }
  checkVictory(run);
  if (!run.combat || run.combat.phase !== 'player') {
    return;
  }
  triggerRelics(run, 'turnStart');
  triggerTalismans(run, 'turnStart');
  drawCards(run, HAND_SIZE);
  addLog(combat, `第 ${combat.turn} 回合开始。`);
}

function applyOngoingDamageToPlayer(run: RunState, status: any): void {
  const combat = run.combat;
  if (!combat) return;
  const amount = getStatus(combat.playerStatuses, status);
  if (amount <= 0) return;
  run.hp = Math.max(0, run.hp - amount);
  addLog(combat, `${statusLabel(status)}造成 ${amount} 点伤害。`);
  tickStatus(combat.playerStatuses, status);
  if (run.hp <= 0) {
    combat.phase = 'defeat';
    run.screen = 'defeat';
  }
}

function applyOngoingDamageToEnemy(combat: CombatState, enemy: CombatEnemy, status: any): void {
  const amount = getStatus(enemy.statuses, status);
  if (amount <= 0) return;
  damageEnemy(combat, enemy, amount, true);
  tickStatus(enemy.statuses, status);
}

function cleansePlayer(combat: CombatState, amount: number): void {
  let remaining = amount;
  for (const status of NEGATIVE_STATUSES) {
    if (remaining <= 0) break;
    const current = getStatus(combat.playerStatuses, status);
    if (current <= 0) continue;
    const removed = Math.min(current, remaining);
    tickStatus(combat.playerStatuses, status, removed);
    remaining -= removed;
    addLog(combat, `净化 ${removed} 层${statusLabel(status)}。`);
  }
}

export function triggerRelics(run: RunState, trigger: string, context?: any): void {
  const combat = run.combat;
  for (const relicId of run.relics) {
    const relic = RELIC_BY_ID[relicId];
    if (!relic) continue;
    for (const effect of relic.effects) {
      if (effect.trigger !== trigger) continue;
      if (effect.cardType && effect.cardType !== context?.cardType) continue;
      if (effect.oncePerTurn && combat) {
        const key = `${relic.id}:${effect.trigger}:${effect.kind}:${effect.cardType ?? 'any'}`;
        if (combat.relicOnce[key] === combat.turn) {
          continue;
        }
        combat.relicOnce[key] = combat.turn;
      }
      applyRelicEffect(run, relic.name, effect);
    }
  }
}

function applyRelicEffect(run: RunState, relicName: string, effect: any): void {
  const combat = run.combat;
  switch (effect.kind) {
    case 'block':
      if (combat) {
        gainBlock(combat, effect.amount);
        addLog(combat, `遗物《${relicName}》生效。`);
      }
      break;
    case 'draw':
      if (effect.trigger === 'victory' && run.reward) {
        run.reward.cardChoices.push(...pickCardRewards(run, effect.amount));
      } else {
        drawCards(run, effect.amount);
      }
      break;
    case 'energy':
      if (combat) {
        combat.energy += effect.amount;
        addLog(combat, `遗物《${relicName}》给予 ${effect.amount} 点灵力。`);
      }
      break;
    case 'damageAll':
      if (combat) {
        for (const enemy of aliveEnemies(combat)) {
          damageEnemy(combat, enemy, effect.amount, true);
        }
      }
      break;
    case 'heal':
      healRun(run, effect.amount);
      break;
    case 'gold':
      if (effect.trigger === 'victory' && run.reward) {
        run.reward.gold += effect.amount;
      } else {
        run.gold += effect.amount;
      }
      break;
    case 'applyPlayerStatus':
      if (combat && effect.status) {
        addStatus(combat.playerStatuses, effect.status, effect.amount);
        addLog(combat, `遗物《${relicName}》给予 ${effect.amount} 层${statusLabel(effect.status as any)}。`);
      }
      break;
    case 'applyEnemyStatus':
      if (combat && effect.status) {
        for (const enemy of aliveEnemies(combat)) {
          addStatus(enemy.statuses, effect.status, effect.amount);
        }
        addLog(combat, `遗物《${relicName}》使敌人获得 ${effect.amount} 层${statusLabel(effect.status as any)}。`);
      }
      break;
    case 'upgradeRandom':
      upgradeRandomCard(run);
      break;
    case 'discount':
      break;
  }
}

export function triggerTalismans(run: RunState, trigger: string, context?: any): void {
  const combat = run.combat;
  for (const talismanId of run.equippedTalismans) {
    const talisman = TALISMAN_BY_ID[talismanId];
    if (!talisman) continue;
    if (talisman.effect.trigger !== trigger) continue;
    if (talisman.effect.cardType && talisman.effect.cardType !== context?.cardType) continue;
    applyTalismanEffect(run, talisman.name, talisman.effect, context);
  }
}

function applyTalismanEffect(run: RunState, talismanName: string, effect: any, context?: any): void {
  const combat = run.combat;
  switch (effect.kind) {
    case 'block':
      if (combat) {
        gainBlock(combat, effect.amount);
        addLog(combat, `符箓《${talismanName}》生效。`);
      }
      break;
    case 'draw':
      drawCards(run, effect.amount);
      if (combat) addLog(combat, `符箓《${talismanName}》抽 ${effect.amount} 张牌。`);
      break;
    case 'energy':
      if (combat) {
        combat.energy += effect.amount;
        addLog(combat, `符箓《${talismanName}》给予 ${effect.amount} 点灵力。`);
      }
      break;
    case 'applyPlayerStatus':
      if (combat && effect.status) {
        addStatus(combat.playerStatuses, effect.status, effect.amount);
        addLog(combat, `符箓《${talismanName}》给予 ${effect.amount} 层${statusLabel(effect.status as any)}。`);
      }
      break;
    case 'applyEnemyStatus':
      if (combat && effect.status) {
        const target = context?.targetEnemy;
        if (target && aliveEnemies(combat).includes(target)) {
          addStatus(target.statuses, effect.status, effect.amount);
          addLog(combat, `符箓《${talismanName}》使目标获得 ${effect.amount} 层${statusLabel(effect.status as any)}。`);
        }
      }
      break;
    case 'reflect':
      break;
  }
}

export function healRun(run: RunState, amount: number): void {
  run.hp = Math.min(run.maxHp, run.hp + amount);
}

export function usePotion(input: RunState, potionUid: string, targetUid?: string): RunState {
  const run = cloneRun(input);
  if (!run.combat || run.combat.phase !== 'player') return run;

  const potionIndex = run.potions.findIndex(p => p.uid === potionUid);
  if (potionIndex < 0) return run;

  const potion = run.potions[potionIndex];
  const potionDef = POTION_BY_ID[potion.potionId];
  if (!potionDef) return run;

  const combat = run.combat;

  switch (potionDef.type) {
    case 'heal':
      healRun(run, potionDef.potency);
      addLog(combat, `饮下 ${potionDef.name}，恢复 ${potionDef.potency} 点生命。`);
      break;
    case 'damage':
      if (targetUid) {
        const enemy = combat.enemies.find(e => e.uid === targetUid);
        if (enemy) {
          enemy.hp = Math.max(0, enemy.hp - potionDef.potency);
          addLog(combat, `投掷 ${potionDef.name}，对 ${enemy.move.name} 造成 ${potionDef.potency} 点伤害。`);
        }
      }
      break;
    case 'buff':
      if (targetUid) {
        const enemy = combat.enemies.find(e => e.uid === targetUid);
        if (enemy) {
          addStatus(enemy.statuses, 'weak', potionDef.potency);
          addLog(combat, `对 ${enemy.move.name} 施加 ${potionDef.potency} 层虚弱。`);
        }
      } else {
        // 玩家增益药水
        if (potion.potionId === 'strength_potion') {
          addStatus(combat.playerStatuses, 'strength', potionDef.potency);
        } else if (potion.potionId === 'dexterity_potion') {
          addStatus(combat.playerStatuses, 'dexterity', potionDef.potency);
        } else if (potion.potionId === 'weak_potion') {
          if (combat.enemies.length > 0) {
            addStatus(combat.enemies[0].statuses, 'weak', potionDef.potency);
          }
        } else if (potion.potionId === 'poison_potion') {
          if (combat.enemies.length > 0) {
            addStatus(combat.enemies[0].statuses, 'poison', potionDef.potency);
          }
        }
        addLog(combat, `饮下 ${potionDef.name}。`);
      }
      break;
    case 'cleanse':
      NEGATIVE_STATUSES.forEach(status => {
        delete combat.playerStatuses[status];
      });
      addLog(combat, `饮下 ${potionDef.name}，移除所有负面状态。`);
      break;
    case 'draw':
      for (let i = 0; i < potionDef.potency; i++) {
        if (combat.drawPile.length === 0 && combat.discardPile.length > 0) {
          combat.drawPile = [...combat.discardPile];
          combat.discardPile = [];
          mutateShuffle(run, combat.drawPile);
        }
        if (combat.drawPile.length > 0) {
          combat.hand.push(combat.drawPile.pop()!);
        }
      }
      addLog(combat, `饮下 ${potionDef.name}，抽 ${potionDef.potency} 张牌。`);
      break;
    case 'energy':
      combat.energy = Math.min(combat.energy + potionDef.potency, 99);
      addLog(combat, `饮下 ${potionDef.name}，获得 ${potionDef.potency} 点能量。`);
      break;
  }

  run.potions.splice(potionIndex, 1);
  return run;
}

export function upgradeRandomCard(run: RunState): void {
  const candidates = run.deck.filter((card) => !card.upgraded && CARD_BY_ID[card.cardId].upgrade);
  if (candidates.length === 0) return;
  mutatePick(run, candidates).upgraded = true;
}

export function checkVictory(run: RunState): void {
  const combat = run.combat;
  if (!combat || combat.phase === 'defeat') return;
  if (combat.phase === 'victory') return;
  if (aliveEnemies(combat).length > 0) return;
  combat.phase = 'victory';
  if (combat.nodeType === 'elite') run.stats.elitesWon += 1;
  else if (combat.nodeType === 'boss') run.stats.bossesWon += 1;
  else run.stats.battlesWon += 1;
  run.reward = buildReward(run, combat.nodeType);
  triggerRelics(run, 'victory');
  run.screen = 'reward';
  addLog(combat, '战斗胜利。');
}

export function getIntentText(enemy: any): string {
  const move = enemy.move;
  const parts: string[] = [move.name];
  if (move.damage) {
    parts.push(`${move.damage}${move.hits && move.hits > 1 ? `x${move.hits}` : ''} 伤害`);
  }
  if (move.block) parts.push(`${move.block} 格挡`);
  if (move.applyPlayerStatus) parts.push(`${statusLabel(move.applyPlayerStatus.status)} ${move.applyPlayerStatus.amount}`);
  if (move.applySelfStatus) parts.push(`强化 ${move.applySelfStatus.amount}`);
  return parts.join(' / ');
}
