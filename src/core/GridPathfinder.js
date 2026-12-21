const DIRS = [
  { dx: 1, dy: 0 },
  { dx: -1, dy: 0 },
  { dx: 0, dy: 1 },
  { dx: 0, dy: -1 },
];

function keyOf(x, y) {
  return `${x},${y}`;
}

function heuristic(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

/**
 * 4-way A* pathfinder on a 2D collision grid (0 = walkable, 1 = blocked).
 * Excludes the start tile and returns [] if unreachable or start === goal.
 */
export function findPath(grid, start, goal) {
  if (!Array.isArray(grid) || grid.length === 0 || !start || !goal) {
    return [];
  }

  const height = grid.length;
  const width = grid[0].length;
  const { tileX: sx, tileY: sy } = start;
  const { tileX: gx, tileY: gy } = goal;

  if (sx === gx && sy === gy) {
    return [];
  }

  if (gx < 0 || gy < 0 || gx >= width || gy >= height || grid[gy][gx] !== 0) {
    return [];
  }
  if (sx < 0 || sy < 0 || sx >= width || sy >= height) {
    return [];
  }

  const openSet = new Map();
  const closedSet = new Set();
  const cameFrom = new Map();
  const gScore = new Map();

  const startKey = keyOf(sx, sy);
  gScore.set(startKey, 0);
  openSet.set(startKey, { x: sx, y: sy, f: heuristic(sx, sy, gx, gy) });

  while (openSet.size > 0) {
    let currentKey = null;
    let current = null;
    for (const [k, node] of openSet.entries()) {
      if (!current || node.f < current.f) {
        current = node;
        currentKey = k;
      }
    }

    if (current.x === gx && current.y === gy) {
      const path = [];
      let traceKey = currentKey;
      while (traceKey && traceKey !== startKey) {
        const [tx, ty] = traceKey.split(',').map(Number);
        path.push({ tileX: tx, tileY: ty });
        traceKey = cameFrom.get(traceKey);
      }
      path.reverse();
      return path;
    }

    openSet.delete(currentKey);
    closedSet.add(currentKey);

    const currentG = gScore.get(currentKey) ?? Infinity;
    for (const { dx, dy } of DIRS) {
      const nx = current.x + dx;
      const ny = current.y + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      if (grid[ny][nx] !== 0) continue;

      const nKey = keyOf(nx, ny);
      if (closedSet.has(nKey)) continue;

      const tentativeG = currentG + 1;
      if (tentativeG < (gScore.get(nKey) ?? Infinity)) {
        cameFrom.set(nKey, currentKey);
        gScore.set(nKey, tentativeG);
        openSet.set(nKey, { x: nx, y: ny, f: tentativeG + heuristic(nx, ny, gx, gy) });
      }
    }
  }

  return [];
}
