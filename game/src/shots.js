// The screenshot scenes behind ?shot=start|play|survey|end. Each one plays the real
// rules forward from a fresh world for a fixed stretch, flown by the autopilot, so the
// frame is what a short game really looks like and the same seed always gives the same frame.
import { STEP, SURVEY_IDS } from './config.js';
import { SCREEN_DONE, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { EVENT_COMPLETE, EVENT_FAILED } from './world.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 46;
const SURVEY_SECONDS = 60;
const END_LIMIT_SECONDS = 900;

/** Fly `world` to the nearer refuel point and wait until the tanks are full. */
function refuelStop(world, limitSeconds) {
  const { state } = world;
  const ship = state.ship;
  const harbor = world.siteById('harbor');
  const cache = world.siteById('cache');
  const dHarbor = Math.hypot(ship.x - harbor.x, ship.y - harbor.y);
  const dCache = Math.hypot(ship.x - cache.x, ship.y - cache.y);
  const stop = dCache < dHarbor ? cache : harbor;
  state.targetId = stop.id;
  state.autopilot = true;
  const steps = Math.floor(limitSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    world.step(STEP, { steer: 0, thrust: 0 }, 0);
    if (ship.fuel >= 99) break;
  }
  state.autopilot = false;
  state.targetId = null;
}

/** Fly `world` toward `siteId` until it is scanned and collected, or `limit` seconds pass. */
function workSite(world, siteId, limitSeconds) {
  const { state } = world;
  const site = world.siteById(siteId);
  state.targetId = siteId;
  state.autopilot = true;
  const steps = Math.floor(limitSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const events = world.step(STEP, { steer: 0, thrust: 0 }, 0);
    if (events & (EVENT_COMPLETE | EVENT_FAILED)) break;
    if (site.scanned && site.collected) break;
    if (state.ship.fuel < 40) {
      refuelStop(world, 90);
      state.targetId = siteId;
      state.autopilot = true;
    }
  }
  state.autopilot = false;
  state.targetId = null;
}

/**
 * Set `world` to the named scene (start, play, survey or end; any other name is start)
 * and return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset();
  const { state } = world;
  if (name !== 'play' && name !== 'survey' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { steer: 0, thrust: 0 }, 0);
    return { screen: SCREEN_TITLE };
  }
  if (name === 'play') {
    // Verdania surveyed and secured, on the way to Cindral: a mid-game frame with a
    // log, cargo and fuel already spent.
    workSite(world, 'verdania', 60);
    state.targetId = 'cindral';
    state.autopilot = true;
    for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
      const events = world.step(STEP, { steer: 0, thrust: 0 }, 0);
      if (events & (EVENT_COMPLETE | EVENT_FAILED)) break;
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'survey') {
    // Two sites banked, now scanning the Whisper Signal: the scan report card is up.
    workSite(world, 'verdania', 60);
    workSite(world, 'glaciem', 90);
    if (state.ship.fuel < 55) refuelStop(world, 90);
    const whisper = world.siteById('whisper');
    state.targetId = 'whisper';
    state.autopilot = true;
    const steps = Math.floor(SURVEY_SECONDS / STEP);
    for (let i = 0; i < steps; i += 1) {
      const events = world.step(STEP, { steer: 0, thrust: 0 }, 0);
      if (events & (EVENT_COMPLETE | EVENT_FAILED)) break;
      if (whisper.scanned) break;
    }
    state.scanReport = whisper;
    state.scanReportTtl = 30;
    state.targetId = 'pelagia';
    return { screen: SCREEN_PLAY };
  }
  // End: survey every site in order, then fly home and file the survey.
  for (const id of SURVEY_IDS) workSite(world, id, 150);
  const harbor = world.siteById('harbor');
  state.targetId = 'harbor';
  state.autopilot = true;
  const steps = Math.floor(END_LIMIT_SECONDS / STEP);
  for (let i = 0; i < steps; i += 1) {
    const events = world.step(STEP, { steer: 0, thrust: 0 }, 0);
    if (events & EVENT_COMPLETE) break;
    if (events & EVENT_FAILED) break;
    if (state.ship.fuel < 40) {
      refuelStop(world, 90);
      state.targetId = 'harbor';
      state.autopilot = true;
    }
  }
  return { screen: state.complete ? SCREEN_DONE : SCREEN_PLAY };
}
