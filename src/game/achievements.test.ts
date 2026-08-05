import { describe, it, expect } from 'vitest';
import { ACHIEVEMENTS, checkAchievements, getUnlockedCount, formatProgress, getAchievement } from './achievements';
import type { SaveData, RunState } from './types';

describe('achievements.ts', () => {
  describe('ACHIEVEMENTS', () => {
    it('should have valid achievement definitions', () => {
      expect(ACHIEVEMENTS.length).toBeGreaterThan(0);
      
      for (const achievement of ACHIEVEMENTS) {
        expect(achievement.id).toBeDefined();
        expect(achievement.name).toBeDefined();
        expect(achievement.description).toBeDefined();
        expect(achievement.icon).toBeDefined();
        expect(achievement.maxProgress).toBeGreaterThan(0);
      }
    });

    it('should have hidden achievements', () => {
      const hiddenAchievements = ACHIEVEMENTS.filter(a => a.hidden);
      expect(hiddenAchievements.length).toBeGreaterThan(0);
      
      // 验证隐藏成就的id
      expect(hiddenAchievements.find(a => a.id === 'monk_win')).toBeDefined();
      expect(hiddenAchievements.find(a => a.id === 'sorcerer_win')).toBeDefined();
      expect(hiddenAchievements.find(a => a.id === 'alchemist_win')).toBeDefined();
      expect(hiddenAchievements.find(a => a.id === 'ascension_10')).toBeDefined();
      expect(hiddenAchievements.find(a => a.id === 'four_act')).toBeDefined();
    });
  });

  describe('getAchievement', () => {
    it('should return achievement by id', () => {
      const achievement = getAchievement('first_win');
      expect(achievement).toBeDefined();
      expect(achievement?.name).toBe('功德圆满');
    });

    it('should return undefined for invalid id', () => {
      const achievement = getAchievement('invalid_id');
      expect(achievement).toBeUndefined();
    });
  });

  describe('checkAchievements', () => {
    it('should unlock first_run after one completed run', () => {
      const save = {
        version: 1,
        unlockedCardIds: [],
        unlockedRelicIds: [],
        unlockedPotionIds: [],
        seenEnemyIds: [],
        seenRelicIds: [],
        completedRuns: 1,
        completedRunSeeds: [],
        unlockedAscension: 0,
        deckStats: [],
        settings: { reducedMotion: false, compactCards: false }
      } as SaveData;
      
      const achievements = checkAchievements(save);
      
      expect(achievements.find(a => a.id === 'first_run')?.unlocked).toBe(true);
    });

    it('should unlock win achievements based on completed runs', () => {
      const save = {
        version: 1,
        unlockedCardIds: [],
        unlockedRelicIds: [],
        unlockedPotionIds: [],
        seenEnemyIds: [],
        seenRelicIds: [],
        completedRuns: 5,
        completedRunSeeds: [],
        unlockedAscension: 0,
        deckStats: [],
        settings: { reducedMotion: false, compactCards: false }
      } as SaveData;
      
      const achievements = checkAchievements(save);
      
      expect(achievements.find(a => a.id === 'first_win')?.unlocked).toBe(true);
      expect(achievements.find(a => a.id === 'three_wins')?.unlocked).toBe(true);
      expect(achievements.find(a => a.id === 'five_wins')?.unlocked).toBe(true);
      expect(achievements.find(a => a.id === 'ten_wins')?.unlocked).toBe(false);
    });

    it('should check max_hp achievement', () => {
      const save = {
        version: 1,
        unlockedCardIds: [],
        unlockedRelicIds: [],
        unlockedPotionIds: [],
        seenEnemyIds: [],
        seenRelicIds: [],
        completedRuns: 1,
        completedRunSeeds: [],
        unlockedAscension: 0,
        deckStats: [],
        settings: { reducedMotion: false, compactCards: false }
      } as SaveData;
      
      const run = {
        version: 1,
        seed: 'test',
        rngState: 12345,
        character: 'taoist',
        ascensionLevel: 0,
        screen: 'victory',
        act: 1,
        floor: 1,
        hp: 100,
        maxHp: 100,
        gold: 0,
        deck: [],
        relics: [],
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
      
      const achievements = checkAchievements(save, run);
      
      expect(achievements.find(a => a.id === 'max_hp')?.unlocked).toBe(true);
    });

    it('should check hidden character achievements', () => {
      const save = {
        version: 1,
        unlockedCardIds: [],
        unlockedRelicIds: [],
        unlockedPotionIds: [],
        seenEnemyIds: [],
        seenRelicIds: [],
        completedRuns: 1,
        completedRunSeeds: [],
        unlockedAscension: 0,
        deckStats: [],
        settings: { reducedMotion: false, compactCards: false }
      } as SaveData;
      
      const run = {
        version: 1,
        seed: 'test',
        rngState: 12345,
        character: 'monk',
        ascensionLevel: 0,
        screen: 'victory',
        act: 1,
        floor: 1,
        hp: 70,
        maxHp: 72,
        gold: 0,
        deck: [],
        relics: [],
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
      
      const achievements = checkAchievements(save, run);
      
      expect(achievements.find(a => a.id === 'monk_win')?.unlocked).toBe(true);
    });

    it('should check ascension achievement', () => {
      const save = {
        version: 1,
        unlockedCardIds: [],
        unlockedRelicIds: [],
        unlockedPotionIds: [],
        seenEnemyIds: [],
        seenRelicIds: [],
        completedRuns: 1,
        completedRunSeeds: [],
        unlockedAscension: 10,
        deckStats: [],
        settings: { reducedMotion: false, compactCards: false }
      } as SaveData;
      
      const run = {
        version: 1,
        seed: 'test',
        rngState: 12345,
        character: 'taoist',
        ascensionLevel: 10,
        screen: 'victory',
        act: 1,
        floor: 1,
        hp: 70,
        maxHp: 72,
        gold: 0,
        deck: [],
        relics: [],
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
      
      const achievements = checkAchievements(save, run);
      
      expect(achievements.find(a => a.id === 'ascension_10')?.unlocked).toBe(true);
    });

    it('should check four_act achievement', () => {
      const save = {
        version: 1,
        unlockedCardIds: [],
        unlockedRelicIds: [],
        unlockedPotionIds: [],
        seenEnemyIds: [],
        seenRelicIds: [],
        completedRuns: 1,
        completedRunSeeds: [],
        unlockedAscension: 0,
        deckStats: [],
        settings: { reducedMotion: false, compactCards: false }
      } as SaveData;
      
      const run = {
        version: 1,
        seed: 'test',
        rngState: 12345,
        character: 'taoist',
        ascensionLevel: 0,
        screen: 'victory',
        act: 4,
        floor: 1,
        hp: 70,
        maxHp: 72,
        gold: 0,
        deck: [],
        relics: [],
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
      
      const achievements = checkAchievements(save, run);
      
      expect(achievements.find(a => a.id === 'four_act')?.unlocked).toBe(true);
    });
  });

  describe('getUnlockedCount', () => {
    it('should count unlocked achievements', () => {
      // 创建新的成就数组副本，只解锁前两个
      const achievements = ACHIEVEMENTS.map(a => ({ ...a, unlocked: false }));
      achievements[0].unlocked = true;
      achievements[1].unlocked = true;
      
      const count = getUnlockedCount(achievements);
      expect(count).toBe(2);
    });
  });

  describe('formatProgress', () => {
    it('should format single progress as completed/未完成', () => {
      const achievement = ACHIEVEMENTS[0];
      achievement.unlocked = false;
      
      expect(formatProgress(achievement)).toBe('未完成');
      
      achievement.unlocked = true;
      expect(formatProgress(achievement)).toBe('已完成');
    });

    it('should format multi progress as x/y', () => {
      const achievement = ACHIEVEMENTS.find(a => a.id === 'three_wins')!;
      achievement.progress = 2;
      achievement.maxProgress = 3;
      
      expect(formatProgress(achievement)).toBe('2/3');
    });
  });
});