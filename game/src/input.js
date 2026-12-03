// Ember Ridge Grand Prix — keyboard and mouse input.
// Arrow keys / WASD drive; Space is the handbrake; P pauses; M mutes;
// Enter or a click starts and restarts. Keys are tracked as held sets
// plus a one-frame "pressed" edge for menus.
const KEYMAP = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Space: 'brake',
  Enter: 'confirm',
  KeyP: 'pause',
  Escape: 'pause',
  KeyM: 'mute',
  KeyR: 'restart',
};

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  let click = null;
  let clickConsumed = false;

  function onKeyDown(e) {
    const action = KEYMAP[e.code];
    if (!action) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!held.has(action)) pressed.add(action);
    held.add(action);
  }
  function onKeyUp(e) {
    const action = KEYMAP[e.code];
    if (action) held.delete(action);
  }
  function onClick(e) {
    const rect = canvas.getBoundingClientRect();
    click = {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
    clickConsumed = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('click', onClick);

  return {
    held,
    wasPressed(action) {
      return pressed.has(action);
    },
    consumeClick() {
      if (click && !clickConsumed) {
        clickConsumed = true;
        return click;
      }
      return null;
    },
    peekClick() {
      return click && !clickConsumed ? click : null;
    },
    endFrame() {
      pressed.clear();
      if (clickConsumed) click = null;
    },
  };
}
