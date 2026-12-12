// All drawing for Lumen Hollow: the lantern-lit maze, the explored
// minimap that fills as you walk, and the HUD sidebar.

export const VIEW = { x: 24, y: 24, w: 840, h: 672 };
export const SIDE = { x: 888, w: 368 };

const PAL = {
  bg: '#07090f',
  floor: '#1b2233',
  floorSeen: '#141a29',
  wall: '#3d4a6b',
  wallTop: '#5a6d99',
  gold: '#ffb042',
  ember: '#ffcf6e',
  exit: '#57e6a9',
  key: '#ffd94d',
  wraith: '#b388ff',
  text: '#e8ecf5',
  dim: '#8b96b3',
  heart: '#ff5d73',
};

export function tileSize(maze) {
  return Math.min(VIEW.w / maze.cols, VIEW.h / maze.rows);
}
export function mazeOrigin(maze) {
  const t = tileSize(maze);
  return {
    t,
    ox: VIEW.x + (VIEW.w - t * maze.cols) / 2,
    oy: VIEW.y + (VIEW.h - t * maze.rows) / 2,
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawScene(ctx, st) {
  const { maze } = st;
  const { t, ox, oy } = mazeOrigin(maze);
  ctx.fillStyle = PAL.bg;
  ctx.fillRect(0, 0, 1280, 720);

  // Panel behind the maze.
  ctx.fillStyle = '#0d1120';
  roundRect(ctx, VIEW.x - 8, VIEW.y - 8, VIEW.w + 16, VIEW.h + 16, 10);
  ctx.fill();
  ctx.strokeStyle = '#232c47';
  ctx.stroke();

  // Floors: bright near the lantern, dim where explored, dark beyond.
  for (const cell of maze.cells) {
    const cx = ox + cell.x * t, cy = oy + cell.y * t;
    const d = Math.hypot(cell.x + 0.5 - st.player.x, cell.y + 0.5 - st.player.y);
    if (d < st.lightRadius) ctx.fillStyle = PAL.floor;
    else if (st.explored.has(cell.y * maze.cols + cell.x)) ctx.fillStyle = PAL.floorSeen;
    else continue;
    ctx.fillRect(cx, cy, t + 0.5, t + 0.5);
    // subtle checker so corridors read at a glance
    if ((cell.x + cell.y) % 2 === 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.025)';
      ctx.fillRect(cx, cy, t + 0.5, t + 0.5);
    }
  }

  // Embers (score pickups) — only where the lantern has revealed them.
  for (const e of st.embers) {
    if (e.taken) continue;
    if (!st.explored.has(e.y * maze.cols + e.x)) continue;
    const cx = ox + (e.x + 0.5) * t, cy = oy + (e.y + 0.5) * t;
    const pulse = 1 + Math.sin(st.time * 4 + e.x * 1.7 + e.y) * 0.25;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, t * 0.42 * pulse);
    g.addColorStop(0, 'rgba(255,207,110,0.95)');
    g.addColorStop(0.4, 'rgba(255,160,60,0.45)');
    g.addColorStop(1, 'rgba(255,140,40,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, t * 0.42 * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3d6';
    ctx.beginPath(); ctx.arc(cx, cy, Math.max(2, t * 0.09), 0, Math.PI * 2); ctx.fill();
  }

  // Key — revealed once its cell is explored.
  if (st.key && !st.key.taken && st.explored.has(st.key.y * maze.cols + st.key.x)) {
    const cx = ox + (st.key.x + 0.5) * t, cy = oy + (st.key.y + 0.5) * t;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.sin(st.time * 2.4) * 0.25);
    ctx.strokeStyle = PAL.key;
    ctx.lineWidth = Math.max(2.5, t * 0.09);
    ctx.beginPath(); ctx.arc(-t * 0.14, 0, t * 0.15, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(t * 0.3, 0);
    ctx.moveTo(t * 0.2, 0); ctx.lineTo(t * 0.2, t * 0.14);
    ctx.moveTo(t * 0.3, 0); ctx.lineTo(t * 0.3, t * 0.18);
    ctx.stroke();
    ctx.restore();
  }

  // Exit portal — green ring, chained while locked.
  {
    const cx = ox + (st.exit.x + 0.5) * t, cy = oy + (st.exit.y + 0.5) * t;
    const locked = st.keysNeeded > st.keysHeld;
    const col = locked ? '#7d8aa8' : PAL.exit;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, t * 0.62);
    g.addColorStop(0, locked ? 'rgba(125,138,168,0.5)' : 'rgba(87,230,169,0.55)');
    g.addColorStop(1, 'rgba(87,230,169,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, t * 0.62, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = Math.max(3, t * 0.11);
    ctx.beginPath();
    ctx.arc(cx, cy, t * 0.3, st.time * 1.6, st.time * 1.6 + Math.PI * 1.55);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, t * 0.18, -st.time * 2.2, -st.time * 2.2 + Math.PI * 1.4);
    ctx.stroke();
    ctx.fillStyle = col;
    ctx.font = `bold ${Math.max(11, t * 0.34)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(locked ? '🔒' : '▼', cx, cy + t * 0.13);
  }

  // Walls as thick rounded segments.
  ctx.lineCap = 'round';
  for (const cell of maze.cells) {
    const cx = ox + cell.x * t, cy = oy + cell.y * t;
    const d = Math.hypot(cell.x + 0.5 - st.player.x, cell.y + 0.5 - st.player.y);
    const known = d < st.lightRadius + 0.6 || st.explored.has(cell.y * maze.cols + cell.x);
    if (!known) continue;
    ctx.strokeStyle = d < st.lightRadius ? PAL.wallTop : PAL.wall;
    ctx.lineWidth = Math.max(3, t * 0.16);
    const seg = (x1, y1, x2, y2) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
    if (cell.walls.n) seg(cx, cy, cx + t, cy);
    if (cell.walls.w) seg(cx, cy, cx, cy + t);
    if (cell.y === maze.rows - 1 && cell.walls.s) seg(cx, cy + t, cx + t, cy + t);
    if (cell.x === maze.cols - 1 && cell.walls.e) seg(cx + t, cy, cx + t, cy + t);
  }

  // Wraiths — violet hunters with trailing wisps, seen only in lantern light.
  for (const w of st.wraiths) {
    if (Math.hypot(w.x - st.player.x, w.y - st.player.y) > st.lightRadius + 0.5) continue;
    const cx = ox + w.x * t, cy = oy + w.y * t;
    const bob = Math.sin(st.time * 3 + w.phase) * t * 0.05;
    const g = ctx.createRadialGradient(cx, cy + bob, 0, cx, cy + bob, t * 0.55);
    g.addColorStop(0, 'rgba(179,136,255,0.85)');
    g.addColorStop(1, 'rgba(120,70,220,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy + bob, t * 0.55, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2a1a4a';
    ctx.beginPath(); ctx.arc(cx, cy + bob, t * 0.24, Math.PI, 0); ctx.lineTo(cx + t * 0.24, cy + bob + t * 0.26);
    for (let i = 0; i < 4; i++) {
      const wx = cx + t * 0.24 - (i + 0.5) * t * 0.12;
      ctx.lineTo(wx, cy + bob + t * (0.16 + 0.1 * Math.sin(st.time * 6 + i + w.phase)));
    }
    ctx.lineTo(cx - t * 0.24, cy + bob + t * 0.26);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e6d9ff';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(cx + s * t * 0.09, cy + bob - t * 0.04, Math.max(1.6, t * 0.045), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Player with lantern.
  {
    const cx = ox + st.player.x * t, cy = oy + st.player.y * t;
    const flicker = 1 + Math.sin(st.time * 11) * 0.03 + Math.sin(st.time * 23) * 0.02;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, t * st.lightRadius * flicker);
    g.addColorStop(0, 'rgba(255,190,90,0.34)');
    g.addColorStop(0.55, 'rgba(255,160,60,0.13)');
    g.addColorStop(1, 'rgba(255,150,50,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, t * st.lightRadius * flicker, 0, Math.PI * 2); ctx.fill();
    // cloak
    ctx.fillStyle = '#c8542e';
    ctx.beginPath();
    ctx.moveTo(cx, cy - t * 0.3);
    ctx.quadraticCurveTo(cx + t * 0.26, cy + t * 0.05, cx + t * 0.2, cy + t * 0.3);
    ctx.lineTo(cx - t * 0.2, cy + t * 0.3);
    ctx.quadraticCurveTo(cx - t * 0.26, cy + t * 0.05, cx, cy - t * 0.3);
    ctx.fill();
    // hood + face
    ctx.fillStyle = '#8f3a1f';
    ctx.beginPath(); ctx.arc(cx, cy - t * 0.14, t * 0.17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd9b0';
    ctx.beginPath(); ctx.arc(cx, cy - t * 0.11, t * 0.11, 0, Math.PI * 2); ctx.fill();
    // lantern in hand
    const lx = cx + st.player.face * t * 0.3, ly = cy + t * 0.08;
    ctx.strokeStyle = '#5a4632';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx + st.player.face * t * 0.12, cy); ctx.lineTo(lx, ly - t * 0.1); ctx.stroke();
    ctx.fillStyle = '#ffcf6e';
    roundRect(ctx, lx - t * 0.09, ly - t * 0.1, t * 0.18, t * 0.24, 3);
    ctx.fill();
    ctx.strokeStyle = '#7a5a2e';
    ctx.stroke();
  }

  drawSidebar(ctx, st);
  if (st.banner) drawBanner(ctx, st.banner);
}

function fmtTime(sec) {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function drawSidebar(ctx, st) {
  const x = SIDE.x;
  ctx.fillStyle = '#0d1120';
  roundRect(ctx, x, VIEW.y - 8, SIDE.w, VIEW.h + 16, 10);
  ctx.fill();
  ctx.strokeStyle = '#232c47';
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = PAL.gold;
  ctx.font = 'bold 34px Georgia, serif';
  ctx.fillText('Lumen Hollow', x + 24, 72);
  ctx.fillStyle = PAL.dim;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Descend five lantern-lit depths.', x + 24, 98);

  // HUD rows.
  const rows = [
    ['Depth', `${st.depth} / ${st.maxDepth}`],
    ['Time', fmtTime(st.elapsed)],
    ['Score', String(st.score)],
    ['Steps', String(st.steps)],
    ['Embers', `${st.embersGot} / ${st.embers.length}`],
    ['Key', st.keysNeeded === 0 ? '—' : (st.keysHeld >= st.keysNeeded ? 'held ✓' : 'find it!')],
  ];
  let y = 140;
  ctx.font = '17px system-ui, sans-serif';
  for (const [label, value] of rows) {
    ctx.fillStyle = PAL.dim;
    ctx.fillText(label, x + 24, y);
    ctx.fillStyle = PAL.text;
    ctx.textAlign = 'right';
    ctx.fillText(value, x + SIDE.w - 24, y);
    ctx.textAlign = 'left';
    y += 30;
  }
  // Hearts.
  ctx.fillStyle = PAL.dim;
  ctx.fillText('Hearts', x + 24, y);
  ctx.font = '20px system-ui, sans-serif';
  for (let i = 0; i < st.maxHearts; i++) {
    ctx.fillStyle = i < st.hearts ? PAL.heart : '#333d59';
    ctx.fillText('♥', x + SIDE.w - 24 - (st.maxHearts - i) * 26, y + 2);
  }
  y += 26;

  // Minimap — fills in as you explore.
  const mapY = y + 14, mapH = 252, mapW = SIDE.w - 48;
  ctx.fillStyle = PAL.dim;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('MAP — fills as you explore', x + 24, mapY - 8);
  ctx.fillStyle = '#090d18';
  roundRect(ctx, x + 24, mapY, mapW, mapH, 8);
  ctx.fill();
  ctx.strokeStyle = '#232c47';
  ctx.stroke();
  const { maze } = st;
  const mt = Math.min(mapW / maze.cols, mapH / maze.rows);
  const mox = x + 24 + (mapW - mt * maze.cols) / 2;
  const moy = mapY + (mapH - mt * maze.rows) / 2;
  for (const cell of maze.cells) {
    if (!st.explored.has(cell.y * maze.cols + cell.x)) continue;
    const cx = mox + cell.x * mt, cy = moy + cell.y * mt;
    ctx.fillStyle = '#263354';
    ctx.fillRect(cx, cy, mt + 0.5, mt + 0.5);
    ctx.strokeStyle = '#7d90bd';
    ctx.lineWidth = Math.max(1, mt * 0.14);
    const seg = (x1, y1, x2, y2) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
    if (cell.walls.n) seg(cx, cy, cx + mt, cy);
    if (cell.walls.w) seg(cx, cy, cx, cy + mt);
    if (cell.y === maze.rows - 1 && cell.walls.s) seg(cx, cy + mt, cx + mt, cy + mt);
    if (cell.x === maze.cols - 1 && cell.walls.e) seg(cx + mt, cy, cx + mt, cy + mt);
  }
  // Exit marker once its cell is explored (or always faintly hinted).
  const ex = mox + (st.exit.x + 0.5) * mt, ey = moy + (st.exit.y + 0.5) * mt;
  ctx.fillStyle = PAL.exit;
  ctx.beginPath(); ctx.arc(ex, ey, Math.max(3, mt * 0.3), 0, Math.PI * 2); ctx.fill();
  if (st.key && !st.key.taken && st.explored.has(st.key.y * maze.cols + st.key.x)) {
    ctx.fillStyle = PAL.key;
    ctx.beginPath();
    ctx.arc(mox + (st.key.x + 0.5) * mt, moy + (st.key.y + 0.5) * mt, Math.max(2.5, mt * 0.24), 0, Math.PI * 2);
    ctx.fill();
  }
  // Player dot.
  ctx.fillStyle = PAL.gold;
  ctx.beginPath();
  ctx.arc(mox + st.player.x * mt, moy + st.player.y * mt, Math.max(3.5, mt * 0.34), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff3d6';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Controls help.
  const hy = mapY + mapH + 34;
  ctx.fillStyle = PAL.dim;
  ctx.font = '15px system-ui, sans-serif';
  const lines = [
    'Move: WASD / arrow keys, or click a cell',
    'Goal: reach the green ▼ exit portal',
    'Grab embers for score; dodge the wraiths',
    'M mute · R restart depth · P pause',
  ];
  lines.forEach((line, i) => ctx.fillText(line, x + 24, hy + i * 24));
}

function drawBanner(ctx, banner) {
  ctx.fillStyle = 'rgba(5,7,13,0.72)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.fillStyle = PAL.gold;
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText(banner.title, 640, 300);
  ctx.fillStyle = PAL.text;
  ctx.font = '22px system-ui, sans-serif';
  banner.lines.forEach((line, i) => ctx.fillText(line, 640, 356 + i * 34));
  if (banner.prompt) {
    ctx.fillStyle = PAL.ember;
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(banner.prompt, 640, 356 + banner.lines.length * 34 + 44);
  }
  ctx.textAlign = 'left';
}
