// Lumen Hollow — carry a lantern down five maze depths.
// Keyboard: WASD/arrows. Mouse: click a cell and walk there (pathfound).
// Each depth: find the exit portal; deeper depths lock it behind a key
// and send violet wraiths hunting along the corridors.

import { makeRng, generateMaze, bfs, pathTo, farthestCell } from './maze.js';
import { drawScene, mazeOrigin } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const SEED = parseInt(params.get('seed') || '7', 10);

const DEPTHS = [
  { cols: 15, rows: 11, wraiths: 0, keys: 0, embers: 8, light: 4.6, braid: 0.35 },
  { cols: 19, rows: 13, wraiths: 1, keys: 1, embers: 10, light: 4.3, braid: 0.3 },
  { cols: 23, rows: 15, wraiths: 2, keys: 1, embers: 12, light: 4.0, braid: 0.28 },
  { cols: 27, rows: 17, wraiths: 3, keys: 1, embers: 14, light: 3.8, braid: 0.25 },
  { cols: 31, rows: 19, wraiths: 4, keys: 1, embers: 16, light: 3.6, braid: 0.22 },
];

const st = {
  mode: 'title', // title | play | paused | dead | win
  depth: 1,
  maxDepth: DEPTHS.length,
  score: 0,
  steps: 0,
  elapsed: 0,
  time: 0,
  hearts: 3,
  maxHearts: 3,
  maze: null,
  player: { x: 0.5, y: 0.5, face: 1 },
  wraiths: [],
  embers: [],
  embersGot: 0,
  key: null,
  keysHeld: 0,
  keysNeeded: 0,
  exit: { x: 0, y: 0 },
  explored: new Set(),
  lightRadius: 4.5,
  banner: null,
  hurtCooldown: 0,
  walkPath: null,
};

function startDepth(depth, keepScore) {
  const cfg = DEPTHS[depth - 1];
  const rng = makeRng(SEED * 1000 + depth * 77);
  st.maze = generateMaze(cfg.cols, cfg.rows, rng, cfg.braid);
  st.depth = depth;
  st.lightRadius = cfg.light;
  st.player = { x: 0.5, y: 0.5, face: 1 };
  st.walkPath = null;
  st.explored = new Set();
  st.keysHeld = 0;
  st.keysNeeded = cfg.keys;
  st.embersGot = 0;
  if (!keepScore) { st.score = 0; st.steps = 0; st.elapsed = 0; st.hearts = st.maxHearts; }

  const used = new Set([0]);
  const keyOf = (x, y) => y * cfg.cols + x;
  const [ex, ey] = farthestCell(st.maze, 0, 0, used);
  st.exit = { x: ex, y: ey };
  used.add(keyOf(ex, ey));

  st.key = null;
  if (cfg.keys > 0) {
    // Key sits far from both start and exit, so the route bends.
    const fromStart = bfs(st.maze, 0, 0).dist;
    const fromExit = bfs(st.maze, ex, ey).dist;
    let best = null, bestScore = -1;
    for (let y = 0; y < cfg.rows; y++) for (let x = 0; x < cfg.cols; x++) {
      if (used.has(keyOf(x, y))) continue;
      const s = Math.min(fromStart.get(keyOf(x, y)) || 0, fromExit.get(keyOf(x, y)) || 0);
      if (s > bestScore) { bestScore = s; best = [x, y]; }
    }
    st.key = { x: best[0], y: best[1], taken: false };
    used.add(keyOf(best[0], best[1]));
  }

  // Embers scattered on random free cells.
  st.embers = [];
  let guard = 0;
  while (st.embers.length < cfg.embers && guard++ < 4000) {
    const x = Math.floor(rng() * cfg.cols), y = Math.floor(rng() * cfg.rows);
    if (used.has(keyOf(x, y))) continue;
    used.add(keyOf(x, y));
    st.embers.push({ x, y, taken: false });
  }

  // Wraiths spawn far from the player.
  st.wraiths = [];
  const dist = bfs(st.maze, 0, 0).dist;
  guard = 0;
  while (st.wraiths.length < cfg.wraiths && guard++ < 4000) {
    const x = Math.floor(rng() * cfg.cols), y = Math.floor(rng() * cfg.rows);
    if ((dist.get(keyOf(x, y)) || 0) < cfg.cols * 0.7) continue;
    if (st.wraiths.some(w => Math.abs(w.x - x - 0.5) < 3 && Math.abs(w.y - y - 0.5) < 3)) continue;
    st.wraiths.push({ x: x + 0.5, y: y + 0.5, path: null, repath: Math.random() * 0.5, phase: rng() * 6.28 });
  }
  markExplored();
}

function markExplored() {
  const px = Math.floor(st.player.x), py = Math.floor(st.player.y);
  const r = Math.ceil(st.lightRadius);
  for (let y = py - r; y <= py + r; y++) {
    for (let x = px - r; x <= px + r; x++) {
      if (x < 0 || y < 0 || x >= st.maze.cols || y >= st.maze.rows) continue;
      if (Math.hypot(x + 0.5 - st.player.x, y + 0.5 - st.player.y) < st.lightRadius) {
        st.explored.add(y * st.maze.cols + x);
      }
    }
  }
}

// Can a circle at (x, y) with radius r stand here? Walls are cell edges.
function blocked(x, y, r) {
  const cx = Math.floor(x), cy = Math.floor(y);
  const cell = st.maze.at(cx, cy);
  if (!cell) return true;
  const fx = x - cx, fy = y - cy;
  if (fx < r && cell.walls.w) return true;
  if (fx > 1 - r && cell.walls.e) return true;
  if (fy < r && cell.walls.n) return true;
  if (fy > 1 - r && cell.walls.s) return true;
  // Corner posts where two walls meet.
  const corners = [
    [0, 0, cell.walls.n || cell.walls.w],
    [1, 0, cell.walls.n || cell.walls.e],
    [0, 1, cell.walls.s || cell.walls.w],
    [1, 1, cell.walls.s || cell.walls.e],
  ];
  for (const [px, py, solid] of corners) {
    if (solid && Math.hypot(fx - px, fy - py) < r * 0.9) return true;
  }
  return false;
}

function moveEntity(e, dx, dy, r) {
  if (!blocked(e.x + dx, e.y, r)) e.x += dx;
  if (!blocked(e.x, e.y + dy, r)) e.y += dy;
}

const keys = new Set();
let stepAcc = 0;

function update(dt) {
  st.time += dt;
  if (st.mode !== 'play') return;
  st.elapsed += dt;
  st.hurtCooldown = Math.max(0, st.hurtCooldown - dt);

  // Player movement: keys win over click-path.
  let dx = 0, dy = 0;
  if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
  if (keys.has('d') || keys.has('arrowright')) dx += 1;
  if (keys.has('w') || keys.has('arrowup')) dy -= 1;
  if (keys.has('s') || keys.has('arrowdown')) dy += 1;
  const speed = 4.6; // cells per second
  if (dx || dy) {
    st.walkPath = null;
    const len = Math.hypot(dx, dy);
    const ox = st.player.x, oy = st.player.y;
    moveEntity(st.player, (dx / len) * speed * dt, (dy / len) * speed * dt, 0.3);
    if (dx) st.player.face = Math.sign(dx);
    if (Math.abs(st.player.x - ox) + Math.abs(st.player.y - oy) < speed * dt * 0.2) {
      if (!st.bumpCd || st.time - st.bumpCd > 0.35) { sfx.bump(); st.bumpCd = st.time; }
    }
  } else if (st.walkPath && st.walkPath.length) {
    const [tx, ty] = st.walkPath[0];
    const gx = tx + 0.5 - st.player.x, gy = ty + 0.5 - st.player.y;
    const d = Math.hypot(gx, gy);
    if (d < 0.08) st.walkPath.shift();
    else {
      moveEntity(st.player, (gx / d) * speed * dt, (gy / d) * speed * dt, 0.3);
      if (Math.abs(gx) > 0.05) st.player.face = Math.sign(gx);
    }
  }
  const moved = Math.hypot(st.player.x - (st.lastX ?? st.player.x), st.player.y - (st.lastY ?? st.player.y));
  stepAcc += moved;
  if (stepAcc > 1) { st.steps++; stepAcc -= 1; sfx.step(); }
  st.lastX = st.player.x; st.lastY = st.player.y;
  markExplored();

  const pcx = Math.floor(st.player.x), pcy = Math.floor(st.player.y);

  // Pickups.
  for (const e of st.embers) {
    if (!e.taken && e.x === pcx && e.y === pcy) {
      e.taken = true; st.embersGot++; st.score += 25; sfx.ember();
    }
  }
  if (st.key && !st.key.taken && st.key.x === pcx && st.key.y === pcy) {
    st.key.taken = true; st.keysHeld++; st.score += 100; sfx.key();
  }

  // Wraiths hunt along corridors, repathing twice a second.
  for (const w of st.wraiths) {
    w.repath -= dt;
    if (w.repath <= 0) {
      w.repath = 0.5;
      const from = bfs(st.maze, Math.floor(w.x), Math.floor(w.y));
      w.path = pathTo(from, Math.floor(w.x), Math.floor(w.y), pcx, pcy);
      if (w.path) w.path.shift();
    }
    if (w.path && w.path.length) {
      const [tx, ty] = w.path[0];
      const gx = tx + 0.5 - w.x, gy = ty + 0.5 - w.y;
      const d = Math.hypot(gx, gy);
      const ws = 2.1 + st.depth * 0.22;
      if (d < 0.1) w.path.shift();
      else moveEntity(w, (gx / d) * ws * dt, (gy / d) * ws * dt, 0.28);
    }
    if (Math.hypot(w.x - st.player.x, w.y - st.player.y) < 0.55 && st.hurtCooldown <= 0) {
      st.hearts--;
      st.hurtCooldown = 1.6;
      st.score = Math.max(0, st.score - 50);
      sfx.hurt();
      // Knock the wraith back to its spawn corner of the maze.
      const [fx, fy] = farthestCell(st.maze, pcx, pcy, null);
      w.x = fx + 0.5; w.y = fy + 0.5; w.path = null;
      if (st.hearts <= 0) {
        st.mode = 'dead';
        sfx.lose();
        st.banner = {
          title: 'The lantern goes out',
          lines: [`You reached depth ${st.depth} of ${st.maxDepth}.`,
            `Score ${st.score} · time ${Math.floor(st.elapsed / 60)}:${String(Math.floor(st.elapsed % 60)).padStart(2, '0')} · ${st.steps} steps`],
          prompt: 'Press Enter to try again',
        };
      }
    }
  }

  // Exit.
  if (pcx === st.exit.x && pcy === st.exit.y) {
    if (st.keysHeld >= st.keysNeeded) {
      const bonus = 200 + st.embersGot * 10;
      st.score += bonus;
      if (st.depth >= st.maxDepth) {
        st.mode = 'win';
        sfx.win();
        const t = Math.floor(st.elapsed);
        st.banner = {
          title: 'Dawn below the hollow',
          lines: [`All ${st.maxDepth} depths cleared!`,
            `Final score ${st.score} · time ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')} · ${st.steps} steps`,
            `Hearts left: ${'♥'.repeat(st.hearts)}`],
          prompt: 'Press Enter to descend again',
        };
      } else {
        sfx.descend();
        startDepth(st.depth + 1, true);
      }
    } else if (!st.lockCd || st.time - st.lockCd > 1.2) {
      st.lockCd = st.time;
      sfx.bump();
    }
  }
}

function showTitle() {
  st.mode = 'title';
  startDepth(1, false);
  st.banner = {
    title: 'Lumen Hollow',
    lines: [
      'Carry your lantern down five maze depths.',
      'Find the green exit portal on every floor —',
      'deeper doors are locked, and wraiths hunt the dark.',
      'WASD / arrows or click to walk · grab embers for score',
    ],
    prompt: 'Press Enter or click to begin',
  };
}

function beginRun() {
  st.banner = null;
  st.mode = 'play';
  startDepth(1, false);
}

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  keys.add(k);
  if (k === 'm') setMuted(!isMuted());
  if (k === 'p' && (st.mode === 'play' || st.mode === 'paused')) {
    st.mode = st.mode === 'play' ? 'paused' : 'play';
    st.banner = st.mode === 'paused'
      ? { title: 'Paused', lines: ['The lantern waits.'], prompt: 'Press P to continue' }
      : null;
  }
  if (k === 'r' && st.mode === 'play') startDepth(st.depth, true);
  if (k === 'enter' || k === ' ') {
    if (st.mode === 'title' || st.mode === 'dead' || st.mode === 'win') beginRun();
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

canvas.addEventListener('click', (e) => {
  if (st.mode === 'title' || st.mode === 'dead' || st.mode === 'win') { beginRun(); return; }
  if (st.mode !== 'play') return;
  const rect = canvas.getBoundingClientRect();
  const mx = (e.clientX - rect.left) * (1280 / rect.width);
  const my = (e.clientY - rect.top) * (720 / rect.height);
  const { t, ox, oy } = mazeOrigin(st.maze);
  const cx = Math.floor((mx - ox) / t), cy = Math.floor((my - oy) / t);
  if (cx < 0 || cy < 0 || cx >= st.maze.cols || cy >= st.maze.rows) return;
  const from = bfs(st.maze, Math.floor(st.player.x), Math.floor(st.player.y));
  const path = pathTo(from, Math.floor(st.player.x), Math.floor(st.player.y), cx, cy);
  if (path) { path.shift(); st.walkPath = path; }
});

// Screenshot staging: ?shot=title|play|deep|win&seed=N renders a fixed scene.
function stageShot() {
  if (SHOT === 'title') { showTitle(); return; }
  if (SHOT === 'win') {
    beginRun();
    st.depth = 5; startDepth(5, true);
    st.score = 2450; st.elapsed = 486; st.steps = 912; st.hearts = 2;
    st.mode = 'win';
    st.banner = {
      title: 'Dawn below the hollow',
      lines: ['All 5 depths cleared!', 'Final score 2450 · time 8:06 · 912 steps', 'Hearts left: ♥♥'],
      prompt: 'Press Enter to descend again',
    };
    return;
  }
  beginRun();
  if (SHOT === 'deep') {
    st.depth = 4; startDepth(4, true);
    st.score = 1325; st.elapsed = 274; st.steps = 503; st.hearts = 2;
  } else {
    st.score = 350; st.elapsed = 96; st.steps = 148;
  }
  // Walk the player part-way toward the exit so the map is partly filled.
  const from = bfs(st.maze, 0, 0);
  const target = st.key && !st.key.taken ? [st.key.x, st.key.y] : [st.exit.x, st.exit.y];
  const path = pathTo(from, 0, 0, target[0], target[1]) || [[0, 0]];
  const stop = Math.min(path.length - 1, Math.floor(path.length * 0.55));
  for (let i = 0; i <= stop; i++) {
    st.player.x = path[i][0] + 0.5;
    st.player.y = path[i][1] + 0.5;
    markExplored();
  }
  // Collect embers along the walked route for a lived-in HUD.
  for (const e of st.embers) {
    if (st.explored.has(e.y * st.maze.cols + e.x) && Math.random() < 0.8) {
      e.taken = true; st.embersGot++;
    }
  }
  st.time = 2.4;
}

if (SHOT) stageShot();
else showTitle();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!SHOT) update(dt);
  else st.time += 0; // frozen scene for screenshots
  drawScene(ctx, st);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
