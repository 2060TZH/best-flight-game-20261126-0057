// Keyboard and mouse: the stick. Arrow keys / WASD pitch and bank, Shift /
// Ctrl throttle, Space start-pause, R restart, H help, M mute. The mouse
// steers too — hold and drag toward where you want to go.

export function newInput() {
  return {
    keys: new Set(),
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    mouseActive: false,
    pressed: new Set(),
  };
}

export function attachInput(input, canvas) {
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
      e.preventDefault();
    }
    if (!e.repeat) input.pressed.add(e.key.toLowerCase());
    input.keys.add(e.key.toLowerCase());
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.key.toLowerCase());
  });
  window.addEventListener('blur', () => input.keys.clear());
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - rect.left) / rect.width;
    input.mouseY = (e.clientY - rect.top) / rect.height;
    input.mouseActive = true;
  });
  canvas.addEventListener('mousedown', () => {
    input.mouseDown = true;
    input.pressed.add('click');
  });
  window.addEventListener('mouseup', () => {
    input.mouseDown = false;
  });
}

export function consumePress(input, key) {
  if (input.pressed.has(key)) {
    input.pressed.delete(key);
    return true;
  }
  return false;
}

export function readSteer(input) {
  const k = input.keys;
  let pitch = 0;
  let bank = 0;
  if (k.has('arrowup') || k.has('w')) pitch += 1;
  if (k.has('arrowdown') || k.has('s')) pitch -= 1;
  if (k.has('arrowleft') || k.has('a')) bank -= 1;
  if (k.has('arrowright') || k.has('d')) bank += 1;
  // Mouse steer: hold the button and point — the plane chases the cursor.
  if (input.mouseDown && input.mouseActive) {
    const tx = (input.mouseX - 0.5) * 2;
    const ty = (input.mouseY - 0.5) * 2;
    bank = Math.max(-1, Math.min(1, tx * 1.4));
    pitch = Math.max(-1, Math.min(1, -ty * 1.4));
  }
  return {
    pitch,
    bank,
    throttleUp: k.has('shift'),
    throttleDown: k.has('control'),
  };
}
