// Keyboard and pointer input. Held keys give a thrust axis; one-shot presses (confirm, pause,
// scan, land) are queued as bit flags and taken once by the loop, so a press between two frames
// is never lost and never counted twice. Holding the pointer down steers and thrusts the ship
// toward the cursor, for players who prefer the mouse.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SCAN = 4;
export const ACTION_LAND = 8;

const CONFIRM = new Set(['Space', 'Enter', 'KeyR']);
const PAUSE = new Set(['KeyP', 'Escape']);
const SCAN = new Set(['KeyE']);
const LAND = new Set(['KeyF']);

const HELD = new Map();

export function createInput(target) {
  let actions = 0;
  const pointer = { x: 0, y: 0, down: false };

  window.addEventListener('keydown', (event) => {
    HELD.set(event.code, true);
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (SCAN.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SCAN;
    } else if (LAND.has(event.code)) {
      if (!event.repeat) actions |= ACTION_LAND;
    }
    if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    HELD.set(event.code, false);
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    HELD.clear();
    pointer.down = false;
  });
  target.addEventListener('pointermove', (event) => {
    const rect = target.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 1280;
    pointer.y = ((event.clientY - rect.top) / rect.height) * 720;
  });
  target.addEventListener('pointerdown', (event) => {
    pointer.down = true;
    const rect = target.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 1280;
    pointer.y = ((event.clientY - rect.top) / rect.height) * 720;
    actions |= ACTION_CONFIRM;
  });
  window.addEventListener('pointerup', () => {
    pointer.down = false;
  });

  const held = (code) => HELD.get(code) === true;

  return {
    /** Thrust axis from the keys: each component is -1, 0 or 1. */
    axis() {
      const x = (held('KeyD') || held('ArrowRight') ? 1 : 0) - (held('KeyA') || held('ArrowLeft') ? 1 : 0);
      const y = (held('KeyS') || held('ArrowDown') ? 1 : 0) - (held('KeyW') || held('ArrowUp') ? 1 : 0);
      return { x, y };
    },
    pointer,
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
