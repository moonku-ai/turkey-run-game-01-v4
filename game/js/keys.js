// keys.js — keyboard + mouse input for Turkey Trot 4.
// All key names are lowercased on the way in, so multi-character keys
// (Enter, Escape, Shift, Space, ArrowUp...) work the same everywhere.
export function createInput() {
  const keys = new Set();
  const pressed = new Set(); // edge-triggered: consumed by takePressed()
  let mouse = { x: 0, y: 0, clicked: false, down: false };
  let attached = false;

  function keyName(e) {
    return (e.key || '').toLowerCase();
  }
  function onKeyDown(e) {
    const k = keyName(e);
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (!keys.has(k)) pressed.add(k);
    keys.add(k);
  }
  function onKeyUp(e) { keys.delete(keyName(e)); }
  function onBlur() { keys.clear(); }

  function attach(canvas) {
    if (attached) return;
    attached = true;
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
      mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
    });
    canvas.addEventListener('mousedown', (e) => {
      const r = canvas.getBoundingClientRect();
      mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
      mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
      mouse.down = true;
      mouse.clicked = true;
    });
    window.addEventListener('mouseup', () => { mouse.down = false; });
  }

  return {
    attach,
    down(k) { return keys.has(k.toLowerCase()); },
    // True once per physical press; clears after read.
    takePressed(k) {
      const lk = k.toLowerCase();
      if (pressed.has(lk)) { pressed.delete(lk); return true; }
      return false;
    },
    takeClick() {
      if (mouse.clicked) { mouse.clicked = false; return { x: mouse.x, y: mouse.y }; }
      return null;
    },
    mousePos() { return { x: mouse.x, y: mouse.y }; },
    mouseDown() { return mouse.down; },
    // Movement vector from WASD / arrows, normalised.
    moveVector() {
      let x = 0, y = 0;
      if (keys.has('a') || keys.has('arrowleft')) x -= 1;
      if (keys.has('d') || keys.has('arrowright')) x += 1;
      if (keys.has('w') || keys.has('arrowup')) y -= 1;
      if (keys.has('s') || keys.has('arrowdown')) y += 1;
      if (x !== 0 && y !== 0) { const s = Math.SQRT1_2; x *= s; y *= s; }
      return { x, y };
    },
    clearPressed() { pressed.clear(); },
  };
}
