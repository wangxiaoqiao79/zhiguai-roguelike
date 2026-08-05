import { describe, it, expect } from 'vitest';
import { startNewRun, getDailyChallengeSeed, abandonRun } from './run';
import type { CharacterClass } from './types';

describe('run.ts', () => {
  describe('getDailyChallengeSeed', () => {
    it('should return a seed based on current date', () => {
      const seed = getDailyChallengeSeed();
      expect(seed).toMatch(/^每日挑战-\d{4}-\d{1,2}-\d{1,2}$/);
    });

    it('should return same seed for same day', () => {
      const seed1 = getDailyChallengeSeed();
      const seed2 = getDailyChallengeSeed();
      expect(seed1).toBe(seed2);
    });
  });

  describe('startNewRun', () => {
    it('should create a valid run state', () => {
      const run = startNewRun('test-seed', 'taoist', 0);
      
      expect(run.version).toBe(1);
      expect(run.seed).toBe('test-seed');
      expect(run.character).toBe('taoist');
      expect(run.ascensionLevel).toBe(0);
      expect(run.screen).toBe('map');
      expect(run.act).toBe(1);
      expect(run.floor).toBe(1);
      expect(run.hp).toBeGreaterThan(0);
      expect(run.maxHp).toBe(run.hp);
      expect(run.gold).toBeGreaterThan(0);
      expect(run.deck.length).toBeGreaterThan(0);
      expect(run.relics.length).toBeGreaterThan(0);
      expect(run.maps.length).toBe(1);
      expect(run.availableNodeIds.length).toBeGreaterThan(0);
    });

    it('should apply ascension HP penalty', () => {
      const run0 = startNewRun('test-asc-0', 'taoist', 0);
      const run5 = startNewRun('test-asc-5', 'taoist', 5);
      
      // 每级进阶减少3点生命值
      expect(run5.maxHp).toBe(run0.maxHp - 15);
    });

    it('should create different runs for different characters', () => {
      const taoistRun = startNewRun('test-char-1', 'taoist', 0);
      const monkRun = startNewRun('test-char-2', 'monk', 0);
      
      expect(taoistRun.character).toBe('taoist');
      expect(monkRun.character).toBe('monk');
      
      // 不同职业可能有不同的初始生命值和金币
      expect(taoistRun.maxHp).not.toBe(monkRun.maxHp);
    });

    it('should initialize stats with zeros', () => {
      const run = startNewRun('test-stats', 'taoist', 0);
      
      expect(run.stats.battlesWon).toBe(0);
      expect(run.stats.elitesWon).toBe(0);
      expect(run.stats.bossesWon).toBe(0);
      expect(run.stats.goldSpent).toBe(0);
      expect(run.stats.cardsRemoved).toBe(0);
      expect(run.stats.eventsResolved).toBe(0);
      expect(run.stats.damageDealt).toBe(0);
      expect(run.stats.cardsPlayed).toBe(0);
      expect(run.stats.potionsUsed).toBe(0);
    });

    it('should have starter deck based on character', () => {
      const run = startNewRun('test-deck', 'taoist', 0);
      
      // 验证卡牌有uid和cardId
      expect(run.deck[0]).toHaveProperty('uid');
      expect(run.deck[0]).toHaveProperty('cardId');
    });
  });

  describe('abandonRun', () => {
    it('should set screen to defeat and clear combat', () => {
      const run = startNewRun('test-abandon', 'taoist', 0);
      // 模拟进入战斗状态
      run.screen = 'combat';
      
      const abandoned = abandonRun(run);
      
      expect(abandoned.screen).toBe('defeat');
      expect(abandoned.combat).toBeUndefined();
    });
  });
});