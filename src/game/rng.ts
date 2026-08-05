export function hashSeed(seed: string): number {
  let hash = 2166136261;
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0 || 1;
}

export function nextRng(state: number): [number, number] {
  let value = state >>> 0;
  value += 0x6d2b79f5;
  let t = value;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, value >>> 0];
}

export function randomInt(state: number, min: number, max: number): [number, number] {
  const [roll, next] = nextRng(state);
  return [Math.floor(roll * (max - min + 1)) + min, next];
}

export function pickOne<T>(state: number, items: readonly T[]): [T, number] {
  if (items.length === 0) {
    throw new Error('Cannot pick from an empty list.');
  }
  const [index, next] = randomInt(state, 0, items.length - 1);
  return [items[index], next];
}

export function shuffle<T>(state: number, items: readonly T[]): [T[], number] {
  const result = [...items];
  let next = state;
  for (let index = result.length - 1; index > 0; index -= 1) {
    const [swapIndex, updated] = randomInt(next, 0, index);
    next = updated;
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return [result, next];
}

export function weightedPick<T extends { weight: number }>(state: number, items: readonly T[]): [T, number] {
  const total = items.reduce((sum, item) => sum + Math.max(0, item.weight), 0);
  if (total <= 0) {
    return pickOne(state, items);
  }
  const [roll, next] = nextRng(state);
  let cursor = roll * total;
  for (const item of items) {
    cursor -= Math.max(0, item.weight);
    if (cursor <= 0) {
      return [item, next];
    }
  }
  return [items[items.length - 1], next];
}
