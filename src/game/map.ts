
import { ENEMY_DEFS } from './content';
import { hashSeed, nextRng, randomInt, shuffle, weightedPick } from './rng';
import type { ActMap, MapNode, NodeType, RunState } from './types';

export const RUN_VERSION = 1;
export const MAX_ACT = 4;

export function generateActMap(act: number, initialRngState = hashSeed(`act-${act}`)): { map: ActMap; rngState: number } {
  const widths: Record<number, number[]> = {
    1: [4, 5, 5, 5, 5, 4, 3, 1],
    2: [4, 5, 5, 5, 5, 4, 3, 1],
    3: [4, 5, 5, 5, 5, 4, 3, 1],
    4: [4, 5, 5, 5, 5, 4, 3, 1]
  };
  const actWidths = widths[act] || widths[1];
  let rngState = initialRngState;
  const rows: MapNode[][] = actWidths.map((width, rowIndex) =>
    Array.from({ length: width }, (_, colIndex) => {
      const typeResult = nodeTypeForRow(rowIndex, actWidths.length - 1, rngState, act);
      rngState = typeResult.rngState;
      return {
        id: `a${act}-r${rowIndex}-c${colIndex}`,
        act,
        row: rowIndex,
        col: colIndex,
        type: typeResult.type,
        connections: []
      };
    })
  );

  rows[0].forEach((node) => {
    node.type = 'battle';
  });
  rows[actWidths.length - 2].forEach((node) => {
    node.type = 'rest';
  });
  rows[actWidths.length - 1][0].type = 'boss';

  for (let rowIndex = 0; rowIndex < rows.length - 1; rowIndex += 1) {
    const currentRow = rows[rowIndex];
    const nextRow = rows[rowIndex + 1];
    for (const node of currentRow) {
      if (nextRow.length === 1) {
        node.connections = [nextRow[0].id];
        continue;
      }
      const normalized = node.col / Math.max(1, currentRow.length - 1);
      const ideal = Math.round(normalized * (nextRow.length - 1));
      const candidates = [ideal - 1, ideal, ideal + 1].filter((col) => col >= 0 && col < nextRow.length);
      const [shuffled, shuffledState] = shuffle(rngState, candidates);
      rngState = shuffledState;
      const [roll, next] = randomInt(rngState, 0, 100);
      rngState = next;
      const connectionCount = roll > 62 && candidates.length > 1 ? 2 : 1;
      node.connections = shuffled.slice(0, connectionCount).map((col) => nextRow[col].id);
    }

    const incoming = new Map(nextRow.map((node) => [node.id, 0]));
    for (const node of currentRow) {
      for (const targetId of node.connections) {
        incoming.set(targetId, (incoming.get(targetId) ?? 0) + 1);
      }
    }
    for (const target of nextRow) {
      if ((incoming.get(target.id) ?? 0) > 0) {
        continue;
      }
      const source = currentRow.reduce((best, candidate) => {
        const bestDistance = Math.abs(best.col / Math.max(1, currentRow.length - 1) - target.col / Math.max(1, nextRow.length - 1));
        const nextDistance = Math.abs(candidate.col / Math.max(1, currentRow.length - 1) - target.col / Math.max(1, nextRow.length - 1));
        return nextDistance < bestDistance ? candidate : best;
      }, currentRow[0]);
      source.connections = Array.from(new Set([...source.connections, target.id]));
    }
  }

  return { map: { act, rows }, rngState };
}

function nodeTypeForRow(row: number, lastRow: number, rngState: number, act: number): { type: NodeType; rngState: number } {
  if (row === 0) return { type: 'battle', rngState };
  if (row === lastRow) return { type: 'boss', rngState };
  if (row === lastRow - 1) return { type: 'rest', rngState };
  const table: Array<{ value: NodeType; weight: number }> = [
    { value: 'battle', weight: row <= 2 ? 48 : 34 },
    { value: 'event', weight: 24 },
    { value: 'shop', weight: row >= 2 ? 14 : 5 },
    { value: 'elite', weight: row >= 2 ? 14 + act * 2 : 2 },
    { value: 'rest', weight: row >= 4 ? 8 : 1 }
  ];
  const total = table.reduce((sum, item) => sum + item.weight, 0);
  const [roll, next] = randomInt(rngState, 0, total - 1);
  let cursor = roll;
  for (const item of table) {
    cursor -= item.weight;
    if (cursor < 0) {
      return { type: item.value, rngState: next };
    }
  }
  return { type: 'battle', rngState: next };
}

export function findCurrentMap(run: RunState): ActMap {
  const map = run.maps.find((candidate) => candidate.act === run.act);
  if (!map) {
    throw new Error(`Missing map for act ${run.act}`);
  }
  return map;
}

export function findNode(run: RunState, nodeId: string): MapNode | undefined {
  return findCurrentMap(run)
    .rows.flat()
    .find((node) => node.id === nodeId);
}

export function getCurrentActMap(run: RunState): ActMap {
  return findCurrentMap(run);
}
