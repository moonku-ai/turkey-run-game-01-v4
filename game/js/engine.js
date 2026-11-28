// engine.js — the pure simulation of Turkey Trot 4 (no DOM, no audio).
// main.js wires keyboard/mouse into `input`; tests and the autopilot call
// stepRun directly. Deterministic: same seed + same inputs = same run.
import { mulberry32, hashSeed, clamp, dist, resolveCircleRect, pointInRect } from './seed.js';
import { buildStage, WORLD_W, WORLD_H, STAGE_DEFS } from './stages.js';
import { createHunter, updateHunter, hunterCaughtTurkey, findPath, HUNTER_TYPES } from './foes.js';
import { collectLoot, updateCages, updateTraps, damageTurkey } from './loot.js';

export const DT = 1 / 60;
const TURKEY_SPEED = 195;
const TURKEY_RADIUS = 13;

export function createRun(seed = 1) {
  const rng = mulberry32(typeof seed === 'number' ? seed : hashSeed(String(seed)));
  const run = {
    seed, rng, tick: 0, state: 'title', stateT: 0,
    stageIndex: 0, stage: null, stageTime: 0, totalTime: 0,
    turkey: {
      x: 60, y: 520, vx: 0, vy: 0, dir: 0, face: 1,
      alive: true, hidden: false, moving: false, squash: 0,
    },
    hunters: [], projectiles: [], knifeDrops: [], particles: [], popups: [],
    events: [], // consumed by main.js for SFX/particles; tests may read them
    score: 0, combo: 0, comboMult: 1, comboTimer: 0, scoreMult: 1, scoreMultT: 0,
    lives: 3, cornGot: 0, flock: 0, noise: 0, stamina: 100,
    alarm: 0, stageDetections: 0, stageNearMiss: 0,
    cloakT: 0, shield: false, magnetT: 0, dashBoostT: 0,
    gobbleT: 0, gobbleCd: 0, invulnT: 0, trappedT: 0, hideCd: 0, hiddenT: 0,
    trauma: 0, hitStopT: 0, distance: 0, dashT: 0, dashDir: { x: 1, y: 0 },
    knifeTimer: 2.5, ovenTick: 0, achievements: new Set(), stageClearT: 0,
    bestCombo: 0, dashCount: 0,
  };
  loadStage(run, 0);
  return run;
}

export function loadStage(run, index) {
  run.stageIndex = index;
  run.stage = buildStage(index, run.rng);
  run.stageTime = 0;
  run.stageDetections = 0;
  run.stageNearMiss = 0;
  run.cornGot = 0;
  run.combo = 0; run.comboMult = 1; run.comboTimer = 0;
  run.projectiles = [];
  run.knifeDrops = [];
  run.knifeTimer = 2.5;
  run.trappedT = 0;
  run.gobbleT = 0;
  const tk = run.turkey;
  tk.x = 60; tk.y = 520; tk.vx = 0; tk.vy = 0; tk.alive = true; tk.hidden = false;
  run.hunters = run.stage.hunters.map((h) => createHunter(h.type, h.x, h.y, run.rng));
}

export function startRun(run) {
  run.state = 'intro';
  run.stateT = 0;
  run.score = 0; run.lives = 3; run.flock = 0; run.distance = 0;
  run.achievements = new Set();
  loadStage(run, 0);
}

// Input shape: { mx, my, dash, sneak, gobble, hide, click:{x,y}|null }
// All booleans are edge-triggered except mx/my/sneak which are held.
export function stepRun(run, input, dt = DT) {
  run.tick++;
  if (run.state === 'title' || run.state === 'caught' || run.state === 'escaped') return;
  if (run.state === 'intro') {
    run.stateT += dt;
    if (run.stateT > 2.2) { run.state = 'play'; run.stateT = 0; }
    return;
  }
  if (run.state === 'stageclear') {
    run.stateT += dt;
    updateParticles(run, dt);
    updatePopups(run, dt);
    if (run.stateT > 2.0) {
      if (run.stageIndex + 1 >= STAGE_DEFS.length) { run.state = 'escaped'; }
      else { loadStage(run, run.stageIndex + 1); run.state = 'intro'; run.stateT = 0; }
    }
    return;
  }
  if (run.state !== 'play') return;

  const tk = run.turkey;
  run.stageTime += dt;
  run.totalTime += dt;
  run.stateT += dt;

  // --- timers ---
  if (run.hitStopT > 0) { run.hitStopT -= dt; return; } // frozen pose (visual only)
  run.trauma = Math.max(0, run.trauma - dt * 1.4);
  if (run.comboTimer > 0) { run.comboTimer -= dt; if (run.comboTimer <= 0) { run.combo = 0; run.comboMult = 1; } }
  if (run.scoreMultT > 0) { run.scoreMultT -= dt; if (run.scoreMultT <= 0) run.scoreMult = 1; }
  if (run.cloakT > 0) run.cloakT -= dt;
  if (run.magnetT > 0) run.magnetT -= dt;
  if (run.dashBoostT > 0) run.dashBoostT -= dt;
  if (run.gobbleT > 0) run.gobbleT -= dt;
  if (run.gobbleCd > 0) run.gobbleCd -= dt;
  if (run.invulnT > 0) run.invulnT -= dt;
  if (run.trappedT > 0) run.trappedT -= dt;
  if (run.hideCd > 0) run.hideCd -= dt;
  run.hiddenT = tk.hidden ? run.hiddenT + dt : 0;
  run.noise = Math.max(0, run.noise - dt * 0.35);
  run.stamina = Math.min(100, run.stamina + dt * 16);

  // --- turkey movement ---
  let mx = input.mx || 0, my = input.my || 0;
  const mag = Math.hypot(mx, my);
  if (mag > 1) { mx /= mag; my /= mag; }
  const sneaking = !!input.sneak;
  let speed = sneaking ? 92 : TURKEY_SPEED;
  if (run.dashBoostT > 0) speed += 45;
  if (run.trappedT > 0) speed = 0;
  // Gravy slows, river pushes.
  let inGravy = false;
  for (const g of run.stage.gravy) if (pointInRect(tk.x, tk.y, g)) inGravy = true;
  if (inGravy) speed *= 0.55;
  const river = run.stage.river;
  let inRiver = false;
  if (river && tk.y > river.y && tk.y < river.y + river.h) {
    const onBridge = river.bridges.some((b) => tk.x > b.x && tk.x < b.x + b.w);
    if (!onBridge) { inRiver = true; speed *= 0.6; }
  }
  // Dash: Space (toward movement) or click (toward the point).
  if (input.dash && run.stamina >= 25 && run.dashT <= 0 && run.trappedT <= 0) {
    run.stamina -= 25;
    run.dashT = 0.22;
    run.dashCount++;
    if (input.click) {
      const d = Math.max(1, dist(tk.x, tk.y, input.click.x, input.click.y));
      run.dashDir = { x: (input.click.x - tk.x) / d, y: (input.click.y - tk.y) / d };
    } else if (mag > 0.1) run.dashDir = { x: mx, y: my };
    else run.dashDir = { x: Math.cos(tk.dir), y: Math.sin(tk.dir) };
    run.noise = Math.min(1, run.noise + 0.3);
    run.events.push({ kind: 'dash', x: tk.x, y: tk.y });
    spawnFeathers(run, tk.x, tk.y, 6);
  }
  if (run.dashT > 0) {
    run.dashT -= dt;
    tk.vx = run.dashDir.x * 345;
    tk.vy = run.dashDir.y * 345;
  } else {
    tk.vx = mx * speed;
    tk.vy = my * speed;
  }
  tk.x = clamp(tk.x + tk.vx * dt, 16, WORLD_W - 16);
  tk.y = clamp(tk.y + tk.vy * dt, 16, WORLD_H - 16);
  tk.moving = mag > 0.1 || run.dashT > 0;
  if (tk.moving) {
    run.distance += Math.hypot(tk.vx, tk.vy) * dt;
    run.noise = Math.min(1, run.noise + (sneaking ? 0.01 : 0.06) * dt * (run.dashT > 0 ? 6 : 1));
    if (mag > 0.1) tk.dir = Math.atan2(my, mx);
    tk.face = tk.vx >= 0 ? 1 : -1;
  }
  tk.squash = Math.max(0, tk.squash - dt * 6);
  // Walls.
  for (const w of run.stage.walls) resolveCircleRect(tk, TURKEY_RADIUS, w);
  if (inRiver) tk.x = clamp(tk.x + 42 * dt, 16, WORLD_W - 16); // current pushes downstream

  // --- hide / disguise ---
  let nearHide = null;
  for (const h of run.stage.hides) {
    if (dist(tk.x, tk.y, h.x, h.y) < h.r + 6) { nearHide = h; break; }
  }
  if (input.hide && nearHide && !tk.hidden) {
    tk.hidden = true;
    run.events.push({ kind: 'hide', x: tk.x, y: tk.y });
  } else if (input.hide && tk.hidden) {
    tk.hidden = false;
    run.hideCd = 1.2; // grace period: the hay disguise must not re-hide instantly
  } else if (tk.hidden && tk.moving) {
    tk.hidden = false; // moving breaks cover
  }
  // Hay-bale disguise: standing still inside a hay hide also hides you.
  if (!tk.hidden && nearHide && nearHide.kind === 'hay' && !tk.moving && run.noise < 0.2 && run.hideCd <= 0) {
    tk.hidden = true;
  }

  // --- gobble (Q): scares Biscuit, lures the rest to investigate ---
  if (input.gobble && run.gobbleCd <= 0) {
    run.gobbleT = 0.6;
    run.gobbleCd = 1.2;
    run.noise = Math.min(1, run.noise + 0.35);
    run.events.push({ kind: 'gobble', x: tk.x, y: tk.y });
    for (const h of run.hunters) {
      if (h.type !== 'biscuit' && h.state !== 'chase') {
        h.lastKnown = { x: tk.x, y: tk.y };
        if (h.state === 'patrol') { h.state = 'suspicious'; h.stateT = 0; }
      }
    }
  }

  // --- loot, cages, traps ---
  collectLoot(run);
  updateCages(run, dt);
  updateTraps(run);

  // --- ovens burn ---
  for (const o of run.stage.ovens) {
    if (pointInRect(tk.x, tk.y, o, -4)) {
      run.ovenTick -= dt;
      if (run.ovenTick <= 0) {
        run.ovenTick = 1.0;
        damageTurkey(run, o.x + o.w / 2, o.y + o.h / 2);
      }
    }
  }

  // --- knife rain (telegraph shadow, then falling knives) ---
  if (run.stage.knifeRain > 0) {
    run.knifeTimer -= dt;
    if (run.knifeTimer <= 0) {
      run.knifeTimer = 2.2 + run.rng() * 1.6;
      const n = 1 + Math.floor(run.rng() * 2);
      for (let i = 0; i < n; i++) {
        run.knifeDrops.push({
          x: 60 + run.rng() * (WORLD_W - 120),
          y: 80 + run.rng() * (WORLD_H - 160),
          t: 0, warn: 1.1, landed: false, hitDone: false,
        });
      }
    }
  }
  for (const k of run.knifeDrops) {
    k.t += dt;
    if (!k.landed && k.t > k.warn) {
      k.landed = true;
      run.events.push({ kind: 'knifeland', x: k.x, y: k.y });
      if (dist(tk.x, tk.y, k.x, k.y) < 22 && run.invulnT <= 0) {
        damageTurkey(run, k.x, k.y);
      } else if (dist(tk.x, tk.y, k.x, k.y) < 55) {
        run.stageNearMiss++;
        run.score += 25 * run.scoreMult;
        run.popups.push({ x: tk.x, y: tk.y - 22, text: 'Near miss +25', t: 0, life: 0.9, color: '#7CFF6B' });
      }
    }
  }
  run.knifeDrops = run.knifeDrops.filter((k) => k.t < 2.2);

  // --- projectiles ---
  for (const p of run.projectiles) {
    p.t += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.arc) p.y += 60 * dt; // cleavers drop as they fly
    let dead = p.t > p.life || p.x < 0 || p.x > WORLD_W || p.y < 0 || p.y > WORLD_H;
    if (!dead) {
      for (const w of run.stage.walls) {
        if (pointInRect(p.x, p.y, w)) { dead = true; break; }
      }
    }
    if (!dead && tk.alive && dist(p.x, p.y, tk.x, tk.y) < 20) {
      dead = true;
      damageTurkey(run, p.x - p.vx * 0.1, p.y - p.vy * 0.1);
    }
    if (!dead && !p.nearMissed && dist(p.x, p.y, tk.x, tk.y) < 48 && dist(p.x, p.y, tk.x, tk.y) >= 20) {
      p.nearMissed = true;
      run.stageNearMiss++;
      run.score += 25 * run.scoreMult;
      run.popups.push({ x: tk.x, y: tk.y - 22, text: 'Near miss +25', t: 0, life: 0.9, color: '#7CFF6B' });
    }
    p.dead = dead;
  }
  run.projectiles = run.projectiles.filter((p) => !p.dead);

  // --- hunters ---
  for (const h of run.hunters) {
    updateHunter(run, h, dt);
    if (h.state === 'chase') run.stageDetections = Math.max(run.stageDetections, 1);
    // A hidden turkey cannot be caught by touch: a searching hunter walks
    // past the barrel without knowing it is there. (Thrown knives can
    // still hit — they were aimed before the turkey vanished.)
    if (tk.alive && !tk.hidden && run.invulnT <= 0 && hunterCaughtTurkey(h, tk)) {
      damageTurkey(run, h.x, h.y);
    }
  }
  run.alarm = Math.max(0, ...run.hunters.map((h) => h.awareness)) * 0.7 + run.noise * 0.3;

  // --- gate / stage clear ---
  const gate = run.stage.gate;
  if (run.stage.exitOpen && tk.alive && pointInRect(tk.x, tk.y, gate, 6)) {
    const timeBonus = Math.max(0, Math.round((120 - run.stageTime) * 5));
    run.score += (300 + timeBonus) * run.scoreMult;
    // Catch your breath: +1 life (max 4) and full stamina for the next stage.
    run.lives = Math.min(run.lives + 1, 4);
    run.stamina = 100;
    if (run.stageDetections === 0) {
      run.achievements.add('Ghost');
      run.score += 200;
      run.popups.push({ x: tk.x, y: tk.y - 30, text: 'GHOST! Never seen +200', t: 0, life: 1.6, color: '#B78CFF' });
    }
    if (run.cornGot >= 14) { run.achievements.add('Corn King'); run.score += 150; }
    if (run.stageNearMiss >= 3) run.achievements.add('Daredevil');
    run.bestCombo = Math.max(run.bestCombo, run.combo);
    run.state = 'stageclear';
    run.stateT = 0;
    run.events.push({ kind: 'stageclear', stage: run.stageIndex, score: run.score });
  }

  updateParticles(run, dt);
  updatePopups(run, dt);
  updateWeather(run, dt);
}

function updateParticles(run, dt) {
  for (const p of run.particles) {
    p.t += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += (p.grav || 0) * dt;
  }
  run.particles = run.particles.filter((p) => p.t < p.life);
}

function updatePopups(run, dt) {
  for (const p of run.popups) { p.t += dt; p.y -= 22 * dt; }
  run.popups = run.popups.filter((p) => p.t < p.life);
}

function updateWeather(run, dt) {
  if (!run.weather) run.weather = [];
  const kind = run.stage.def.weather;
  const rate = kind === 'snow' || kind === 'rain' ? 0.5 : kind === 'steam' ? 0.12 : 0.25;
  if (run.rng() < rate) {
    run.weather.push({
      kind,
      x: run.rng() * WORLD_W, y: -8,
      vx: kind === 'leaves' ? (run.rng() - 0.5) * 30 : (run.rng() - 0.5) * 12,
      vy: kind === 'rain' ? 320 : kind === 'snow' ? 46 : 34,
      s: 2 + run.rng() * 3, t: 0,
    });
  }
  for (const w of run.weather) { w.x += w.vx * dt; w.y += w.vy * dt; }
  run.weather = run.weather.filter((w) => w.y < WORLD_H + 10);
}

export function spawnFeathers(run, x, y, n) {
  for (let i = 0; i < n; i++) {
    run.particles.push({
      x, y, vx: (run.rng() - 0.5) * 90, vy: -20 - run.rng() * 50,
      grav: 60, t: 0, life: 0.7 + run.rng() * 0.4, color: '#F2D8A7', size: 2 + run.rng() * 2,
    });
  }
}

// ---- autopilot: plays the game headlessly for tests & ?auto=1 ----
// When chased it flees to open ground (or a hide spot) instead of chasing
// corn; otherwise it BFS-paths to the nearest corn, then the gate.
// Knife-dodge sidestep + projectile sidestep. Written fresh for v4.
export function autopilotInput(run) {
  const tk = run.turkey;
  const input = { mx: 0, my: 0, dash: false, sneak: false, gobble: false, hide: false, click: null };
  if (run.state !== 'play' || !tk.alive) return input;
  // Chasing hunters and how close the nearest one is. Searching hunters
  // count too when close: they walk to the turkey's last-known spot and
  // can bump into it.
  const chasers = run.hunters.filter((h) =>
    h.state === 'chase' || h.state === 'aim' ||
    (h.state === 'search' && dist(tk.x, tk.y, h.x, h.y) < 170));
  const nearestChaser = chasers.length
    ? Math.min(...chasers.map((h) => dist(tk.x, tk.y, h.x, h.y)))
    : Infinity;
  const nearestHunter = Math.min(...run.hunters.map((h) => dist(tk.x, tk.y, h.x, h.y)));
  // Hide: a hunter is closing in and a hide spot is nearer than the hunter.
  let hideSpot = null;
  for (const hs of run.stage.hides) {
    const d = dist(tk.x, tk.y, hs.x, hs.y);
    if (d < 80 && (!hideSpot || d < hideSpot.d)) hideSpot = { ...hs, d };
  }
  if (tk.hidden) {
    // Stay hidden until no chaser is near — or 5s at most. Hiding forever
    // is safe but loses the run; after 5s the turkey slips out and takes
    // its chances.
    if (nearestChaser > 200 || run.hiddenT > 5) {
      input.hide = true; // toggles out (E)
      let tgt = { x: run.stage.gate.x + 20, y: run.stage.gate.y + 35 };
      if (!run.stage.exitOpen) {
        let best = Infinity;
        for (const c of run.stage.corn) {
          if (c.taken) continue;
          const d = dist(tk.x, tk.y, c.x, c.y);
          if (d < best) { best = d; tgt = { x: c.x, y: c.y }; }
        }
      }
      const l = Math.max(1, Math.hypot(tgt.x - tk.x, tgt.y - tk.y));
      input.mx = (tgt.x - tk.x) / l;
      input.my = (tgt.y - tk.y) / l;
    }
    return input;
  }
  if (hideSpot && nearestHunter < 110) {
    const d = hideSpot.d;
    if (d < 26) { input.hide = true; return input; }
    const l = Math.max(1, d);
    input.mx = (hideSpot.x - tk.x) / l;
    input.my = (hideSpot.y - tk.y) / l;
    if (nearestHunter < 90 && run.stamina >= 25) input.dash = true;
    return input;
  }
  // Target: flee point when chased, else the nearest useful objective:
  // an untaken power-up or an unfreed cage when close and safe (both are
  // strong: cloak/bomb/shield save runs, a rescue is +250 and +1 life),
  // else nearest corn, else gate.
  const fleeRange = run.stage.exitOpen ? 120 : 210;
  let target = null;
  if (chasers.length && nearestChaser < fleeRange) {
    // Flee to the candidate point that maximises distance from every hunter
    // while staying off the walls (a corner is a trap, not an escape).
    let best = null, bestScore = -Infinity;
    for (let a = 0; a < 8; a++) {
      const ang = (a * Math.PI) / 4;
      const cx = clamp(tk.x + Math.cos(ang) * 260, 60, 900);
      const cy = clamp(tk.y + Math.sin(ang) * 260, 60, 540);
      let minD = Infinity;
      for (const h of run.hunters) minD = Math.min(minD, dist(cx, cy, h.x, h.y));
      const edge = Math.min(cx - 16, 944 - cx, cy - 16, 584 - cy);
      const score = minD + edge * 0.5;
      if (score > bestScore) { bestScore = score; best = { x: cx, y: cy }; }
    }
    target = best;
  } else if (!run.stage.exitOpen) {
    // Power-up first when close and safe.
    let bestP = Infinity;
    for (const p of run.stage.powerups) {
      if (p.taken) continue;
      const d = dist(tk.x, tk.y, p.x, p.y);
      if (d < 220 && d < bestP && nearestHunter > 140) { bestP = d; target = { x: p.x, y: p.y }; }
    }
    if (!target) {
      // Then a cage rescue when close and safe.
      for (const c of run.stage.cages) {
        if (c.freed) continue;
        const d = dist(tk.x, tk.y, c.x, c.y);
        if (d < 170 && nearestHunter > 140) { target = { x: c.x, y: c.y }; break; }
      }
    }
    if (!target) {
      let best = Infinity;
      for (const c of run.stage.corn) {
        if (c.taken) continue;
        const d = dist(tk.x, tk.y, c.x, c.y);
        if (d < best) { best = d; target = { x: c.x, y: c.y }; }
      }
    }
  }
  if (!target) target = { x: run.stage.gate.x + 20, y: run.stage.gate.y + 35 };
  // River crossing (stage 6): if the turkey and its OBJECTIVE are on
  // opposite sides of the river, route via the nearest log bridge first —
  // wading the current while five hunters chase is suicide. Never override
  // a flee target: when chased, the turkey runs wherever is safest.
  const river = run.stage.river;
  const fleeing = chasers.length > 0 && nearestChaser < fleeRange;
  if (river && !fleeing) {
    const above = (y) => y < river.y;
    if (above(tk.y) !== above(target.y)) {
      let bestB = null, bestD = Infinity;
      for (const b of river.bridges) {
        const bx = b.x + b.w / 2, by = river.y + river.h / 2;
        const d = dist(tk.x, tk.y, bx, by);
        if (d < bestD) { bestD = d; bestB = { x: bx, y: by }; }
      }
      if (bestB) {
        // Stage at the bridge approach while a hunter guards the crossing;
        // cross only once the bridge is clear.
        const guardNear = run.hunters.some((h) => dist(h.x, h.y, bestB.x, bestB.y) < 170);
        if (guardNear && Math.abs(tk.y - (river.y + river.h / 2)) > 12) {
          // Stage on the turkey's own side of the river until the bridge clears.
          const stageY = tk.y < river.y ? river.y - 80 : river.y + river.h + 80;
          target = { x: bestB.x, y: stageY };
        } else if (Math.abs(tk.y - (river.y + river.h / 2)) > 12) {
          target = bestB;
        }
      }
    }
  }
  // Trap + oven avoidance: steer away from armed traps and hot ovens —
  // EXCEPT an oven/trap the turkey is deliberately walking to: the target
  // corn sits just outside the oven's burn rect, and dodging it deadlocks
  // the run 60px from the last corn (seed 8, stage 3: 8 min stalled).
  // A burn only triggers inside the oven rect, so approaching is safe.
  let dodgeX = 0, dodgeY = 0;
  for (const t of run.stage.traps) {
    if (target && Math.hypot(target.x - t.x, target.y - t.y) < 70) continue;
    if (t.armed && dist(tk.x, tk.y, t.x, t.y) < 55) {
      const d = Math.max(1, dist(tk.x, tk.y, t.x, t.y));
      dodgeX += ((tk.x - t.x) / d) * 1.6;
      dodgeY += ((tk.y - t.y) / d) * 1.6;
    }
  }
  for (const o of run.stage.ovens) {
    const ocx = o.x + o.w / 2, ocy = o.y + o.h / 2;
    if (target && Math.hypot(target.x - ocx, target.y - ocy) < 80) continue;
    if (dist(tk.x, tk.y, ocx, ocy) < 90) {
      const d = Math.max(1, dist(tk.x, tk.y, ocx, ocy));
      dodgeX += ((tk.x - ocx) / d) * 1.2;
      dodgeY += ((tk.y - ocy) / d) * 1.2;
    }
  }
  // Patrol avoidance: ANY hunter within 110px is an obstacle, whatever its
  // state — most deaths were the turkey walking straight into a patrolling
  // hunter on its way to corn. Steer around them, harder the closer they are.
  for (const h of run.hunters) {
    const d = dist(tk.x, tk.y, h.x, h.y);
    if (d < 110) {
      const w = ((110 - d) / 110) * 2.0;
      dodgeX += ((tk.x - h.x) / Math.max(1, d)) * w;
      dodgeY += ((tk.y - h.y) / Math.max(1, d)) * w;
    }
  }
  // Knife-dodge: sidestep away from any falling knife's landing point.
  for (const k of run.knifeDrops) {
    if (!k.landed && dist(tk.x, tk.y, k.x, k.y) < 70) {
      const d = Math.max(1, dist(tk.x, tk.y, k.x, k.y));
      dodgeX += ((tk.x - k.x) / d) * 2;
      dodgeY += ((tk.y - k.y) / d) * 2;
    }
  }
  for (const p of run.projectiles) {
    if (dist(tk.x, tk.y, p.x, p.y) < 150) {
      const pl = Math.max(1, Math.hypot(p.vx, p.vy));
      dodgeX += (-p.vy / pl) * 2.2;
      dodgeY += (p.vx / pl) * 2.2;
    }
  }
  // Path via BFS (walls only) toward the target, then blend in dodge.
  const path = findPath(tk.x, tk.y, target.x, target.y, run.stage.walls);
  const wp = path.length > 1 ? path[1] : path[0] || target;
  let mx = wp.x - tk.x, my = wp.y - tk.y;
  const ml = Math.max(1, Math.hypot(mx, my));
  mx /= ml; my /= ml;
  mx += dodgeX;
  my += dodgeY;
  const l = Math.hypot(mx, my);
  if (l > 0.01) { input.mx = mx / Math.max(1, l); input.my = my / Math.max(1, l); }
  // Dash when a hunter is close and stamina allows. Otherwise SNEAK by
  // default: quiet feet keep the alarm down; full speed is for fleeing only.
  const dashRange = run.stage.exitOpen ? 200 : 160;
  if (nearestChaser < dashRange && run.stamina >= 30) input.dash = true;
  else if (!fleeing) input.sneak = true;
  // Gobble to scare Biscuit when he closes in.
  const biscuit = run.hunters.find((h) => h.type === 'biscuit');
  if (biscuit && dist(tk.x, tk.y, biscuit.x, biscuit.y) < 120 && run.gobbleCd <= 0) input.gobble = true;
  return input;
}

export { HUNTER_TYPES };
