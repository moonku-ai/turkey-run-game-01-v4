// foes.js — hunter AI for Turkey Trot 4 (game-ai: perceive → decide → path → steer).
// One FSM per hunter: patrol → suspicious → chase → search, plus stunned / flee /
// aim states. Perception is cheap-to-expensive: distance, view cone, then one
// line-of-sight ray against walls. Paths come from a cached BFS on a 24px grid.
import { clamp, dist, angleDiff, segmentHitsRect, pointInRect } from './seed.js';
import { WORLD_W, WORLD_H } from './stages.js';

export const HUNTER_TYPES = {
  hank:    { name: 'Farmer Hank',   speed: 158, patrol: 72,  vision: 235, cone: 1.05, color: '#5B3A1E', throwCd: 2.6, kind: 'knife' },
  biscuit: { name: 'Biscuit',       speed: 208, patrol: 110, vision: 175, cone: 1.35, color: '#8A5A2B', throwCd: 0,   kind: 'bite' },
  marge:   { name: 'Chef Marge',    speed: 152, patrol: 60,  vision: 215, cone: 0.95, color: '#E8E4DA', throwCd: 3.0, kind: 'cleaver' },
  rose:    { name: 'Grandma Rose',  speed: 136, patrol: 55,  vision: 300, cone: 1.15, color: '#7A4A8A', throwCd: 3.4, kind: 'pin' },
  jake:    { name: 'Hunter Jake',   speed: 142, patrol: 66,  vision: 330, cone: 0.85, color: '#2E4A2E', throwCd: 3.6, kind: 'rifle' },
};

const CELL = 24;
const GRID_W = Math.ceil(WORLD_W / CELL);
const GRID_H = Math.ceil(WORLD_H / CELL);

export function createHunter(type, x, y, rng) {
  const t = HUNTER_TYPES[type];
  const wps = [];
  for (let i = 0; i < 4; i++) {
    wps.push({ x: 90 + rng() * (WORLD_W - 180), y: 70 + rng() * (WORLD_H - 140) });
  }
  return {
    type, name: t.name, x, y, dir: rng() * Math.PI * 2,
    state: 'patrol', stateT: 0, awareness: 0, lastKnown: null, lostT: 0,
    path: [], pathI: 0, pathT: 0, waypoints: wps, wpI: 0,
    throwT: 1 + rng() * 1.5, aimT: 0, aimAngle: 0, stunT: 0, stuckT: 0,
    lastX: x, lastY: y, speed: t.speed, color: t.color,
  };
}

function cellBlocked(gx, gy, walls) {
  if (gx < 0 || gy < 0 || gx >= GRID_W || gy >= GRID_H) return true;
  const cx = gx * CELL + CELL / 2, cy = gy * CELL + CELL / 2;
  for (const w of walls) {
    if (cx > w.x - 10 && cx < w.x + w.w + 10 && cy > w.y - 10 && cy < w.y + w.h + 10) return true;
  }
  return false;
}

// BFS from (sx,sy) to (tx,ty) in cell coords; returns a list of world points.
export function findPath(sx, sy, tx, ty, walls) {
  const scx = clamp(Math.floor(sx / CELL), 0, GRID_W - 1);
  const scy = clamp(Math.floor(sy / CELL), 0, GRID_H - 1);
  const tcx = clamp(Math.floor(tx / CELL), 0, GRID_W - 1);
  const tcy = clamp(Math.floor(ty / CELL), 0, GRID_H - 1);
  if (scx === tcx && scy === tcy) return [{ x: tx, y: ty }];
  const prev = new Int32Array(GRID_W * GRID_H).fill(-1);
  const queue = [scy * GRID_W + scx];
  prev[scy * GRID_W + scx] = scy * GRID_W + scx;
  let head = 0;
  const target = tcy * GRID_W + tcx;
  let found = false;
  while (head < queue.length) {
    const cur = queue[head++];
    if (cur === target) { found = true; break; }
    const cx = cur % GRID_W, cy = Math.floor(cur / GRID_W);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= GRID_W || ny >= GRID_H) continue;
      const ni = ny * GRID_W + nx;
      if (prev[ni] !== -1 || cellBlocked(nx, ny, walls)) continue;
      prev[ni] = cur;
      queue.push(ni);
    }
  }
  if (!found) return [{ x: tx, y: ty }];
  const cells = [];
  let cur = target;
  while (cur !== scy * GRID_W + scx) {
    cells.push(cur);
    cur = prev[cur];
  }
  cells.reverse();
  return cells.map((c) => ({ x: (c % GRID_W) * CELL + CELL / 2, y: Math.floor(c / GRID_W) * CELL + CELL / 2 }));
}

function canSee(h, tx, ty, walls) {
  const t = HUNTER_TYPES[h.type];
  const d = dist(h.x, h.y, tx, ty);
  if (d > t.vision) return false;
  const ang = Math.atan2(ty - h.y, tx - h.x);
  if (Math.abs(angleDiff(h.dir, ang)) > t.cone) return false;
  for (const w of walls) {
    if (segmentHitsRect(h.x, h.y, tx, ty, w)) return false;
  }
  return true;
}

function steerToward(h, tx, ty, speed, dt) {
  const d = dist(h.x, h.y, tx, ty);
  if (d < 4) return;
  const vx = ((tx - h.x) / d) * speed;
  const vy = ((ty - h.y) / d) * speed;
  h.x += vx * dt;
  h.y += vy * dt;
  h.dir = Math.atan2(vy, vx);
  h.x = clamp(h.x, 16, WORLD_W - 16);
  h.y = clamp(h.y, 16, WORLD_H - 16);
}

function followPath(h, dt, speed) {
  if (!h.path || h.pathI >= h.path.length) return false;
  const wp = h.path[h.pathI];
  const d = dist(h.x, h.y, wp.x, wp.y);
  if (d < 12) { h.pathI++; return h.pathI < h.path.length; }
  steerToward(h, wp.x, wp.y, speed, dt);
  return true;
}

function setState(h, s) {
  if (h.state !== s) { h.state = s; h.stateT = 0; }
}

export function updateHunter(run, h, dt) {
  const t = HUNTER_TYPES[h.type];
  const tk = run.turkey;
  const walls = run.stage.walls;
  // Hunters wade the river too: same current, same slow water off the
  // bridges — otherwise the bridge is a death trap for the turkey alone.
  let speedMul = 1;
  const river = run.stage.river;
  if (river && h.y > river.y && h.y < river.y + river.h) {
    const onBridge = river.bridges.some((b) => h.x > b.x && h.x < b.x + b.w);
    if (!onBridge) speedMul = 0.6;
  }
  const spd = t.speed * speedMul;
  const patrolSpd = t.patrol * speedMul;
  h.stateT += dt;
  h.throwT -= dt;
  h.pathT -= dt;
  if (h.stunT > 0) {
    h.stunT -= dt;
    if (h.stunT <= 0) setState(h, 'search');
    return;
  }
  // Stuck guard: no progress toward waypoint for 2s → drop the path, wander.
  if (dist(h.x, h.y, h.lastX, h.lastY) > 2) { h.lastX = h.x; h.lastY = h.y; h.stuckT = 0; }
  else { h.stuckT += dt; if (h.stuckT > 2) { h.path = []; h.pathI = 0; h.stuckT = 0; h.wpI = (h.wpI + 1) % h.waypoints.length; } }

  const hidden = tk.hidden || run.cloakT > 0;
  const sees = !hidden && tk.alive && canSee(h, tk.x, tk.y, walls);
  const heard = !hidden && tk.alive && run.noise > 0.55 && dist(h.x, h.y, tk.x, tk.y) < 260 + run.noise * 220;
  if (sees) {
    h.awareness = clamp(h.awareness + dt * (h.type === 'biscuit' ? 1.6 : 1.1), 0, 1);
    h.lastKnown = { x: tk.x, y: tk.y };
    h.lostT = 0;
  } else {
    h.awareness = clamp(h.awareness - dt * 0.25, 0, 1);
    h.lostT += dt;
  }
  if (heard && h.state !== 'chase') {
    h.lastKnown = { x: tk.x, y: tk.y };
    if (h.awareness < 0.6) h.awareness = 0.6;
  }
  // Gobble scares Biscuit off (flee), enrages the rest slightly.
  if (run.gobbleT > 0 && h.type === 'biscuit' && dist(h.x, h.y, tk.x, tk.y) < 240 && h.state !== 'flee') {
    setState(h, 'flee');
  }
  // Fairness cap: at most two hunters sprint at the turkey at once. The
  // rest hold at high suspicion and walk to the last-known spot instead of
  // joining the chase — otherwise a 5-hunter finale is a pile-on, not a game.
  const chaserCount = run.hunters.filter((o) => o !== h && (o.state === 'chase' || o.state === 'aim')).length;
  const myDist = dist(h.x, h.y, tk.x, tk.y);
  const nearer = run.hunters.filter((o) => o !== h && dist(o.x, o.y, tk.x, tk.y) < myDist).length;
  if (h.awareness >= 1 && (h.state === 'patrol' || h.state === 'suspicious' || h.state === 'search')) {
    if (chaserCount < 2 || nearer < 2) setState(h, 'chase');
    else h.awareness = 0.9;
  }
  if (h.state === 'chase' && (h.lostT > 4 || dist(h.x, h.y, tk.x, tk.y) > 420)) {
    setState(h, 'search');
  }

  switch (h.state) {
    case 'patrol': {
      const wp = h.waypoints[h.wpI];
      if (!followPath(h, dt, patrolSpd)) {
        if (dist(h.x, h.y, wp.x, wp.y) < 16) { h.wpI = (h.wpI + 1) % h.waypoints.length; }
        else { steerToward(h, wp.x, wp.y, patrolSpd, dt); }
      }
      if (h.pathT <= 0 && dist(h.x, h.y, wp.x, wp.y) > 60) {
        h.path = findPath(h.x, h.y, wp.x, wp.y, walls); h.pathI = 0; h.pathT = 0.6;
      }
      break;
    }
    case 'suspicious': {
      if (h.lastKnown) {
        if (h.pathT <= 0) { h.path = findPath(h.x, h.y, h.lastKnown.x, h.lastKnown.y, walls); h.pathI = 0; h.pathT = 0.6; }
        if (!followPath(h, dt, spd * 0.7)) setState(h, 'patrol');
      } else setState(h, 'patrol');
      break;
    }
    case 'chase': {
      if (h.pathT <= 0 && tk.alive) {
        h.path = findPath(h.x, h.y, tk.x, tk.y, walls); h.pathI = 0; h.pathT = 0.5;
      }
      if (!followPath(h, dt, spd)) steerToward(h, tk.x, tk.y, spd, dt);
      // Ranged attacks.
      if (h.type === 'jake') {
        const d = dist(h.x, h.y, tk.x, tk.y);
        if (d < 330 && d > 90 && h.throwT <= 0 && h.stateT > 0.5) {
          h.aimT = 0.8; h.aimAngle = Math.atan2(tk.y - h.y, tk.x - h.x);
          setState(h, 'aim');
        }
      } else if (t.kind === 'knife' || t.kind === 'cleaver' || t.kind === 'pin') {
        const d = dist(h.x, h.y, tk.x, tk.y);
        if (d < 300 && h.throwT <= 0) {
          const ang = Math.atan2(tk.y - h.y, tk.x - h.x);
          run.projectiles.push({
            kind: t.kind, x: h.x, y: h.y, vx: Math.cos(ang) * 260, vy: Math.sin(ang) * 260,
            t: 0, life: 1.6, owner: h.type, arc: t.kind === 'cleaver',
          });
          h.throwT = t.throwCd;
          run.events.push({ kind: 'throw', x: h.x, y: h.y });
        }
      }
      break;
    }
    case 'aim': {
      // Jake holds still, laser line on the turkey's position at aim start.
      h.aimT -= dt;
      h.dir = h.aimAngle;
      if (h.aimT <= 0) {
        run.projectiles.push({
          kind: 'pellet', x: h.x, y: h.y,
          vx: Math.cos(h.aimAngle) * 520, vy: Math.sin(h.aimAngle) * 520,
          t: 0, life: 1.2, owner: 'jake', arc: false,
        });
        h.throwT = t.throwCd;
        run.events.push({ kind: 'shot', x: h.x, y: h.y });
        setState(h, 'chase');
      }
      break;
    }
    case 'search': {
      if (h.lastKnown) {
        if (h.pathT <= 0) { h.path = findPath(h.x, h.y, h.lastKnown.x, h.lastKnown.y, walls); h.pathI = 0; h.pathT = 0.7; }
        if (!followPath(h, dt, spd * 0.75)) { h.lastKnown = null; setState(h, 'patrol'); }
      } else setState(h, 'patrol');
      if (h.stateT > 6) setState(h, 'patrol');
      break;
    }
    case 'flee': {
      const ang = Math.atan2(h.y - tk.y, h.x - tk.x);
      h.x = clamp(h.x + Math.cos(ang) * spd * 1.1 * dt, 16, WORLD_W - 16);
      h.y = clamp(h.y + Math.sin(ang) * spd * 1.1 * dt, 16, WORLD_H - 16);
      h.dir = ang;
      if (h.stateT > 2) setState(h, 'search');
      break;
    }
    default:
      setState(h, 'patrol');
  }
  // Wall collision: hunters slide along walls (circle push-out).
  for (const w of walls) {
    const p = { x: h.x, y: h.y };
    const nx = clamp(p.x, w.x, w.x + w.w);
    const ny = clamp(p.y, w.y, w.y + w.h);
    const dx = p.x - nx, dy = p.y - ny;
    const d2 = dx * dx + dy * dy;
    if (d2 < 14 * 14) {
      if (d2 > 0.01) {
        const d = Math.sqrt(d2);
        h.x = nx + (dx / d) * 14; h.y = ny + (dy / d) * 14;
      } else {
        h.x = w.x - 14;
      }
    }
  }
  h.x = clamp(h.x, 14, WORLD_W - 14);
  h.y = clamp(h.y, 14, WORLD_H - 14);
}

export function hunterCaughtTurkey(h, tk) {
  return dist(h.x, h.y, tk.x, tk.y) < 22;
}

export { pointInRect };
