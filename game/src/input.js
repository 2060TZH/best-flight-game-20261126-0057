// Keyboard and mouse input, kept in one small module so the flight
// model never touches the DOM directly.
export function createInput(canvas) {
  const keys = new Set();
  const state = {
    left: false,
    right: false,
    up: false,
    down: false,
    throttleUp: false,
    throttleDown: false,
    brake: false,
    mouseX: 0,
    mouseActive: false,
    anyKey: false,
  };

  function updateFromKeys() {
    state.left = keys.has("ArrowLeft") || keys.has("a") || keys.has("A");
    state.right = keys.has("ArrowRight") || keys.has("d") || keys.has("D");
    state.up = keys.has("ArrowUp") || keys.has("w") || keys.has("W");
    state.down = keys.has("ArrowDown") || keys.has("s") || keys.has("S");
    state.throttleUp = keys.has("Shift");
    state.throttleDown = keys.has("Control");
    state.brake = keys.has(" ");
  }

  window.addEventListener("keydown", (event) => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].includes(event.key)) {
      event.preventDefault();
    }
    keys.add(event.key);
    state.anyKey = true;
    updateFromKeys();
  });
  window.addEventListener("keyup", (event) => {
    keys.delete(event.key);
    updateFromKeys();
  });
  window.addEventListener("blur", () => {
    keys.clear();
    updateFromKeys();
  });
  if (canvas) {
    canvas.addEventListener("pointermove", (event) => {
      const rect = canvas.getBoundingClientRect();
      state.mouseX = (event.clientX - rect.left) / rect.width - 0.5;
      state.mouseActive = true;
    });
    canvas.addEventListener("pointerdown", () => {
      state.anyKey = true;
    });
  }
  return state;
}
