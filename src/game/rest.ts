
import { CARD_BY_ID } from './content';
import { cloneRun, getCardDef } from './utils';
import { healRun, upgradeRandomCard, checkVictory, triggerRelics } from './combat';
import { completeCurrentNode } from './reward';
import type { RunState } from './types';

export function restHeal(input: RunState): RunState {
  const run = cloneRun(input);
  healRun(run, Math.ceil(run.maxHp * 0.3));
  triggerRelics(run, 'rest');
  return completeCurrentNode(run);
}

export function restUpgrade(input: RunState, cardUid?: string): RunState {
  const run = cloneRun(input);
  if (cardUid) {
    const card = run.deck.find((candidate) => candidate.uid === cardUid);
    if (card && CARD_BY_ID[card.cardId].upgrade) {
      card.upgraded = true;
    }
  } else {
    upgradeRandomCard(run);
  }
  triggerRelics(run, 'rest');
  return completeCurrentNode(run);
}

export function restRemoveCard(input: RunState, cardUid?: string): RunState {
  const run = cloneRun(input);
  if (!cardUid || run.deck.length <= 1) {
    return run;
  }
  const index = run.deck.findIndex((card) => card.uid === cardUid);
  if (index < 0) {
    return run;
  }
  run.deck.splice(index, 1);
  run.stats.cardsRemoved += 1;
  triggerRelics(run, 'rest');
  return completeCurrentNode(run);
}
