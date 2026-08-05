
import { ENEMY_BY_ID } from './content';
import { cloneRun } from './utils';
import { MAX_ACT, generateActMap, findCurrentMap, findNode } from './map';
import { createCard } from './combat';
import { mutateRng, mutateRandomInt, pickCardRewards, pickRandomRelic } from './mutators';
import type { Rarity, RunState, MapNode, NodeType } from './types';

export const REWARD_REROLL_BASE_COST = 15;
export const REWARD_REROLL_COST_STEP = 10;

export function takeRewardCard(input: RunState, cardId: string): RunState {
  const run = cloneRun(input);
  if (!run.reward || run.reward.cardTaken || !run.reward.cardChoices.includes(cardId)) {
    return run;
  }
  run.deck.push(createCard(run, cardId));
  run.reward.cardTaken = true;
  run.reward.cardChoices = [];
  return run;
}

export function skipRewardCard(input: RunState): RunState {
  const run = cloneRun(input);
  if (run.reward) {
    run.reward.cardTaken = true;
    run.reward.cardChoices = [];
  }
  return run;
}

export function rewardRerollCost(run: RunState): number {
  return REWARD_REROLL_BASE_COST + (run.reward?.rerolls ?? 0) * REWARD_REROLL_COST_STEP;
}

export function rerollRewardCards(input: RunState): RunState {
  const run = cloneRun(input);
  if (!run.reward || run.reward.cardTaken || run.reward.cardChoices.length === 0) {
    return run;
  }
  const cost = rewardRerollCost(run);
  if (run.gold < cost) {
    return run;
  }
  const choiceCount = run.reward.cardChoices.length;
  run.gold -= cost;
  run.stats.goldSpent += cost;
  run.reward.rerolls = (run.reward.rerolls ?? 0) + 1;
  run.reward.cardChoices = pickCardRewards(run, choiceCount);
  return run;
}

export function completeReward(input: RunState): RunState {
  const run = cloneRun(input);
  if (!run.reward) {
    return run;
  }
  run.gold += run.reward.gold;
  if (run.reward.relicId && !run.relics.includes(run.reward.relicId)) {
    run.relics.push(run.reward.relicId);
  }
  run.reward = undefined;
  run.combat = undefined;
  return completeCurrentNode(run);
}



export function completeCurrentNode(run: RunState): RunState {
  if (!run.currentNodeId) {
    run.screen = 'map';
    return run;
  }
  const node = findNode(run, run.currentNodeId);
  if (!node) {
    run.screen = 'map';
    return run;
  }
  node.completed = true;
  run.completedNodeIds = Array.from(new Set([...run.completedNodeIds, node.id]));
  run.floor += 1;
  if (node.type === 'boss') {
    if (run.act >= MAX_ACT) {
      run.screen = 'victory';
      run.availableNodeIds = [];
      run.currentNodeId = undefined;
      return run;
    }
    run.act += 1;
    const generated = generateActMap(run.act, run.rngState);
    run.rngState = generated.rngState;
    run.maps.push(generated.map);
    run.availableNodeIds = generated.map.rows[0].map((nextNode) => nextNode.id);
    run.currentNodeId = undefined;
    run.screen = 'map';
    return run;
  }
  run.availableNodeIds = node.connections;
  run.currentNodeId = undefined;
  run.screen = 'map';
  return run;
}

export function buildReward(run: RunState, nodeType: NodeType) {
  const enemies = run.combat?.enemies ?? [];
  let gold = 0;
  for (const enemy of enemies) {
    const def = ENEMY_BY_ID[enemy.enemyId];
    gold += mutateRandomInt(run, def.gold[0], def.gold[1]);
  }
  if (nodeType === 'elite') gold += 18;
  if (nodeType === 'boss') gold += 55;
  const cardChoiceCount = nodeType === 'boss' ? 4 : 3;
  const relicChance = nodeType === 'boss' || nodeType === 'elite' || mutateRng(run) > 0.62;
  return {
    gold,
    cardChoices: pickCardRewards(run, cardChoiceCount),
    relicId: relicChance ? pickRandomRelic(run) : undefined,
    rerolls: 0
  };
}
