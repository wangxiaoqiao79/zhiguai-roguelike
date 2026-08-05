
import { CARD_BY_ID } from './content';
import type { CardDef, CardInstance, RunState, StatusMap, StatusName } from './types';

export function cloneRun(run: RunState): RunState {
  return JSON.parse(JSON.stringify(run)) as RunState;
}

export function getCardDef(instanceOrId: CardInstance | string): CardDef {
  const cardId = typeof instanceOrId === 'string' ? instanceOrId : instanceOrId.cardId;
  const base = CARD_BY_ID[cardId];
  if (!base) {
    throw new Error(`Unknown card: ${cardId}`);
  }
  if (typeof instanceOrId === 'string' || !instanceOrId.upgraded || !base.upgrade) {
    return base;
  }
  return {
    ...base,
    name: base.upgrade.name ?? `${base.name}+`,
    cost: base.upgrade.cost ?? base.cost,
    description: base.upgrade.description ?? base.description,
    effects: base.upgrade.effects ?? base.effects
  };
}

export function getStatus(statuses: StatusMap | undefined, status: StatusName): number {
  return Math.max(0, statuses?.[status] ?? 0);
}

export function statusLabel(status: StatusName): string {
  const labels: Record<StatusName, string> = {
    strength: '力量',
    dexterity: '敏捷',
    weak: '虚弱',
    vulnerable: '易伤',
    poison: '中毒',
    bleed: '流血',
    burn: '灼烧',
    ward: '护佑',
    ritual: '仪式',
    thorns: '荆棘',
    frail: '脆弱',
    sealed: '封印'
  };
  return labels[status];
}
