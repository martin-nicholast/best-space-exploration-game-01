// Keyboard and mouse, read once per frame: held keys steer, pressed keys act once.
// Clicking a site on the chart sets it as the nav target; T flies there on its own.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SCAN = 4;
export const ACTION_COLLECT = 8;
export const ACTION_RESCUE = 16;
export const ACTION_AUTOPILOT = 32;

const KEY_ACTIONS = {
  Enter: ACTION_CONFIRM,
  ' ': ACTION_CONFIRM,
  p: ACTION_PAUSE,
  P: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  e: ACTION_SCAN,
  E: ACTION_SCAN,
  f: ACTION_COLLECT,
  F: ACTION_COLLECT,
  h: ACTION_RESCUE,
  H: ACTION_RESCUE,
  t: ACTION_AUTOPILOT,
  T: ACTION_AUTOPILOT,
};

export function createInput(canvas) {
  const held = new Set();
  let queued = 0;
  let click = null;
  let mouse = { x: 0, y: 0 };

  function onKeyDown(event) {
    if (event.repeat) return;
    held.add(event.key.length === 1 ? event.key.toLowerCase() : event.key);
    const action = KEY_ACTIONS[event.key];
    if (action !== undefined) {
      queued |= action;
      event.preventDefault();
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
      event.preventDefault();
    }
  }

  function onKeyUp(event) {
    held.delete(event.key.length === 1 ? event.key.toLowerCase() : event.key);
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function onClick(event) {
    const rect = canvas.getBoundingClientRect();
    click = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('click', onClick);

  // Steering: -1 left, 0 none, 1 right; thrust: 0 none, 1 forward, -1 brake.
  function steer() {
    const left = held.has('a') || held.has('arrowleft');
    const right = held.has('d') || held.has('arrowright');
    return (right ? 1 : 0) - (left ? 1 : 0);
  }

  function thrust() {
    const up = held.has('w') || held.has('arrowup');
    const down = held.has('s') || held.has('arrowdown');
    return (up ? 1 : 0) - (down ? 1 : 0);
  }

  function takeActions() {
    const actions = queued;
    queued = 0;
    return actions;
  }

  function takeClick() {
    const point = click;
    click = null;
    return point;
  }

  return { steer, thrust, takeActions, takeClick, mouse: () => mouse };
}
