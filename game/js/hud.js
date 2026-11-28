// hud.js — HUD, minimap, objective checklist and full screens for Turkey Trot 4.
// All screens are drawn on the canvas so screenshots capture them exactly.
import { WORLD_W, WORLD_H, STAGE_DEFS } from './stages.js';
import { POWERUP_DEFS } from './loot.js';

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x + 1, y + 1, (w - 2) * Math.max(0, Math.min(1, frac)), h - 2);
  if (label) {
    ctx.fillStyle = '#FFF';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 4, y + h - 4);
  }
}

export function drawHUD(ctx, run) {
  const st = run.stage;
  // Top bar.
  ctx.fillStyle = 'rgba(20,14,8,0.72)';
  ctx.fillRect(0, 0, WORLD_W, 46);
  ctx.fillStyle = '#F2D8A7';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(`SCORE ${run.score}`, 12, 28);
  ctx.font = '16px Georgia, serif';
  ctx.fillText(`Stage ${run.stageIndex + 1}/6 — ${st.def.name}`, 220, 27);
  // Lives as hearts.
  ctx.font = '18px sans-serif';
  let hearts = '';
  for (let i = 0; i < run.lives; i++) hearts += '♥';
  ctx.fillStyle = '#FF6B6B';
  ctx.fillText(hearts, 470, 28);
  // Corn progress.
  ctx.fillStyle = '#FFD23F';
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillText(`🌽 ${run.cornGot}/${st.def.cornNeeded}`, 560, 28);
  ctx.fillStyle = '#FFF';
  ctx.font = '13px sans-serif';
  ctx.fillText(`Flock ${run.flock}  •  Combo x${run.comboMult}${run.scoreMult > 1 ? '  •  SCORE x2' : ''}`, 650, 27);
  // Meters row.
  bar(ctx, 12, 52, 150, 12, run.stamina / 100, '#7FD4FF', 'STAMINA');
  bar(ctx, 172, 52, 150, 12, run.noise, run.noise > 0.6 ? '#FF5040' : '#FFB84D', 'NOISE');
  bar(ctx, 332, 52, 150, 12, run.alarm, run.alarm > 0.6 ? '#FF5040' : '#FFD23F', 'ALARM');
  if (run.cloakT > 0) {
    ctx.fillStyle = '#C0392B';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(`CLOAK ${run.cloakT.toFixed(0)}s`, 492, 62);
  }
  if (run.shield) {
    ctx.fillStyle = '#E08A2E';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('🛡 SHIELD', 580, 62);
  }
  // Objective checklist (left).
  ctx.fillStyle = 'rgba(20,14,8,0.6)';
  ctx.fillRect(10, 84, 190, 96);
  ctx.fillStyle = '#FFF';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('OBJECTIVES', 20, 102);
  ctx.font = '12px sans-serif';
  const cornDone = run.cornGot >= st.def.cornNeeded;
  ctx.fillStyle = cornDone ? '#7CFF6B' : '#FFF';
  ctx.fillText(`${cornDone ? '✓' : '○'} Corn ${Math.min(run.cornGot, st.def.cornNeeded)}/${st.def.cornNeeded}`, 20, 122);
  const cagesDone = st.cages.filter((c) => c.freed).length;
  ctx.fillStyle = cagesDone === st.cages.length ? '#7CFF6B' : '#FFF';
  ctx.fillText(`${cagesDone === st.cages.length ? '✓' : '○'} Rescue flock ${cagesDone}/${st.cages.length}`, 20, 142);
  ctx.fillStyle = st.exitOpen ? '#7CFF6B' : '#FFF';
  ctx.fillText(`${st.exitOpen ? '✓' : '○'} Reach the green EXIT`, 20, 162);
  // Minimap (top-right).
  const mw = 150, mh = 94, mx = WORLD_W - mw - 10, my = 74;
  ctx.fillStyle = 'rgba(20,14,8,0.65)';
  ctx.fillRect(mx - 4, my - 4, mw + 8, mh + 8);
  ctx.fillStyle = '#3A2E1E';
  ctx.fillRect(mx, my, mw, mh);
  const sx = mw / WORLD_W, sy = mh / WORLD_H;
  for (const w of st.walls) {
    ctx.fillStyle = '#6E4A28';
    ctx.fillRect(mx + w.x * sx, my + w.y * sy, Math.max(2, w.w * sx), Math.max(2, w.h * sy));
  }
  for (const c of st.corn) {
    if (c.taken) continue;
    ctx.fillStyle = '#FFD23F';
    ctx.fillRect(mx + c.x * sx - 1, my + c.y * sy - 1, 3, 3);
  }
  ctx.fillStyle = '#7CFF6B';
  ctx.fillRect(mx + st.gate.x * sx, my + st.gate.y * sy, 6, 8);
  for (const h of run.hunters) {
    ctx.fillStyle = h.state === 'chase' ? '#FF3020' : '#FF9A7A';
    ctx.beginPath(); ctx.arc(mx + h.x * sx, my + h.y * sy, 3.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#FFF';
  ctx.beginPath(); ctx.arc(mx + run.turkey.x * sx, my + run.turkey.y * sy, 4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#FFF';
  ctx.strokeRect(mx - 4, my - 4, mw + 8, mh + 8);
  // Achievements toasts (bottom-left, recent first).
  const ach = [...run.achievements];
  ctx.font = 'bold 12px sans-serif';
  ach.slice(-3).forEach((a, i) => {
    ctx.fillStyle = 'rgba(20,14,8,0.65)';
    ctx.fillRect(10, WORLD_H - 30 - i * 22, 170, 18);
    ctx.fillStyle = '#B78CFF';
    ctx.fillText(`★ ${a}`, 16, WORLD_H - 17 - i * 22);
  });
  // Controls hint (bottom-right, fades after 12s of play).
  if (run.totalTime < 14) {
    ctx.fillStyle = 'rgba(20,14,8,0.6)';
    ctx.fillRect(WORLD_W - 340, WORLD_H - 26, 330, 18);
    ctx.fillStyle = '#FFF';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('WASD move · Space dash · Shift sneak · Q gobble · E hide · Click dash · P pause', WORLD_W - 16, WORLD_H - 13);
  }
}

function panel(ctx, title, lines, accent = '#E08A2E') {
  ctx.fillStyle = 'rgba(15,10,5,0.82)';
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  ctx.fillStyle = accent;
  ctx.fillRect(WORLD_W / 2 - 260, 118, 520, 5);
  ctx.fillStyle = '#F2D8A7';
  ctx.font = 'bold 42px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, WORLD_W / 2, 180);
  ctx.font = '16px Georgia, serif';
  ctx.fillStyle = '#FFF';
  let y = 224;
  for (const line of lines) {
    ctx.fillText(line, WORLD_W / 2, y);
    y += 28;
  }
  return y;
}

export function drawTitle(ctx, run) {
  // Autumn farm backdrop behind the panel.
  ctx.fillStyle = '#C25A1E';
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  ctx.fillStyle = '#B4762F';
  ctx.fillRect(0, 420, WORLD_W, 180);
  ctx.fillStyle = '#7A8B5A';
  for (let i = 0; i < 12; i++) {
    const x = 40 + i * 80;
    ctx.beginPath(); ctx.arc(x, 430, 26, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#FFD23F';
  ctx.beginPath(); ctx.arc(820, 90, 46, 0, Math.PI * 2); ctx.fill();
  ctx.font = 'bold 54px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFF3C4';
  ctx.fillText('TURKEY TROT 4', WORLD_W / 2, 130);
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillStyle = '#FFE9A8';
  ctx.fillText('Six Stages to Freedom', WORLD_W / 2, 168);
  ctx.font = '16px Georgia, serif';
  ctx.fillStyle = '#FFF';
  const lines = [
    'Gobbles the turkey is on the Thanksgiving menu tonight.',
    'Outrun Farmer Hank, Biscuit, Chef Marge, Grandma Rose',
    'and Hunter Jake through 6 stages — farmyard, barn, kitchen,',
    'dining room, snowy woods and the river crossing — and escape!',
    '',
    'WASD / arrows move · Space dash · Shift sneak · Q gobble (scares Biscuit)',
    'E hide · Click to dash toward the mouse · P pause · M mute · R restart',
    '',
    'Collect corn to open the gate. Rescue caged turkeys for +1 life.',
    'Golden corn, shields, cloaks and acorn bombs are worth the risk.',
  ];
  let y = 210;
  for (const line of lines) { ctx.fillText(line, WORLD_W / 2, y); y += 24; }
  ctx.fillStyle = run.tick % 60 < 40 ? '#7CFF6B' : '#FFF';
  ctx.font = 'bold 22px Georgia, serif';
  ctx.fillText('Press ENTER or CLICK to play', WORLD_W / 2, 520);
  ctx.fillStyle = '#FFF';
  ctx.font = '13px sans-serif';
  ctx.fillText('6 stages · 5 named hunters · 6 power-ups · rescue the flock · deterministic seeds', WORLD_W / 2, 556);
}

export function drawIntro(ctx, run) {
  const def = run.stage.def;
  ctx.fillStyle = 'rgba(15,10,5,0.85)';
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  ctx.fillStyle = '#F2D8A7';
  ctx.font = 'bold 36px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Stage ${run.stageIndex + 1}: ${def.name}`, WORLD_W / 2, 220);
  ctx.font = '18px Georgia, serif';
  ctx.fillStyle = '#FFF';
  ctx.fillText(def.intro, WORLD_W / 2, 262);
  ctx.font = '15px sans-serif';
  ctx.fillText(def.sub, WORLD_W / 2, 296);
  ctx.fillStyle = '#FFD23F';
  ctx.fillText(`Hunters here: ${def.hunters.map((h) => h[0].toUpperCase() + h.slice(1)).join(' · ')}`, WORLD_W / 2, 330);
}

export function drawPaused(ctx, run) {
  panel(ctx, 'PAUSED', ['Press P to resume', 'M mute · R restart'], '#7FD4FF');
}

export function drawStageClear(ctx, run) {
  const y = panel(ctx, `STAGE ${run.stageIndex + 1} CLEAR!`, [
    `Score: ${run.score}`,
    `Corn ${run.cornGot} · Flock rescued: ${run.flock}`,
    `Next stage loading…`,
  ], '#7CFF6B');
  ctx.fillStyle = '#FFF';
  ctx.font = '14px sans-serif';
  ctx.fillText(`Achievements: ${[...run.achievements].join(', ') || 'none yet'}`, WORLD_W / 2, y + 10);
}

export function drawCaught(ctx, run) {
  const y = panel(ctx, 'CAUGHT!', [
    `The farmers got Gobbles on stage ${run.stageIndex + 1} (${STAGE_DEFS[run.stageIndex].name}).`,
    `Score: ${run.score} · Distance run: ${Math.round(run.distance)}px · Best combo x${Math.max(run.bestCombo, run.combo)}`,
    `Flock rescued: ${run.flock} · Achievements: ${[...run.achievements].join(', ') || 'none'}`,
    '',
    'Press R or ENTER to try again',
  ], '#FF5040');
  void y;
}

export function drawEscaped(ctx, run) {
  const y = panel(ctx, 'ESCAPED!', [
    'Gobbles crossed all six stages and vanished into the woods!',
    `Final score: ${run.score} · Distance run: ${Math.round(run.distance)}px`,
    `Flock rescued: ${run.flock} · Best combo x${Math.max(run.bestCombo, run.combo)}`,
    `Achievements: ${[...run.achievements].join(', ') || 'none'}`,
    '',
    'Press R or ENTER to play again',
  ], '#7CFF6B');
  void y;
}

export { POWERUP_DEFS };
