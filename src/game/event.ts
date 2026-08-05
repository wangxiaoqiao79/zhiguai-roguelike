
import { CARD_BY_ID, EVENT_BY_ID, EVENT_DEFS, RELIC_BY_ID } from './content';
import { cloneRun, getCardDef } from './utils';
import { completeCurrentNode } from './reward';
import { createCard, upgradeRandomCard, healRun } from './combat';
import { mutatePick, pickRandomCard, pickRandomRelic } from './mutators';
import type { Rarity, RunState } from './types';

export function pickEvent(run: RunState) {
  return mutatePick(run, EVENT_DEFS);
}

export function chooseEvent(input: RunState, choiceId: string): RunState {
  const run = cloneRun(input);
  if (!run.event || run.event.resolved) return run;
  const event = EVENT_BY_ID[run.event.eventId];
  const choice = event?.choices.find((candidate) => candidate.id === choiceId);
  if (!event || !choice) return run;
  const result: string[] = [];
  for (const effect of choice.effects) {
    result.push(applyEventEffect(run, effect));
  }
  run.stats.eventsResolved += 1;
  run.event.resolved = true;
  run.event.result = result.filter(Boolean).join('；');
  return run;
}

function applyEventEffect(run: RunState, effect: any): string {
  switch (effect.kind) {
    case 'loseHp':
      run.hp = Math.max(1, run.hp - effect.amount);
      return `失去 ${effect.amount} 点生命`;
    case 'heal':
      healRun(run, effect.amount);
      return `治疗 ${effect.amount} 点生命`;
    case 'gainGold':
      run.gold += effect.amount;
      return `获得 ${effect.amount} 铜钱`;
    case 'loseGold': {
      const paid = Math.min(run.gold, effect.amount);
      run.gold -= paid;
      run.stats.goldSpent += paid;
      return `失去 ${paid} 铜钱`;
    }
    case 'gainMaxHp':
      run.maxHp += effect.amount;
      run.hp += effect.amount;
      return `最大生命 +${effect.amount}`;
    case 'gainCard': {
      const count = effect.count ?? 1;
      for (let i = 0; i < count; i++) {
        run.deck.push(createCard(run, effect.cardId));
      }
      return count > 1 ? `获得 ${count} 张《${CARD_BY_ID[effect.cardId].name}》` : `获得《${CARD_BY_ID[effect.cardId].name}》`;
    }
    case 'gainRandomCard': {
      const cardId = pickRandomCard(run, effect.rarity);
      run.deck.push(createCard(run, cardId));
      return `获得《${CARD_BY_ID[cardId].name}》`;
    }
    case 'gainRandomRelic': {
      const relicId = pickRandomRelic(run, effect.rarity);
      if (relicId) {
        run.relics.push(relicId);
        return `获得遗物《${RELIC_BY_ID[relicId].name}》`;
      }
      return '没有新的遗物可得';
    }
    case 'applyPlayerStatus':
      return `获得 ${effect.amount} 层状态`;
    case 'removeCard': {
      if (run.deck.length <= 1) return '牌组无法再精简';
      const priority = run.deck.find((card) => CARD_BY_ID[card.cardId].type === 'curse') ?? run.deck.find((card) => card.cardId === 'taomu_sword' || card.cardId === 'paper_guard') ?? run.deck[0];
      run.deck = run.deck.filter((card) => card.uid !== priority.uid);
      run.stats.cardsRemoved += 1;
      return `移除《${getCardDef(priority).name}》`;
    }
    case 'upgradeRandom':
      upgradeRandomCard(run);
      return '随机升级一张牌';
    case 'gainCurse':
      run.deck.push(createCard(run, effect.cardId));
      return `加入诅咒《${CARD_BY_ID[effect.cardId].name}》`;
    default:
      return '';
  }
}

export function leaveEvent(input: RunState): RunState {
  const run = cloneRun(input);
  if (!run.event?.resolved) return run;
  run.event = undefined;
  return completeCurrentNode(run);
}
