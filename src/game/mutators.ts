
import { CARD_DEFS, RELIC_DEFS } from './content';
import { nextRng, randomInt, shuffle, weightedPick } from './rng';
import type { Rarity, RunState } from './types';

export function mutateRng(run: RunState): number {
  const [roll, next] = nextRng(run.rngState);
  run.rngState = next;
  return roll;
}

export function mutateRandomInt(run: RunState, min: number, max: number): number {
  const [value, next] = randomInt(run.rngState, min, max);
  run.rngState = next;
  return value;
}

export function mutateShuffle<T>(run: RunState, items: readonly T[]): T[] {
  const [result, next] = shuffle(run.rngState, items);
  run.rngState = next;
  return result;
}

export function mutateWeightedPick<T extends { weight: number }>(run: RunState, items: readonly T[]): T {
  const [result, next] = weightedPick(run.rngState, items);
  run.rngState = next;
  return result;
}

export function mutatePick<T>(run: RunState, items: readonly T[]): T {
  if (items.length === 0) {
    throw new Error('Cannot pick from empty content pool.');
  }
  const index = mutateRandomInt(run, 0, items.length - 1);
  return items[index];
}

export function pickRandomCard(run: RunState, rarity?: Rarity): string {
  const allowedRarity = rarity ?? mutateWeightedPick(run, [
    { rarity: 'common' as Rarity, weight: 68 },
    { rarity: 'uncommon' as Rarity, weight: 25 },
    { rarity: 'rare' as Rarity, weight: 7 }
  ]).rarity;
  const pool = CARD_DEFS.filter((card) => card.rarity === allowedRarity && card.type !== 'curse');
  return mutatePick(run, pool.length > 0 ? pool : CARD_DEFS.filter((card) => card.rarity === 'common')).id;
}

export function pickCardRewards(run: RunState, count: number): string[] {
  const choices = new Set<string>();
  let guard = 0;
  while (choices.size < count && guard < 60) {
    guard += 1;
    choices.add(pickRandomCard(run));
  }
  return [...choices];
}

export function pickRandomRelic(run: RunState, rarity?: Rarity): string | undefined {
  const pool = RELIC_DEFS.filter((relic) => !run.relics.includes(relic.id));
  if (pool.length === 0) return undefined;
  const selectedRarity = rarity ?? mutateWeightedPick(run, [
    { rarity: 'common' as Rarity, weight: 58 },
    { rarity: 'uncommon' as Rarity, weight: 31 },
    { rarity: 'rare' as Rarity, weight: 11 }
  ]).rarity;
  const rarityPool = pool.filter((relic) => relic.rarity === selectedRarity);
  return mutatePick(run, rarityPool.length > 0 ? rarityPool : pool).id;
}
