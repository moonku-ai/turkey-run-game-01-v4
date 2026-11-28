// render.js — canvas drawing for Turkey Trot 4 (world, actors, weather, effects).
import { mulberry32, clamp } from './seed.js';
import { WORLD_W, WORLD_H } from './stages.js';
import { HUNTER_TYPES } from './foes.js';

function speckleRng(stageIndex) { return mulberry32(stageIndex * 7919 + 13); }

export function drawWorld(ctx, run) {
  const st = run.stage;
  const def = st.def;
  // Ground.
  ctx.fillStyle = def.ground;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  const srng = speckleRng(run.stageIndex);
  ctx.fillStyle = def.groundAlt;
  for (let i = 0; i < 130; i++) {
    const x = srng() * WORLD_W, y = srng() * WORLD_H, r = 1 + srng() * 3;
    ctx.globalAlpha = 0.25 + srng() * 0.3;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // River (stage 6).
  if (st.river) {
    ctx.fillStyle = '#3E8E8A';
    ctx.fillRect(0, st.river.y, WORLD_W, st.river.h);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    for (let i = 0; i < 8; i++) {
      const x = ((run.tick * 2 + i * 130) % (WORLD_W + 80)) - 40;
      ctx.fillRect(x, st.river.y + 8 + (i % 3) * 20, 46, 3);
    }
    for (const b of st.river.bridges) {
      ctx.fillStyle = '#8A6B3A';
      ctx.fillRect(b.x, st.river.y - 4, b.w, st.river.h + 8);
      ctx.fillStyle = '#6E5228';
      for (let yy = st.river.y; yy < st.river.y + st.river.h; yy += 12) ctx.fillRect(b.x, yy, b.w, 2);
    }
  }
  // Gravy pools (slow).
  for (const g of st.gravy) {
    ctx.fillStyle = 'rgba(160,110,40,0.75)';
    ctx.beginPath(); ctx.ellipse(g.x + g.w / 2, g.y + g.h / 2, g.w / 2, g.h / 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,220,120,0.35)';
    ctx.beginPath(); ctx.ellipse(g.x + g.w / 2 - 10, g.y + g.h / 2 - 6, g.w / 5, g.h / 5, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Ovens (hot zones).
  for (const o of st.ovens) {
    ctx.fillStyle = '#3A3A3A';
    ctx.fillRect(o.x, o.y, o.w, o.h);
    ctx.fillStyle = '#D94F2B';
    ctx.fillRect(o.x + 8, o.y + 8, o.w - 16, o.h - 16);
    ctx.fillStyle = '#FFB84D';
    ctx.font = 'bold 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('HOT OVEN', o.x + o.w / 2, o.y + o.h / 2 + 5);
  }
  // Walls.
  for (const w of st.walls) {
    ctx.fillStyle = run.stageIndex === 4 ? '#5E6E52' : '#6E4A28';
    ctx.fillRect(w.x, w.y, w.w, w.h);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(w.x, w.y, w.w, 6);
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(w.x + 1, w.y + 1, w.w - 2, w.h - 2);
  }
  // Hide spots.
  for (const h of st.hides) {
    ctx.save();
    ctx.translate(h.x, h.y);
    if (h.kind === 'hay') {
      ctx.fillStyle = '#D9A441';
      ctx.beginPath(); ctx.arc(0, 0, h.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#B07818';
      ctx.beginPath(); ctx.arc(0, 0, h.r - 6, 0, Math.PI * 2); ctx.stroke();
    } else if (h.kind === 'barrel') {
      ctx.fillStyle = '#7A4A22';
      ctx.beginPath(); ctx.arc(0, 0, h.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#5E3616';
      ctx.fillRect(-h.r, -4, h.r * 2, 8);
    } else if (h.kind === 'pot') {
      ctx.fillStyle = '#4A4A52';
      ctx.beginPath(); ctx.arc(0, 0, h.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2E2E34';
      ctx.beginPath(); ctx.arc(0, 0, h.r - 8, 0, Math.PI * 2); ctx.fill();
    } else if (h.kind === 'pie') {
      ctx.fillStyle = '#C98A3A';
      ctx.beginPath(); ctx.arc(0, 0, h.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8A4A2A';
      ctx.beginPath(); ctx.arc(0, 0, h.r - 9, 0, Math.PI * 2); ctx.fill();
    } else if (h.kind === 'bush') {
      ctx.fillStyle = '#3E6E3E';
      ctx.beginPath(); ctx.arc(-8, 4, 14, 0, Math.PI * 2); ctx.arc(10, 2, 16, 0, Math.PI * 2); ctx.arc(0, -8, 14, 0, Math.PI * 2); ctx.fill();
    } else { // log
      ctx.fillStyle = '#6E4A22';
      ctx.fillRect(-h.r, -10, h.r * 2, 20);
      ctx.fillStyle = '#8A5A2B';
      ctx.beginPath(); ctx.arc(-h.r, 0, 10, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HIDE (E)', h.x, h.y + h.r + 12);
  }
  // Cages with rescued turkeys.
  for (const c of st.cages) {
    ctx.fillStyle = '#3A3A3A';
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 3;
    ctx.strokeRect(c.x - 18, c.y - 18, 36, 36);
    for (let i = -12; i <= 12; i += 8) {
      ctx.beginPath(); ctx.moveTo(c.x + i, c.y - 18); ctx.lineTo(c.x + i, c.y + 18); ctx.stroke();
    }
    if (!c.freed) {
      drawMiniTurkey(ctx, c.x, c.y, 0.8);
      if (c.progress > 0) {
        ctx.fillStyle = '#7CFF6B';
        ctx.fillRect(c.x - 18, c.y - 26, 36 * (c.progress / 0.8), 4);
      }
      ctx.fillStyle = '#FFF';
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('RESCUE!', c.x, c.y + 32);
    }
  }
  // Corn.
  for (const c of st.corn) {
    if (c.taken) continue;
    ctx.save();
    ctx.translate(c.x, c.y);
    if (c.golden) {
      ctx.globalAlpha = 0.5 + 0.4 * Math.sin(run.tick * 0.12);
      ctx.fillStyle = '#FFD23F';
      ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = c.golden ? '#FFD23F' : '#F2C14E';
    ctx.beginPath(); ctx.ellipse(0, 0, 6, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7A8B5A';
    ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(-5, -18); ctx.lineTo(4, -15); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // Power-ups.
  for (const p of st.powerups) {
    if (p.taken) continue;
    const bob = Math.sin(run.tick * 0.08) * 3;
    ctx.save();
    ctx.translate(p.x, p.y + bob);
    ctx.globalAlpha = 0.35 + 0.25 * Math.sin(run.tick * 0.1);
    ctx.fillStyle = '#FFF';
    ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.font = '20px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const glyph = { feather: '🪶', shield: '🎃', cornucopia: '🌽', cloak: '🧣', bomb: '💣', golden: '⭐' }[p.kind] || '✦';
    ctx.fillText(glyph, 0, 1);
    ctx.restore();
  }
  // Bear traps.
  for (const t of st.traps) {
    ctx.fillStyle = t.armed ? '#555' : '#888';
    ctx.beginPath(); ctx.arc(t.x, t.y, 12, 0, Math.PI * 2); ctx.fill();
    if (t.armed) {
      ctx.strokeStyle = '#CCC';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(t.x - 10, t.y); ctx.lineTo(t.x + 10, t.y); ctx.stroke();
    }
  }
  // Gate (exit).
  const g = st.gate;
  ctx.fillStyle = st.exitOpen ? '#2E8B3A' : '#5A5A5A';
  ctx.fillRect(g.x, g.y, g.w, g.h);
  ctx.fillStyle = st.exitOpen ? '#7CFF6B' : '#999';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(st.exitOpen ? 'EXIT!' : 'LOCKED', g.x + g.w / 2, g.y + g.h / 2);
  ctx.strokeStyle = st.exitOpen ? '#7CFF6B' : '#777';
  ctx.lineWidth = 3;
  ctx.strokeRect(g.x, g.y, g.w, g.h);
  // Knife rain: telegraph shadows, then knives.
  for (const k of st.knifeDrops || run.knifeDrops) {
    if (!k.landed) {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath(); ctx.ellipse(k.x, k.y, 12, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,60,40,0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(k.x, k.y, 14 + 4 * Math.sin(run.tick * 0.3), 0, Math.PI * 2); ctx.stroke();
    } else {
      ctx.fillStyle = '#DDD';
      ctx.save();
      ctx.translate(k.x, k.y);
      ctx.rotate(0.5);
      ctx.fillRect(-2, -14, 4, 28);
      ctx.restore();
    }
  }
  // Projectiles.
  for (const p of run.projectiles) {
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.kind === 'pellet') {
      ctx.fillStyle = '#FFE27A';
      ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.rotate(Math.atan2(p.vy, p.vx));
      ctx.fillStyle = p.kind === 'cleaver' ? '#C0C0C0' : p.kind === 'pin' ? '#B07818' : '#DDD';
      ctx.fillRect(-10, -3, 20, 6);
    }
    ctx.restore();
  }
  // Hunters: vision cones first, then bodies.
  for (const h of run.hunters) drawHunter(ctx, run, h);
  // Turkey.
  drawTurkey(ctx, run);
  // Particles (feathers).
  for (const p of run.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Weather.
  for (const w of run.weather || []) {
    if (w.kind === 'rain') { ctx.strokeStyle = 'rgba(180,200,220,0.6)'; ctx.beginPath(); ctx.moveTo(w.x, w.y); ctx.lineTo(w.x - 3, w.y + 12); ctx.stroke(); }
    else if (w.kind === 'snow') { ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.arc(w.x, w.y, w.s, 0, Math.PI * 2); ctx.fill(); }
    else if (w.kind === 'leaves') { ctx.fillStyle = 'rgba(214,120,40,0.8)'; ctx.fillRect(w.x, w.y, w.s, w.s * 0.6); }
    else if (w.kind === 'fireflies') { ctx.fillStyle = 'rgba(255,220,90,0.9)'; ctx.beginPath(); ctx.arc(w.x, w.y, 2, 0, Math.PI * 2); ctx.fill(); }
    else if (w.kind === 'steam') { ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.arc(w.x, w.y, w.s * 2, 0, Math.PI * 2); ctx.fill(); }
    else { ctx.fillStyle = 'rgba(255,240,180,0.5)'; ctx.beginPath(); ctx.arc(w.x, w.y, 1.5, 0, Math.PI * 2); ctx.fill(); }
  }
  // Score popups (clamped below the HUD bar so they never cover it).
  ctx.textAlign = 'center';
  for (const p of run.popups) {
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, p.x, Math.max(p.y, 100));
  }
  ctx.globalAlpha = 1;
}

function drawMiniTurkey(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = '#8A5A2B';
  ctx.beginPath(); ctx.ellipse(0, 0, 9, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#F2D8A7';
  ctx.beginPath(); ctx.arc(7, -6, 5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawTurkey(ctx, run) {
  const tk = run.turkey;
  if (!tk.alive) return;
  const blink = run.invulnT > 0 && Math.floor(run.tick / 4) % 2 === 0;
  ctx.save();
  ctx.translate(tk.x, tk.y);
  if (run.cloakT > 0) ctx.globalAlpha = 0.35;
  else if (tk.hidden) ctx.globalAlpha = 0.55;
  else if (blink) ctx.globalAlpha = 0.4;
  // Shadow + chase ring.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(0, 12, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
  if (run.alarm > 0.6) {
    ctx.strokeStyle = `rgba(255,40,40,${0.5 + 0.4 * Math.sin(run.tick * 0.3)})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.stroke();
  }
  // Squash & stretch on dash.
  const sq = tk.squash || 0;
  const stretch = run.dashT > 0 ? 1.25 : 1 + sq * 0.2;
  ctx.scale(1 / Math.sqrt(stretch) * (tk.face || 1), Math.sqrt(stretch));
  // Tail feathers.
  ctx.fillStyle = '#6E3A1A';
  for (let i = -2; i <= 2; i++) {
    ctx.save();
    ctx.rotate(i * 0.35 - Math.PI / 2);
    ctx.beginPath(); ctx.ellipse(0, -16, 5, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // Body.
  ctx.fillStyle = '#8A5A2B';
  ctx.beginPath(); ctx.ellipse(0, 0, 13, 11, 0, 0, Math.PI * 2); ctx.fill();
  // Cream rim (readability on tan ground).
  ctx.strokeStyle = '#F2D8A7';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(0, 0, 13, 11, 0, 0, Math.PI * 2); ctx.stroke();
  // Wing.
  ctx.fillStyle = '#6E421E';
  ctx.beginPath(); ctx.ellipse(-2, 1, 7, 5, -0.4, 0, Math.PI * 2); ctx.fill();
  // Head + beak + wattle.
  ctx.fillStyle = '#F2D8A7';
  ctx.beginPath(); ctx.arc(10, -9, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#E08A2E';
  ctx.beginPath(); ctx.moveTo(15, -10); ctx.lineTo(22, -7); ctx.lineTo(15, -5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#D94F2B';
  ctx.beginPath(); ctx.arc(13, -3, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#222';
  ctx.beginPath(); ctx.arc(11, -10, 1.4, 0, Math.PI * 2); ctx.fill();
  // Shield ring.
  if (run.shield) {
    ctx.strokeStyle = 'rgba(224,138,46,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

function drawHunter(ctx, run, h) {
  const t = HUNTER_TYPES[h.type];
  const chasing = h.state === 'chase' || h.state === 'aim';
  // Vision cone.
  ctx.save();
  ctx.translate(h.x, h.y);
  ctx.rotate(h.dir);
  ctx.fillStyle = chasing ? 'rgba(255,60,40,0.20)' : 'rgba(255,220,90,0.13)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, t.vision, -t.cone, t.cone);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Aim laser for Jake.
  if (h.state === 'aim') {
    ctx.strokeStyle = 'rgba(255,40,40,0.85)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(h.x, h.y);
    ctx.lineTo(h.x + Math.cos(h.aimAngle) * 330, h.y + Math.sin(h.aimAngle) * 330);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Body.
  ctx.save();
  ctx.translate(h.x, h.y);
  if (h.stunT > 0) ctx.globalAlpha = 0.6;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(0, 13, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = h.color;
  ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.stroke();
  // Headgear / features per hunter.
  if (h.type === 'hank') {
    ctx.fillStyle = '#E8C15A';
    ctx.fillRect(-11, -20, 22, 6);
    ctx.fillStyle = '#5B3A1E';
    ctx.fillRect(-7, -28, 14, 9);
  } else if (h.type === 'biscuit') {
    ctx.fillStyle = '#5E3A1A';
    ctx.beginPath(); ctx.ellipse(-10, -12, 4, 8, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(10, -12, 4, 8, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#222';
    ctx.beginPath(); ctx.arc(6, -2, 3, 0, Math.PI * 2); ctx.fill();
  } else if (h.type === 'marge') {
    ctx.fillStyle = '#FFF';
    ctx.beginPath(); ctx.arc(0, -14, 9, Math.PI, 0); ctx.fill();
    ctx.fillRect(-9, -14, 18, 5);
  } else if (h.type === 'rose') {
    ctx.fillStyle = '#C9C9C9';
    ctx.beginPath(); ctx.arc(0, -13, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#E8C15A';
    ctx.beginPath(); ctx.arc(0, -20, 3, 0, Math.PI * 2); ctx.fill();
  } else if (h.type === 'jake') {
    ctx.fillStyle = '#1E3A1E';
    ctx.fillRect(-11, -20, 22, 5);
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(8, 4); ctx.lineTo(8 + Math.cos(h.dir) * 18, 4 + Math.sin(h.dir) * 18); ctx.stroke();
  }
  // Eyes look toward facing.
  ctx.fillStyle = '#FFF';
  ctx.beginPath(); ctx.arc(4, -4, 3, 0, Math.PI * 2); ctx.arc(10, -2, 3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#222';
  ctx.beginPath(); ctx.arc(5, -4, 1.4, 0, Math.PI * 2); ctx.arc(11, -2, 1.4, 0, Math.PI * 2); ctx.fill();
  // State label.
  ctx.restore();
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = chasing ? '#FF6B5A' : h.state === 'stunned' ? '#FFD23F' : '#FFF';
  const label = h.state === 'chase' ? '!' : h.state === 'search' ? '?' : h.state === 'stunned' ? '✦' : '';
  if (label) ctx.fillText(label, h.x, h.y - 24);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '10px sans-serif';
  ctx.fillText(h.name, h.x, h.y + 28);
  // Awareness meter above the head.
  if (h.awareness > 0.05 && h.awareness < 1) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(h.x - 16, h.y - 34, 32, 4);
    ctx.fillStyle = h.awareness > 0.7 ? '#FF5040' : '#FFD23F';
    ctx.fillRect(h.x - 16, h.y - 34, 32 * clamp(h.awareness, 0, 1), 4);
  }
}
