// sim.test.mjs — headless simulation tests for Turkey Trot 4 (Node, no browser).
import { createRun, startRun, stepRun, loadStage, autopilotInput, DT } from '../game/js/engine.js';
import { findPath } from '../game/js/foes.js';
import { buildStage } from '../game/js/stages.js';
import { mulberry32 } from '../game/js/seed.js';

let passed = 0, failed = 0;
function check(name, cond) {
  if (cond) { passed++; console.log(`  ok ${name}`); }
  else { failed++; console.log(`  FAIL ${name}`); }
}
const IDLE = { mx: 0, my: 0, dash: false, sneak: false, gobble: false, hide: false, click: null };
function play(run, ticks, input = IDLE) { for (let i = 0; i < ticks; i++) stepRun(run, input, DT); }
function startPlaying(seed = 1) {
  const run = createRun(seed);
  startRun(run);
  play(run, 140); // intro 2.2s -> play
  return run;
}

// 1. Determinism: same seed + same inputs = same state.
{
  const a = startPlaying(7), b = startPlaying(7);
  for (let i = 0; i < 300; i++) { const inp = autopilotInput(a); stepRun(a, inp, DT); stepRun(b, inp, DT); }
  check('determinism (seed 7, 300 autopilot ticks identical)',
    a.turkey.x === b.turkey.x && a.turkey.y === b.turkey.y && a.score === b.score);
}
// 2. Movement: WASD moves the turkey.
{
  const run = startPlaying(1);
  const x0 = run.turkey.x;
  play(run, 60, { ...IDLE, mx: 1, my: 0 });
  check('WASD moves turkey right', run.turkey.x > x0 + 100);
}
// 3. Corn pickup increments score + cornGot.
{
  const run = startPlaying(1);
  const corn = run.stage.corn.find((c) => !c.taken);
  run.turkey.x = corn.x; run.turkey.y = corn.y;
  play(run, 3);
  check('corn pickup: cornGot=1, score>0', run.cornGot === 1 && run.score > 0);
}
// 4. Gate opens at cornNeeded and reaching it clears the stage.
{
  const run = startPlaying(1);
  run.cornGot = run.stage.def.cornNeeded - 1;
  const corn = run.stage.corn.find((c) => !c.taken);
  run.turkey.x = corn.x; run.turkey.y = corn.y;
  play(run, 3);
  check('gate opens at cornNeeded', run.stage.exitOpen === true);
  run.turkey.x = run.stage.gate.x + 10; run.turkey.y = run.stage.gate.y + 30;
  play(run, 3);
  check('reaching gate -> stageclear', run.state === 'stageclear');
}
// 5. Caught: hunter touch costs a life + invulnerability window.
{
  const run = startPlaying(1);
  const h = run.hunters[0];
  h.x = run.turkey.x + 10; h.y = run.turkey.y; h.state = 'chase'; h.awareness = 1;
  play(run, 3);
  check('hunter touch costs 1 life', run.lives === 2);
  check('invulnerability after hit', run.invulnT > 0);
}
// 6. Hide toggles with E near a hide spot.
{
  const run = startPlaying(1);
  const hide = run.stage.hides[0];
  run.turkey.x = hide.x; run.turkey.y = hide.y;
  play(run, 1, { ...IDLE, hide: true }); // E is edge-triggered: one press only
  play(run, 1);
  check('E near hide spot hides turkey', run.turkey.hidden === true);
}
// 7. Dash costs stamina.
{
  const run = startPlaying(1);
  play(run, 2, { ...IDLE, mx: 1, dash: true });
  check('dash costs 25 stamina', run.stamina < 80);
}
// 8. Gobble scares Biscuit (flee) on stage 2.
{
  const run = createRun(3);
  startRun(run);
  loadStage(run, 1);
  run.state = 'play';
  const dog = run.hunters.find((h) => h.type === 'biscuit');
  dog.x = run.turkey.x + 100; dog.y = run.turkey.y;
  play(run, 2, { ...IDLE, gobble: true });
  check('gobble scares Biscuit into flee', dog.state === 'flee');
}
// 9. Oven burns in the kitchen (stage 3).
{
  const run = createRun(3);
  startRun(run);
  loadStage(run, 2);
  run.state = 'play';
  const o = run.stage.ovens[0];
  run.turkey.x = o.x + o.w / 2; run.turkey.y = o.y + o.h / 2;
  play(run, 70);
  check('oven burns: lives drop', run.lives < 3);
}
// 10. Knife rain spawns on stage 4.
{
  const run = createRun(3);
  startRun(run);
  loadStage(run, 3);
  run.state = 'play';
  play(run, 60 * 8);
  check('knife rain drops spawn on stage 4', run.knifeDrops.length > 0 || run.events.some((e) => e.kind === 'knifeland'));
}
// 11. Stage 6 boss finale has all 5 hunters.
{
  const st = buildStage(5, mulberry32(9));
  check('finale stage has 5 hunters', st.hunters.length === 5);
  check('finale has a river with 2 bridges', st.river !== null && st.river.bridges.length === 2);
}
// 12. Bear trap snaps and roots the turkey (stage 5).
{
  const run = createRun(3);
  startRun(run);
  loadStage(run, 4);
  run.state = 'play';
  const t = run.stage.traps[0];
  run.turkey.x = t.x; run.turkey.y = t.y;
  play(run, 3);
  check('bear trap triggers + roots', t.armed === false && run.trappedT > 0);
}
// 13. Cage rescue frees a turkey, +250 and +1 life.
{
  const run = startPlaying(1);
  const cage = run.stage.cages[0];
  run.turkey.x = cage.x; run.turkey.y = cage.y;
  play(run, 60);
  check('cage rescue frees + scores', cage.freed === true && run.flock === 1 && run.score >= 250);
}
// 14. Cloak power-up applies invisibility.
{
  const run = startPlaying(1);
  run.stage.powerups[0].kind = 'cloak';
  const p = run.stage.powerups[0];
  run.turkey.x = p.x; run.turkey.y = p.y;
  play(run, 3);
  check('cranberry cloak gives 6s invisibility', run.cloakT > 5);
}
// 15. BFS path goes around walls (not through them).
{
  const walls = [{ x: 400, y: 0, w: 40, h: 500 }];
  const path = findPath(100, 300, 800, 300, walls);
  const throughWall = path.some((pt) => pt.x > 400 && pt.x < 440 && pt.y < 500);
  check('BFS path avoids the wall', path.length > 2 && !throughWall);
}
// 16. Combo grows on rapid pickups (max x8).
{
  const run = startPlaying(1);
  for (const c of run.stage.corn.slice(0, 3)) {
    run.turkey.x = c.x; run.turkey.y = c.y;
    play(run, 3);
  }
  check('combo reaches x3 after 3 quick corn', run.combo === 3 && run.comboMult === 3);
}
// 17. Stage clear loads the next stage.
{
  const run = startPlaying(1);
  run.state = 'stageclear'; run.stateT = 1.99;
  play(run, 3);
  check('stageclear -> stage 2 intro', run.stageIndex === 1 && run.state === 'intro');
}
// 18. 3 hits -> CAUGHT.
{
  const run = startPlaying(1);
  run.lives = 1; run.invulnT = 0;
  const h = run.hunters[0];
  h.x = run.turkey.x + 10; h.y = run.turkey.y; h.state = 'chase'; h.awareness = 1;
  play(run, 3);
  check('last life lost -> CAUGHT', run.state === 'caught' && run.turkey.alive === false);
}
// 19. Hunter Jake aims (stage 5): rifle state exists.
{
  const run = createRun(5);
  startRun(run);
  loadStage(run, 4);
  run.state = 'play';
  const jake = run.hunters.find((h) => h.type === 'jake');
  jake.x = run.turkey.x + 200; jake.y = run.turkey.y;
  jake.state = 'chase'; jake.awareness = 1; jake.throwT = 0; jake.stateT = 1;
  play(run, 30);
  check('Hunter Jake enters aim or fires', jake.state === 'aim' || run.projectiles.length > 0 || run.events.some((e) => e.kind === 'shot'));
}
// 20. River pushes the turkey downstream (stage 6).
{
  const run = createRun(5);
  startRun(run);
  loadStage(run, 5);
  run.state = 'play';
  for (const h of run.hunters) { h.x = 850; h.y = 80; h.state = 'patrol'; } // hunters far away
  run.turkey.x = 100; run.turkey.y = run.stage.river.y + 30; // in river, off bridge
  const x0 = run.turkey.x;
  play(run, 60);
  check('river current pushes turkey', run.turkey.x > x0 + 10);
}
// 21. Six stages defined with growing hunter counts.
{
  const counts = [0, 1, 2, 3, 4, 5].map((i) => buildStage(i, mulberry32(i + 1)).hunters.length);
  check('hunter count grows 1..5 across 6 stages', JSON.stringify(counts) === '[1,2,2,3,4,5]');
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
