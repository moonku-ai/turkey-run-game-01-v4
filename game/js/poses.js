// poses.js — posed frames for screenshots (?shot=) in Turkey Trot 4.
// Each pose drives the real simulation, then freezes it, so every screenshot
// is a genuine render of the game's own code.
import { createRun, startRun, stepRun, autopilotInput, DT } from './engine.js';

const IDLE = { mx: 0, my: 0, dash: false, sneak: false, gobble: false, hide: false, click: null };

function drive(run, ticks) {
  for (let i = 0; i < ticks; i++) {
    stepRun(run, autopilotInput(run), DT);
    if (run.state === 'caught' || run.state === 'escaped') break;
  }
}

// Walk the turkey through the current stage's gate (real game logic:
// corn goal met, gate opens, turkey steps in, stage clears).
function passGate(run) {
  run.state = 'play';
  run.hitStopT = 0; // a leftover hit-freeze would swallow the gate step
  run.stage.exitOpen = true;
  run.cornGot = run.stage.def.cornNeeded;
  run.turkey.x = run.stage.gate.x + 10;
  run.turkey.y = run.stage.gate.y + 30;
  stepRun(run, IDLE, DT); // -> stageclear
  // Fast-forward the 2s stage-clear card.
  run.stateT = 1.99;
  stepRun(run, IDLE, DT); // -> next stage intro
}

export function applyShot(run, shot, seed) {
  if (shot === 'start') {
    run.state = 'title';
    return;
  }
  if (shot === 'end') {
    // Play a full autopilot run first; if it escapes on its own, keep that.
    startRun(run);
    drive(run, 60 * 60 * 6);
    // Otherwise walk the remaining stages through their gates for real.
    let guard = 0;
    while (run.state !== 'escaped' && guard++ < 14) {
      if (run.state === 'caught') { run.state = 'play'; run.turkey.alive = true; run.lives = 3; run.hitStopT = 0; run.invulnT = 0; }
      passGate(run);
      if (run.state === 'intro') { run.state = 'play'; }
    }
    if (run.state === 'stageclear') run.state = 'escaped';
    return;
  }
  if (shot === 'dining') {
    // Mid-action frame in the Dining Room (stage 4): knife rain + Rose.
    startRun(run);
    drive(run, 1); // intro tick
    passGate(run); // stage 1 -> stage 2
    if (run.state === 'intro') run.state = 'play';
    passGate(run); // stage 2 -> stage 3
    if (run.state === 'intro') run.state = 'play';
    passGate(run); // stage 3 -> stage 4
    if (run.state === 'intro') run.state = 'play';
    // Play ~20 seconds of autopilot for a busy dining-room frame.
    drive(run, 60 * 20);
    if (run.state !== 'play') run.state = 'play';
    run.turkey.x = 480; run.turkey.y = 330;
    const chaser = run.hunters.find((h) => h.type === 'rose') || run.hunters[0];
    if (chaser) {
      chaser.x = 420; chaser.y = 300;
      chaser.state = 'chase'; chaser.awareness = 1; chaser.dir = 0.4;
      chaser.lastKnown = { x: run.turkey.x, y: run.turkey.y };
    }
    run.score = Math.max(run.score, 2100);
    run.combo = 3; run.comboMult = 3; run.comboTimer = 3;
    run.noise = 0.55;
    run.popups.push({ x: 480, y: 300, text: 'Near miss +25', t: 0, life: 0.9, color: '#7CFF6B' });
    return;
  }
  // 'play' (default): mid-action chase in the kitchen (stage 3).
  startRun(run);
  drive(run, 1); // intro tick
  passGate(run); // stage 1 -> stage 2
  if (run.state === 'intro') run.state = 'play';
  passGate(run); // stage 2 -> stage 3
  if (run.state === 'intro') run.state = 'play';
  // Play ~25 seconds of autopilot for a busy kitchen frame.
  drive(run, 60 * 25);
  if (run.state !== 'play') run.state = 'play';
  // Pose the turkey mid-chase near the ovens with a hunter closing in.
  run.turkey.x = 480; run.turkey.y = 330;
  const chaser = run.hunters.find((h) => h.type === 'hank') || run.hunters[0];
  if (chaser) {
    chaser.x = 420; chaser.y = 300;
    chaser.state = 'chase'; chaser.awareness = 1; chaser.dir = 0.4;
    chaser.lastKnown = { x: run.turkey.x, y: run.turkey.y };
  }
  run.score = Math.max(run.score, 1250);
  run.combo = 3; run.comboMult = 3; run.comboTimer = 3;
  run.noise = 0.55;
  run.popups.push({ x: 480, y: 300, text: 'Near miss +25', t: 0, life: 0.9, color: '#7CFF6B' });
  void seed;
}
