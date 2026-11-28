// playtest.mjs — real browser playtest + screenshots for Turkey Trot 4.
// Serves game/ over HTTP, drives it with keyboard+mouse in Playwright,
// asserts 0 console errors / 0 pageerrors, verifies state via G.state(),
// and takes the 4 dossier screenshots (1280x720 JPEG, <=256 KiB).
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const PORT = 8931;
const SHOTS = [
  { name: '1-play.jpg', url: `/?shot=play&seed=22` },
  { name: '2-title.jpg', url: `/?shot=start&seed=7` },
  { name: '3-dining.jpg', url: `/?shot=dining&seed=24` },
  { name: '4-escaped.jpg', url: `/?shot=end&seed=24` },
];

const server = spawn('node', ['serve.ts', '--port', String(PORT)], { cwd: root, stdio: 'pipe' });
await new Promise((r) => setTimeout(r, 1200));

const errors = [];
const browser = await chromium.launch({
  executablePath: '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome',
  args: ['--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

const state = () => page.evaluate(() => window.G.state());

// --- 1. Interactive playtest on the live game (seed 1) ---
await page.goto(`http://localhost:${PORT}/?seed=1`);
await page.waitForTimeout(800);
let s = await state();
console.log('title state:', s.state);
if (s.state !== 'title') throw new Error('expected title screen');

// Start with Enter.
await page.keyboard.press('Enter');
await page.waitForTimeout(2600); // intro card 2.2s
s = await state();
console.log('after Enter:', s.state, 'stage', s.stage);
if (s.state !== 'play') throw new Error('expected play after intro');

// Move right with D, then up.
const x0 = s.turkey.x;
await page.keyboard.down('d');
await page.waitForTimeout(700);
await page.keyboard.up('d');
s = await state();
console.log('moved:', x0, '->', s.turkey.x, 'score', s.score);
if (s.turkey.x <= x0 + 50) throw new Error('turkey did not move right');

// Dash with Space.
await page.keyboard.press(' ');
await page.waitForTimeout(300);
s = await state();
console.log('after dash: stamina', s.stamina);
if (s.stamina >= 100) throw new Error('dash did not cost stamina');

// Gobble with Q (no error expected).
await page.keyboard.press('q');
await page.waitForTimeout(300);

// Pause with P, resume with P.
await page.keyboard.press('p');
await page.waitForTimeout(200);
const pausedShot = await page.screenshot({ type: 'jpeg', quality: 80 });
await page.keyboard.press('p');
await page.waitForTimeout(200);

// Click-dash toward a point.
await page.mouse.click(700, 400);
await page.waitForTimeout(600);
s = await state();
console.log('after click-dash: turkey at', s.turkey.x, s.turkey.y);

// Mute toggle (no error expected).
await page.keyboard.press('m');
await page.waitForTimeout(150);
await page.keyboard.press('m');

// Autopilot end-to-end in the browser (?auto=1): does it survive + progress?
await page.goto(`http://localhost:${PORT}/?seed=24&auto=1`);
await page.keyboard.press('Enter');
await page.waitForTimeout(30000); // 30s of autopilot play
s = await state();
console.log('auto 30s:', s.state, 'stage', s.stage, 'score', s.score, 'lives', s.lives, 'corn', s.corn);
if (s.state !== 'play' && s.state !== 'stageclear' && s.state !== 'caught') throw new Error('unexpected auto state ' + s.state);

// --- 2. Screenshots (posed frames, real renders of the game's own code) ---
mkdirSync(join(root, 'screenshots'), { recursive: true });
for (const shot of SHOTS) {
  await page.goto(`http://localhost:${PORT}${shot.url}`);
  await page.waitForTimeout(1500);
  const buf = await page.screenshot({ type: 'jpeg', quality: 82 });
  const path = join(root, 'screenshots', shot.name);
  writeFileSync(path, buf);
  const st = await state().catch(() => null);
  console.log(`shot ${shot.name}: ${buf.length} bytes, state=${st ? st.state : 'n/a'} stage=${st ? st.stage : 'n/a'} score=${st ? st.score : 'n/a'}`);
  if (buf.length > 262144) throw new Error(`${shot.name} over 256 KiB`);
}

console.log('console/page errors:', errors.length ? errors : 'NONE (0)');
await browser.close();
server.kill();
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log('PLAYTEST PASS');
