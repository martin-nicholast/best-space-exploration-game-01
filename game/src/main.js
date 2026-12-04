// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is there.
// The game moves between four screens: title, play, paused, and the survey's end.
//
// ?seed=N fixes the system's asteroids and starfield. ?shot=start|play|survey|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld, EVENT_ALARM, EVENT_COLLECT, EVENT_COMPLETE, EVENT_FAILED, EVENT_SCAN,
} from './world.js';
import {
  ACTION_AUTOPILOT, ACTION_COLLECT, ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESCUE,
  ACTION_SCAN, createInput,
} from './input.js';
import {
  createRenderer, SCREEN_DONE, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE,
} from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

window.addEventListener('error', (event) => {
  document.body.dataset.error = String(event.message ?? event.error ?? 'unknown error');
});

function runShot(name) {
  let scene;
  try {
    scene = stageShot(name, world);
  } catch (err) {
    document.body.dataset.error = String(err?.message ?? err);
    return;
  }
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    sound.unlock();
    announce('Playing. Survey the six sites, then return to Harbor Station.');
  }

  function endGame(done) {
    screen = done ? SCREEN_DONE : SCREEN_OVER;
    if (done) sound.complete();
    announce(done
      ? `Survey filed. ${world.state.finalCredits} credits in ${world.state.finalTime} seconds.`
      : 'Kestrel lost. Press Enter to fly again.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_DONE)) {
      startGame();
      return 0;
    }
    if (screen !== SCREEN_PLAY && screen !== SCREEN_PAUSED) return 0;
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return 0;
    }
    if (screen !== SCREEN_PLAY) return 0;
    if (actions & ACTION_AUTOPILOT) {
      const state = world.state;
      if (state.targetId) {
        state.autopilot = !state.autopilot;
        sound.click();
      }
    }
    // Clicking a site on the chart sets it as the nav target.
    const click = input.takeClick();
    if (click) {
      const rect = canvas.getBoundingClientRect();
      const sx = click.x * (canvas.width / rect.width);
      const sy = click.y * (canvas.height / rect.height);
      const cam = renderer.camera(world.state);
      const wx = sx - 640 + cam.x;
      const wy = sy - 360 + cam.y;
      let best = null;
      let bestD = 120;
      for (const site of world.state.sites) {
        const d = Math.hypot(wx - site.x, wy - site.y) - site.radius;
        if (d < bestD) { bestD = d; best = site; }
      }
      if (best) {
        world.state.targetId = best.id;
        world.state.autopilot = false;
        sound.click();
        announce(`Nav target: ${best.name}. Press T for autopilot.`);
      }
    }
    return actions;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    const actions = handleActions();
    if (screen !== SCREEN_PLAY) {
      // The title screen still drifts: the starfield and the star stay alive behind it.
      if (screen === SCREEN_TITLE) world.step(STEP, { steer: 0, thrust: 0 }, 0);
      renderer.draw(world.state, screen);
      return;
    }
    accumulator += elapsed;
    let firstStep = true;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      const stepActions = firstStep ? actions : 0;
      firstStep = false;
      const events = world.step(STEP, { steer: input.steer(), thrust: input.thrust() }, stepActions);
      if (events & EVENT_SCAN) sound.scan();
      if (events & EVENT_COLLECT) sound.collect();
      if (events & EVENT_ALARM) sound.alarm();
      if (events & EVENT_COMPLETE) { endGame(true); break; }
      if (events & EVENT_FAILED) { endGame(false); break; }
    }
    renderer.draw(world.state, screen);
  }

  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
