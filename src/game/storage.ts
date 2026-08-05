import { CARD_DEFS, RELIC_DEFS } from './content';
import { RUN_VERSION } from './engine';
import type { RunState, SaveData } from './types';

const STORAGE_KEY = 'zhiguai-card-run-save-v1';

export function defaultSave(): SaveData {
  return {
    version: RUN_VERSION,
    unlockedCardIds: CARD_DEFS.filter((card) => card.rarity === 'starter' || card.rarity === 'common').map((card) => card.id),
    unlockedRelicIds: [],
    unlockedPotionIds: [],
    seenEnemyIds: [],
    seenRelicIds: ['cinnabar_seal'],
    completedRuns: 0,
    completedRunSeeds: [],
    unlockedAscension: 0,
    deckStats: [],
    settings: {
      reducedMotion: false,
      compactCards: false
    }
  };
}

export function loadSave(storage: Storage = window.localStorage): SaveData {
  const fallback = defaultSave();
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    if (parsed.version !== RUN_VERSION) {
      return {
        ...fallback,
        completedRuns: parsed.completedRuns ?? 0,
        completedRunSeeds: parsed.completedRunSeeds ?? [],
        settings: { ...fallback.settings, ...parsed.settings }
      };
    }
    return {
      ...fallback,
      ...parsed,
      unlockedCardIds: Array.from(new Set([...(fallback.unlockedCardIds ?? []), ...(parsed.unlockedCardIds ?? [])])),
      unlockedRelicIds: parsed.unlockedRelicIds ?? [],
      unlockedPotionIds: parsed.unlockedPotionIds ?? [],
      seenEnemyIds: parsed.seenEnemyIds ?? [],
      seenRelicIds: parsed.seenRelicIds ?? fallback.seenRelicIds,
      completedRunSeeds: parsed.completedRunSeeds ?? [],
      unlockedAscension: parsed.unlockedAscension ?? 0,
      deckStats: parsed.deckStats ?? [],
      settings: { ...fallback.settings, ...parsed.settings }
    };
  } catch {
    return fallback;
  }
}

export function persistSave(save: SaveData, storage: Storage = window.localStorage): void {
  storage.setItem(STORAGE_KEY, JSON.stringify(save));
}

export function clearSave(storage: Storage = window.localStorage): void {
  storage.removeItem(STORAGE_KEY);
}

export function mergeRunIntoSave(save: SaveData, run?: RunState): SaveData {
  if (!run) return save;
  const next: SaveData = {
    ...save,
    unlockedCardIds: [...save.unlockedCardIds],
    unlockedRelicIds: [...save.unlockedRelicIds],
    unlockedPotionIds: [...save.unlockedPotionIds],
    seenEnemyIds: [...save.seenEnemyIds],
    seenRelicIds: [...save.seenRelicIds],
    completedRunSeeds: [...save.completedRunSeeds]
  };

  for (const card of run.deck) {
    if (!next.unlockedCardIds.includes(card.cardId)) {
      next.unlockedCardIds.push(card.cardId);
    }
  }
  for (const relicId of run.relics) {
    if (!next.seenRelicIds.includes(relicId)) {
      next.seenRelicIds.push(relicId);
    }
  }
  if (run.combat) {
    for (const enemy of run.combat.enemies) {
      if (!next.seenEnemyIds.includes(enemy.enemyId)) {
        next.seenEnemyIds.push(enemy.enemyId);
      }
    }
  }
  if (run.reward?.relicId && !next.seenRelicIds.includes(run.reward.relicId)) {
    next.seenRelicIds.push(run.reward.relicId);
  }
  if (run.shop) {
    for (const relic of run.shop.relics) {
      if (!next.seenRelicIds.includes(relic.relicId)) {
        next.seenRelicIds.push(relic.relicId);
      }
    }
  }

  if (run.screen === 'victory') {
    if (!next.completedRunSeeds.includes(run.seed)) {
      next.completedRunSeeds.push(run.seed);
      next.completedRuns = save.completedRuns + 1;
    }
  }

  next.currentRun = run.screen === 'defeat' || run.screen === 'victory' ? undefined : run;
  return next;
}

export function resetProgress(): SaveData {
  const save = defaultSave();
  save.seenRelicIds = RELIC_DEFS.filter((relic) => relic.id === 'cinnabar_seal').map((relic) => relic.id);
  return save;
}
