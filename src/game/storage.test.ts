import { describe, it, expect, beforeEach, vi } from 'vitest';
import { defaultSave, loadSave, persistSave, mergeRunIntoSave } from './storage';
import type { SaveData, RunState } from './types';

// Mock localStorage
const mockStorage = () => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => { store[key] = value; },
    removeItem: (key: string) => { delete store[key]; },
    clear: () => { store = {}; }
  };
};

describe('storage.ts', () => {
  describe('defaultSave', () => {
    it('should create a valid default save data', () => {
      const save = defaultSave();
      
      expect(save.version).toBe(1);
      expect(save.unlockedCardIds.length).toBeGreaterThan(0);
      expect(save.unlockedRelicIds.length).toBe(0);
      expect(save.unlockedPotionIds.length).toBe(0);
      expect(save.seenEnemyIds.length).toBe(0);
      expect(save.seenRelicIds.length).toBeGreaterThan(0);
      expect(save.completedRuns).toBe(0);
      expect(save.completedRunSeeds.length).toBe(0);
      expect(save.unlockedAscension).toBe(0);
      expect(save.deckStats.length).toBe(0);
      expect(save.settings.reducedMotion).toBe(false);
      expect(save.settings.compactCards).toBe(false);
    });

    it('should include starter and common cards', () => {
      const save = defaultSave();
      
      // 应该包含基础卡牌
      expect(save.unlockedCardIds).toContain('taomu_sword');
      expect(save.unlockedCardIds).toContain('paper_guard');
    });
  });

  describe('loadSave', () => {
    it('should return default save when storage is empty', () => {
      const storage = mockStorage();
      const save = loadSave(storage as any);
      
      expect(save.version).toBe(1);
      expect(save.completedRuns).toBe(0);
    });

    it('should load existing save data', () => {
      const storage = mockStorage();
      const existingSave = {
        version: 1,
        completedRuns: 5,
        unlockedCardIds: ['strike', 'defend', 'bash'],
        unlockedRelicIds: ['cinnabar_seal'],
        unlockedPotionIds: [],
        seenEnemyIds: ['enemy1'],
        seenRelicIds: ['cinnabar_seal'],
        completedRunSeeds: ['seed1', 'seed2'],
        unlockedAscension: 2,
        deckStats: [],
        settings: { reducedMotion: true, compactCards: false }
      };
      storage.setItem('zhiguai-card-run-save-v1', JSON.stringify(existingSave));
      
      const save = loadSave(storage as any);
      
      expect(save.completedRuns).toBe(5);
      expect(save.unlockedCardIds).toContain('bash');
      expect(save.unlockedRelicIds).toContain('cinnabar_seal');
      expect(save.seenEnemyIds).toContain('enemy1');
      expect(save.unlockedAscension).toBe(2);
      expect(save.settings.reducedMotion).toBe(true);
    });

    it('should merge unlockedCardIds with defaults', () => {
      const storage = mockStorage();
      const existingSave = {
        version: 1,
        unlockedCardIds: ['rare_card'],
        unlockedRelicIds: [],
        unlockedPotionIds: [],
        seenEnemyIds: [],
        seenRelicIds: [],
        completedRuns: 0,
        completedRunSeeds: [],
        unlockedAscension: 0,
        deckStats: [],
        settings: { reducedMotion: false, compactCards: false }
      };
      storage.setItem('zhiguai-card-run-save-v1', JSON.stringify(existingSave));
      
      const save = loadSave(storage as any);
      
      // 应该包含默认卡牌和新解锁的卡牌
      expect(save.unlockedCardIds).toContain('taomu_sword');
      expect(save.unlockedCardIds).toContain('rare_card');
    });
  });

  describe('persistSave', () => {
    it('should save data to storage', () => {
      const storage = mockStorage();
      const save = defaultSave();
      save.completedRuns = 3;
      
      persistSave(save, storage as any);
      
      const savedData = JSON.parse(storage.getItem('zhiguai-card-run-save-v1') || '');
      expect(savedData.completedRuns).toBe(3);
    });
  });

  describe('mergeRunIntoSave', () => {
    it('should merge current run into save', () => {
      const save = defaultSave();
      const run = {
        version: 1,
        seed: 'test-seed',
        rngState: 12345,
        character: 'taoist',
        ascensionLevel: 0,
        screen: 'map',
        act: 1,
        floor: 1,
        hp: 70,
        maxHp: 72,
        gold: 100,
        deck: [],
        relics: ['cinnabar_seal'],
        equippedTalismans: [],
        potions: [],
        maps: [],
        availableNodeIds: [],
        completedNodeIds: [],
        nextCardUid: 1,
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
      } as RunState;
      
      const merged = mergeRunIntoSave(save, run);
      
      expect(merged.currentRun).toBeDefined();
      expect(merged.currentRun?.seed).toBe('test-seed');
    });
  });
});