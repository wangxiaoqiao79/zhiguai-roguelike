import { describe, it, expect } from 'vitest';
import { startNewRun } from './run';
import { enterNode, startCombat, aliveEnemies, createCard } from './combat';
import type { RunState } from './types';

describe('combat.ts', () => {
  describe('createCard', () => {
    it('should create a card with unique uid', () => {
      const run = startNewRun('test-card', 'taoist', 0);
      const card1 = createCard(run, 'strike', false);
      const card2 = createCard(run, 'defend', false);
      
      expect(card1.uid).not.toBe(card2.uid);
      expect(card1.cardId).toBe('strike');
      expect(card2.cardId).toBe('defend');
    });

    it('should increment nextCardUid', () => {
      const run = startNewRun('test-card-uid', 'taoist', 0);
      const initialUid = run.nextCardUid;
      createCard(run, 'strike', false);
      expect(run.nextCardUid).toBe(initialUid + 1);
    });
  });

  describe('aliveEnemies', () => {
    it('should return only enemies with hp > 0', () => {
      const run = startNewRun('test-alive', 'taoist', 0);
      // 模拟战斗状态
      const mockMove = { id: 'test_move', name: '测试', intent: 'attack' as const, weight: 1, damage: 5 };
      run.combat = {
        id: 'combat1',
        nodeType: 'battle',
        turn: 1,
        energy: 3,
        maxEnergy: 3,
        block: 0,
        drawPile: [],
        hand: [],
        discardPile: [],
        exhaustPile: [],
        enemies: [
          { uid: 'enemy1', enemyId: 'test', hp: 10, maxHp: 10, block: 0, statuses: {}, move: mockMove },
          { uid: 'enemy2', enemyId: 'test', hp: 0, maxHp: 10, block: 0, statuses: {}, move: mockMove },
          { uid: 'enemy3', enemyId: 'test', hp: 5, maxHp: 10, block: 0, statuses: {}, move: mockMove }
        ],
        playerStatuses: {},
        phase: 'player',
        log: [],
        playedThisTurn: {},
        relicOnce: {}
      };
      
      if (run.combat) {
        const alive = aliveEnemies(run.combat);
        expect(alive.length).toBe(2);
        expect(alive.find(e => e.uid === 'enemy1')).toBeDefined();
        expect(alive.find(e => e.uid === 'enemy3')).toBeDefined();
        expect(alive.find(e => e.uid === 'enemy2')).toBeUndefined();
      }
    });
  });

  describe('enterNode', () => {
    it('should start combat for battle nodes', () => {
      const run = startNewRun('test-enter-battle', 'taoist', 0);
      // 找到第一个战斗节点
      const battleNodeId = run.availableNodeIds[0];
      
      const entered = enterNode(run, battleNodeId);
      
      expect(entered.screen).toBe('combat');
      expect(entered.combat).toBeDefined();
      expect(entered.currentNodeId).toBe(battleNodeId);
    });

    it('should not enter unavailable nodes', () => {
      const run = startNewRun('test-enter-invalid', 'taoist', 0);
      const invalidNodeId = 'invalid-node-id';
      
      const entered = enterNode(run, invalidNodeId);
      
      // 应该保持原状态
      expect(entered.screen).toBe('map');
      expect(entered.currentNodeId).toBeUndefined();
    });
  });

  describe('startCombat', () => {
    it('should initialize combat state correctly', () => {
      const run = startNewRun('test-start-combat', 'taoist', 0);
      const combatRun = startCombat(run, 'battle');
      
      expect(combatRun.combat).toBeDefined();
      expect(combatRun.combat?.turn).toBe(1);
      expect(combatRun.combat?.energy).toBe(3);
      expect(combatRun.combat?.maxEnergy).toBe(3);
      expect(combatRun.combat?.hand.length).toBe(5); // HAND_SIZE
      // block可能因为遗物效果（朱砂印）而大于0
      expect(combatRun.combat?.block).toBeGreaterThanOrEqual(0);
      expect(combatRun.combat?.enemies.length).toBeGreaterThan(0);
    });

    it('should have enemies with valid hp', () => {
      const run = startNewRun('test-combat-enemies', 'taoist', 0);
      const combatRun = startCombat(run, 'battle');
      
      for (const enemy of combatRun.combat?.enemies || []) {
        expect(enemy.hp).toBeGreaterThan(0);
        expect(enemy.maxHp).toBeGreaterThanOrEqual(enemy.hp);
        expect(enemy.statuses).toBeDefined();
      }
    });
  });
});