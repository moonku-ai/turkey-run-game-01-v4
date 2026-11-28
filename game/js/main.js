// main.js — boot, game loop and debug hooks for Turkey Trot 4.
import { createRun, startRun, stepRun, autopilotInput, DT, loadStage } from './engine.js';
import { createInput } from './keys.js';
import { sfx, startMusic, stopMusic } from './sound.js';
import { SAMPLES } from './samples.js';
sfx.registerSamples(SAMPLES);
import { drawWorld } from './render.js';
import { drawHUD, drawTitle, drawIntro, drawPaused, drawStageClear, drawCaught, drawEscaped } from './hud.js';
import { applyShot } from './poses.js';
import { WORLD_W, WORLD_H } from './stages.js';

const params = new URLSearchParams(location.search);
const seedParam = params.get('seed');
const seed = seedParam === null ? 1 : (Number(seedParam) || 1);
const shot = params.get('shot');
const auto = params.get('auto') === '1';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = WORLD_W;
canvas.height = WORLD_H;

const input = createInput();
input.attach(canvas);

const run = createRun(seed);
if (shot) applyShot(run, shot, seed);

let paused = false;
let muted = false;
let acc = 0;
let last = performance.now();

function drainEvents() {
  for (const ev of run.events) {
    switch (ev.kind) {
      case 'gobble': sfx.gobble(); break;
      case 'pickup': sfx.pickup(ev.combo || 1); break;
      case 'golden': sfx.golden(); break;
      case 'dash': sfx.dash(); break;
      case 'hit': sfx.hit(); break;
      case 'caught': sfx.caught(); stopMusic(); break;
      case 'alarm': sfx.alarm(); break;
      case 'rescue': sfx.rescue(); break;
      case 'shieldblock': sfx.shield(); break;
      case 'stageclear': sfx.stageClear(); break;
      case 'powerup':
        if (ev.kindName === 'cloak') sfx.cloak();
        else if (ev.kindName === 'bomb') sfx.bomb();
        else if (ev.kindName === 'shield') sfx.shield();
        else sfx.pickup(4);
        break;
      case 'bomb': sfx.bomb(); break;
      case 'trap': sfx.hit(); break;
      default: break;
    }
  }
  run.events.length = 0;
}

function readInput() {
  const mv = input.moveVector();
  const click = input.takeClick();
  return {
    mx: mv.x, my: mv.y,
    dash: input.takePressed(' ') || input.takePressed('space') || click !== null,
    sneak: input.down('shift'),
    gobble: input.takePressed('q'),
    hide: input.takePressed('e'),
    click,
  };
}

function frame(now) {
  const dtMs = Math.min(100, now - last);
  last = now;
  // Global keys.
  if (input.takePressed('m')) {
    muted = !muted;
    sfx.setMuted(muted);
  }
  if (input.takePressed('p') && (run.state === 'play' || paused)) {
    paused = !paused;
  }
  if (input.takePressed('r') && run.state !== 'title') {
    paused = false;
    startRun(run);
    startMusic();
  }
  if (run.state === 'title') {
    if (input.takePressed('enter') || input.takePressed(' ') || input.takeClick()) {
      sfx.unlock();
      sfx.click();
      startRun(run);
      startMusic();
    }
  } else if (run.state === 'caught' || run.state === 'escaped') {
    if (input.takePressed('enter') || input.takePressed('r')) {
      startRun(run);
      startMusic();
    }
  }

  if (!paused && !shot) {
    acc += dtMs / 1000;
    let n = 0;
    while (acc >= DT && n < 5) {
      const inp = auto ? autopilotInput(run) : readInput();
      stepRun(run, inp, DT);
      drainEvents();
      acc -= DT;
      n++;
    }
    if (n === 5) acc = 0;
  }

  // Render (camera shake from trauma, visual only).
  ctx.save();
  ctx.clearRect(0, 0, WORLD_W, WORLD_H);
  const shake = run.trauma * run.trauma * 10;
  if (shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  }
  if (run.state === 'title') {
    drawTitle(ctx, run);
  } else {
    drawWorld(ctx, run);
    if (run.state === 'play' || run.state === 'stageclear') drawHUD(ctx, run);
    if (run.state === 'intro') drawIntro(ctx, run);
    else if (paused) drawPaused(ctx, run);
    else if (run.state === 'stageclear') drawStageClear(ctx, run);
    else if (run.state === 'caught') drawCaught(ctx, run);
    else if (run.state === 'escaped') drawEscaped(ctx, run);
  }
  ctx.restore();
  requestAnimationFrame(frame);
}

// Debug / test hooks (guizang-style staged verification).
window.G = {
  step(n = 1) {
    for (let i = 0; i < n; i++) {
      stepRun(run, auto ? autopilotInput(run) : readInput(), DT);
      drainEvents();
    }
    return window.G.state();
  },
  state() {
    return {
      state: run.state, stage: run.stageIndex + 1, score: run.score,
      lives: run.lives, corn: run.cornGot, cornNeeded: run.stage.def.cornNeeded,
      turkey: { x: Math.round(run.turkey.x), y: Math.round(run.turkey.y), alive: run.turkey.alive },
      hunters: run.hunters.map((h) => ({ type: h.type, state: h.state, x: Math.round(h.x), y: Math.round(h.y) })),
      alarm: +run.alarm.toFixed(2), noise: +run.noise.toFixed(2), stamina: Math.round(run.stamina),
      flock: run.flock, achievements: [...run.achievements], tick: run.tick,
    };
  },
  run,
};

requestAnimationFrame(frame);
