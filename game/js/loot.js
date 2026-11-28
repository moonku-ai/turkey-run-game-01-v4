// loot.js — pickups, cages, traps and power-up effects for Turkey Trot 4.
import { dist, clamp } from './seed.js';

export const POWERUP_DEFS = {
  feather:    { name: 'Feather Dash',  color: '#7FD4FF', desc: 'Dash free + speed burst' },
  golden:     { name: 'Golden Corn',   color: '#FFD23F', desc: '+500 points, magnetises corn' },
  shield:     { name: 'Pumpkin Shield', color: '#E08A2E', desc: 'Absorbs one hit' },
  cornucopia: { name: 'Cornucopia',    color: '#C96BC9', desc: 'Stage score x2' },
  cloak:      { name: 'Cranberry Cloak', color: '#C0392B', desc: 'Invisible for 6 seconds' },
  bomb:       { name: 'Acorn Bomb',    color: '#8A6B3A', desc: 'Stuns every hunter 3s' },
};

// Apply a power-up to the run. Returns a popup text for the HUD.
export function applyPowerup(run, kind) {
  switch (kind) {
    case 'feather':
      run.stamina = 100; run.dashBoostT = 3;
      return 'FEATHER DASH! Speed burst';
    case 'golden':
      run.score += 500 * run.comboMult;
      run.magnetT = 6;
      return 'GOLDEN CORN +500';
    case 'shield':
      run.shield = true;
      return 'PUMPKIN SHIELD! One hit absorbed';
    case 'cornucopia':
      run.scoreMult = 2; run.scoreMultT = 9999;
      return 'CORNUCOPIA! Stage score x2';
    case 'cloak':
      run.cloakT = 6;
      return 'CRANBERRY CLOAK! Invisible 6s';
    case 'bomb':
      for (const h of run.hunters) { h.stunT = 3; h.state = 'stunned'; }
      run.events.push({ kind: 'bomb' });
      return 'ACORN BOMB! Hunters stunned';
    default:
      return '';
  }
}

// Collect corn / power-ups near the turkey. Mutates run; pushes popups.
export function collectLoot(run) {
  const tk = run.turkey;
  for (const c of run.stage.corn) {
    if (c.taken) continue;
    const pull = run.magnetT > 0 ? 90 : 0;
    const d = dist(tk.x, tk.y, c.x, c.y);
    if (pull && d < pull) {
      c.x += ((tk.x - c.x) / d) * 140 * 0.016;
      c.y += ((tk.y - c.y) / d) * 140 * 0.016;
    }
    if (d < 24) {
      c.taken = true;
      run.cornGot++;
      run.combo = Math.min(run.combo + 1, 8);
      run.comboTimer = 4;
      run.comboMult = run.combo;
      const pts = (c.golden ? 100 : 10) * run.comboMult * run.scoreMult;
      run.score += pts;
      run.events.push({ kind: 'pickup', x: c.x, y: c.y, pts, combo: run.combo });
      run.popups.push({ x: c.x, y: c.y - 14, text: `+${pts}`, t: 0, life: 0.9, color: c.golden ? '#FFD23F' : '#FFF3C4' });
      if (c.golden) run.events.push({ kind: 'golden', x: c.x, y: c.y });
      if (run.cornGot >= run.stage.def.cornNeeded && !run.stage.exitOpen) {
        run.stage.exitOpen = true;
        run.events.push({ kind: 'gate', x: run.stage.gate.x, y: run.stage.gate.y });
        run.popups.push({ x: tk.x, y: tk.y - 30, text: 'GATE OPEN — RUN!', t: 0, life: 1.4, color: '#7CFF6B' });
      }
    }
  }
  for (const p of run.stage.powerups) {
    if (p.taken) continue;
    if (dist(tk.x, tk.y, p.x, p.y) < 26) {
      p.taken = true;
      const text = applyPowerup(run, p.kind);
      run.popups.push({ x: p.x, y: p.y - 16, text, t: 0, life: 1.4, color: POWERUP_DEFS[p.kind].color });
      run.events.push({ kind: 'powerup', x: p.x, y: p.y, kindName: p.kind });
    }
  }
}

// Rescue caged turkeys: stand close for 0.8s to free one. +250 & +1 life (max 4).
export function updateCages(run, dt) {
  const tk = run.turkey;
  for (const cage of run.stage.cages) {
    if (cage.freed) continue;
    if (dist(tk.x, tk.y, cage.x, cage.y) < 46) {
      cage.progress += dt;
      if (cage.progress >= 0.8) {
        cage.freed = true;
        run.flock++;
        run.score += 250 * run.scoreMult;
        run.lives = Math.min(run.lives + 1, 4);
        run.events.push({ kind: 'rescue', x: cage.x, y: cage.y });
        run.popups.push({ x: cage.x, y: cage.y - 24, text: 'FLOCK +1! +250 & +1 LIFE', t: 0, life: 1.6, color: '#7CFF6B' });
        if (run.flock >= 12) run.achievements.add('Flock Saver');
      }
    } else {
      cage.progress = Math.max(0, cage.progress - dt * 2);
    }
  }
}

// Bear traps: snap shut on the turkey (1 damage + rooted 1.5s), then disarm.
export function updateTraps(run) {
  const tk = run.turkey;
  if (run.invulnT > 0 || run.trappedT > 0) return;
  for (const trap of run.stage.traps) {
    if (!trap.armed) continue;
    if (dist(tk.x, tk.y, trap.x, trap.y) < 20) {
      trap.armed = false; trap.triggered = true;
      run.trappedT = 1.5;
      run.events.push({ kind: 'trap', x: trap.x, y: trap.y });
      damageTurkey(run, trap.x, trap.y);
    }
  }
}

// Damage the turkey (shield absorbs once; invulnerability window after a hit).
// A hidden turkey is inside cover (barrel, hay, pumpkin) and cannot be hurt.
export function damageTurkey(run, fromX, fromY) {
  const tk = run.turkey;
  if (tk.hidden) return false;
  if (run.invulnT > 0 || !tk.alive) return false;
  if (run.shield) {
    run.shield = false;
    run.invulnT = 1.2;
    run.popups.push({ x: tk.x, y: tk.y - 26, text: 'SHIELD SAVED YOU!', t: 0, life: 1.2, color: '#E08A2E' });
    run.events.push({ kind: 'shieldblock', x: tk.x, y: tk.y });
    return false;
  }
  run.lives--;
  run.combo = 0; run.comboMult = 1; run.comboTimer = 0;
  run.invulnT = 2.0;
  run.trauma = Math.min(1, run.trauma + 0.7);
  run.hitStopT = 0.12;
  run.events.push({ kind: 'hit', x: tk.x, y: tk.y });
  // The hit scatters the hunters: they lose the turkey entirely and resume
  // patrol, so one mistake is not an instant death spiral.
  for (const h of run.hunters) {
    if (h.state === 'chase' || h.state === 'aim' || h.state === 'search') {
      h.awareness = 0.2;
      h.state = 'patrol';
      h.stateT = 0;
      h.lastKnown = null;
      h.path = [];
      h.pathI = 0;
    }
  }
  // Knockback away from the source.
  const d = Math.max(1, dist(tk.x, tk.y, fromX, fromY));
  tk.x = clamp(tk.x + ((tk.x - fromX) / d) * 34, 16, 960 - 16);
  tk.y = clamp(tk.y + ((tk.y - fromY) / d) * 34, 16, 600 - 16);
  if (run.lives <= 0) {
    tk.alive = false;
    run.state = 'caught';
    run.events.push({ kind: 'caught', x: tk.x, y: tk.y });
  }
  return true;
}
