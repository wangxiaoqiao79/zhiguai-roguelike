
import { CARD_BY_ID, CHARACTER_DEFS, STARTER_DECK } from './content';
import { hashSeed } from './rng';
import { generateActMap } from './map';
import { cloneRun, getCardDef } from './utils';
import type { CharacterClass, RunState, Screen, CardInstance } from './types';

export function getDailyChallengeSeed(): string {
  const now = new Date();
  const dateStr = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
  return `每日挑战-${dateStr}`;
}

export function startNewRun(
  seed = `夜行-${Date.now().toString(36)}`,
  character: CharacterClass = 'taoist',
  ascensionLevel = 0
): RunState {
  const charDef = CHARACTER_DEFS.find(c => c.id === character) ?? CHARACTER_DEFS[0];
  let rngState = hashSeed(seed);
  const firstMapResult = generateActMap(1, rngState);
  rngState = firstMapResult.rngState;
  let nextCardUid = 1;
  const deck = charDef.starterDeck.map((cardId) => ({
    uid: `c${nextCardUid++}`,
    cardId
  }));
  const ascensionHpPenalty = ascensionLevel * 3;
  const baseHp = 72 + charDef.bonusStartHp - ascensionHpPenalty;
  return {
    version: 1,
    seed,
    rngState,
    character,
    ascensionLevel,
    screen: 'map',
    act: 1,
    floor: 1,
    hp: baseHp,
    maxHp: baseHp,
    gold: 99 + charDef.bonusStartGold,
    deck,
    relics: [charDef.starterRelic],
    equippedTalismans: [],
    potions: [],
    maps: [firstMapResult.map],
    availableNodeIds: firstMapResult.map.rows[0].map((node) => node.id),
    completedNodeIds: [],
    nextCardUid,
    stats: {
      battlesWon: 0,
      elitesWon: 0,
      bossesWon: 0,
      goldSpent: 0,
      cardsRemoved: 0,
      eventsResolved: 0,
      damageDealt: 0,
      cardsPlayed: 0,
      potionsUsed: 0
    }
  };
}

export function abandonRun(input: RunState): RunState {
  const run = cloneRun(input);
  run.screen = 'defeat';
  run.combat = undefined;
  return run;
}

export function navigate(input: RunState, screen: Screen): RunState {
  const run = cloneRun(input);
  if (screen === 'combat' && !run.combat) return run;
  if (screen === 'reward' && !run.reward) return run;
  if (screen === 'shop' && !run.shop) return run;
  if (screen === 'event' && !run.event) return run;
  run.previousScreen = run.screen;
  run.screen = screen;
  return run;
}

export function selectableCardsForUpgrade(run: RunState): CardInstance[] {
  return run.deck.filter((card) => !card.upgraded && Boolean(CARD_BY_ID[card.cardId].upgrade));
}

export function visibleDeck(run: RunState): CardInstance[] {
  return [...run.deck].sort((left, right) => getCardDef(left).cost - getCardDef(right).cost || getCardDef(left).name.localeCompare(getCardDef(right).name, 'zh-CN'));
}
