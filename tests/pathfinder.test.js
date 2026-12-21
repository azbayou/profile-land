import test from 'node:test';
import assert from 'node:assert/strict';
import { findPath } from '../src/core/GridPathfinder.js';

test('findPath routes around a vertical wall', () => {
  const grid = [
    [0, 0, 1, 0, 0],
    [0, 0, 1, 0, 0],
    [0, 0, 1, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
  ];
  const path = findPath(grid, { tileX: 0, tileY: 0 }, { tileX: 4, tileY: 0 });
  assert.ok(path.length > 0);
  assert.deepEqual(path[path.length - 1], { tileX: 4, tileY: 0 });
  assert.ok(path.every((p) => grid[p.tileY][p.tileX] === 0));
});

test('findPath returns empty array when completely walled off', () => {
  const grid = [
    [0, 0, 1, 0],
    [0, 0, 1, 0],
    [0, 0, 1, 0],
  ];
  const path = findPath(grid, { tileX: 0, tileY: 1 }, { tileX: 3, tileY: 1 });
  assert.deepEqual(path, []);
});

test('findPath returns empty array when start equals goal', () => {
  const grid = [[0, 0], [0, 0]];
  assert.deepEqual(findPath(grid, { tileX: 1, tileY: 1 }, { tileX: 1, tileY: 1 }), []);
});
