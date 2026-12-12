// Maze generation and pathfinding for Lumen Hollow.
// A maze is a grid of cells; each cell stores its four walls.
// Generation: recursive backtracker, then "braiding" removes some
// dead-end walls so the player has loops to escape through.

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function () {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export const DIRS = [
  { dx: 0, dy: -1, wall: 'n', opp: 's' },
  { dx: 1, dy: 0, wall: 'e', opp: 'w' },
  { dx: 0, dy: 1, wall: 's', opp: 'n' },
  { dx: -1, dy: 0, wall: 'w', opp: 'e' },
];

export function generateMaze(cols, rows, rng, braidChance) {
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, seen: false });
    }
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows) ? null : cells[y * cols + x];
  const stack = [at(0, 0)];
  stack[0].seen = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS
      .map(d => ({ d, next: at(cur.x + d.dx, cur.y + d.dy) }))
      .filter(o => o.next && !o.next.seen);
    if (!options.length) { stack.pop(); continue; }
    const { d, next } = options[Math.floor(rng() * options.length)];
    cur.walls[d.wall] = false;
    next.walls[d.opp] = false;
    next.seen = true;
    stack.push(next);
  }
  // Braid: knock down a wall at some dead ends to create loops.
  for (const cell of cells) {
    const open = DIRS.filter(d => !cell.walls[d.wall]);
    if (open.length === 1 && rng() < braidChance) {
      const closed = DIRS.filter(d => cell.walls[d.wall] && at(cell.x + d.dx, cell.y + d.dy));
      if (closed.length) {
        const d = closed[Math.floor(rng() * closed.length)];
        cell.walls[d.wall] = false;
        at(cell.x + d.dx, cell.y + d.dy).walls[d.opp] = false;
      }
    }
  }
  return { cols, rows, cells, at };
}

// Breadth-first distances from a cell; also yields the parent map for paths.
export function bfs(maze, sx, sy) {
  const dist = new Map();
  const parent = new Map();
  const key = (x, y) => y * maze.cols + x;
  const queue = [[sx, sy]];
  dist.set(key(sx, sy), 0);
  while (queue.length) {
    const [x, y] = queue.shift();
    const cell = maze.at(x, y);
    for (const d of DIRS) {
      if (cell.walls[d.wall]) continue;
      const nx = x + d.dx, ny = y + d.dy;
      if (dist.has(key(nx, ny))) continue;
      dist.set(key(nx, ny), dist.get(key(x, y)) + 1);
      parent.set(key(nx, ny), [x, y]);
      queue.push([nx, ny]);
    }
  }
  return { dist, parent, key };
}

export function pathTo(bfsResult, sx, sy, tx, ty) {
  const { dist, parent, key } = bfsResult;
  if (!dist.has(key(tx, ty))) return null;
  const path = [[tx, ty]];
  let [x, y] = [tx, ty];
  while (!(x === sx && y === sy)) {
    [x, y] = parent.get(key(x, y));
    path.push([x, y]);
  }
  return path.reverse();
}

// The farthest reachable cell from (sx, sy) — used to place the exit and keys.
export function farthestCell(maze, sx, sy, exclude) {
  const { dist, key } = bfs(maze, sx, sy);
  let best = [sx, sy], bestD = -1;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (exclude && exclude.has(key(x, y))) continue;
      const d = dist.get(key(x, y)) ?? -1;
      if (d > bestD) { bestD = d; best = [x, y]; }
    }
  }
  return best;
}
