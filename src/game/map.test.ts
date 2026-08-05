import { describe, it, expect } from 'vitest';
import { generateActMap, MAX_ACT, findNode, findCurrentMap } from './map';
import type { ActMap, MapNode } from './types';

describe('map.ts', () => {
  describe('MAX_ACT', () => {
    it('should be 4 (four acts)', () => {
      expect(MAX_ACT).toBe(4);
    });
  });

  describe('generateActMap', () => {
    it('should generate a valid map structure', () => {
      const result = generateActMap(1);
      
      expect(result.map).toBeDefined();
      expect(result.rngState).toBeDefined();
      expect(result.map.rows.length).toBeGreaterThan(0);
    });

    it('should have correct node types for first and last rows', () => {
      const result = generateActMap(1);
      const rows = result.map.rows;
      
      // 第一行应该是战斗节点
      for (const node of rows[0]) {
        expect(node.type).toBe('battle');
      }
      
      // 最后一行应该是Boss节点
      const lastRow = rows[rows.length - 1];
      expect(lastRow.length).toBe(1);
      expect(lastRow[0].type).toBe('boss');
    });

    it('should have rest nodes before boss', () => {
      const result = generateActMap(1);
      const rows = result.map.rows;
      const secondLastRow = rows[rows.length - 2];
      
      for (const node of secondLastRow) {
        expect(node.type).toBe('rest');
      }
    });

    it('should have valid connections between rows', () => {
      const result = generateActMap(1);
      const rows = result.map.rows;
      
      // 检查每个节点的连接指向下一行的节点
      for (let i = 0; i < rows.length - 1; i++) {
        for (const node of rows[i]) {
          expect(node.connections.length).toBeGreaterThan(0);
          
          // 所有连接应该指向下一行
          for (const connId of node.connections) {
            const targetNode = rows[i + 1].find(n => n.id === connId);
            expect(targetNode).toBeDefined();
          }
        }
      }
    });

    it('should generate different maps for different acts', () => {
      const act1 = generateActMap(1);
      const act2 = generateActMap(2);
      const act3 = generateActMap(3);
      const act4 = generateActMap(4);
      
      // 不同幕的地图应该有不同的act标记
      expect(act1.map.rows[0][0].act).toBe(1);
      expect(act2.map.rows[0][0].act).toBe(2);
      expect(act3.map.rows[0][0].act).toBe(3);
      expect(act4.map.rows[0][0].act).toBe(4);
    });

    it('should have unique node ids', () => {
      const result = generateActMap(1);
      const allIds: string[] = [];
      
      for (const row of result.map.rows) {
        for (const node of row) {
          expect(allIds).not.toContain(node.id);
          allIds.push(node.id);
        }
      }
    });
  });

  describe('findNode', () => {
    it('should find node by id', () => {
      const result = generateActMap(1);
      const firstNodeId = result.map.rows[0][0].id;
      
      const node = findNode({ maps: [result.map], act: 1 } as any, firstNodeId);
      
      expect(node).toBeDefined();
      expect(node?.id).toBe(firstNodeId);
    });

    it('should return undefined for invalid node id', () => {
      const result = generateActMap(1);
      
      const node = findNode({ maps: [result.map], act: 1 } as any, 'invalid-id');
      
      expect(node).toBeUndefined();
    });
  });

  describe('findCurrentMap', () => {
    it('should return the map for current act', () => {
      const map1 = generateActMap(1).map;
      const map2 = generateActMap(2).map;
      
      const currentMap = findCurrentMap({ maps: [map1, map2], act: 2 } as any);
      
      expect(currentMap).toBe(map2);
    });
  });
});