// The survey itself: the ship, the sites, the fuel that makes a route a decision,
// the discoveries that change the next move, and the log of what was found.
import {
  BELT, COLLECT, LOG, REFUEL, RESCUE_COST, RESCUE_FUEL, SCAN, SHIP, SITES,
  START, STEP, SURVEY_IDS, WORLD,
} from './config.js';
import { createRandom, range } from './random.js';

export const EVENT_SCAN = 1;
export const EVENT_COLLECT = 2;
export const EVENT_ALARM = 4;
export const EVENT_COMPLETE = 8;
export const EVENT_FAILED = 16;
export const EVENT_REFUEL = 32;

/** Distance between two points. */
export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Distance from point (px, py) to the segment (ax, ay)-(bx, by). */
export function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** Wrap an angle to (-PI, PI]. */
export function wrapAngle(angle) {
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle <= -Math.PI) angle += Math.PI * 2;
  return angle;
}

function buildBelt(random) {
  const rocks = [];
  for (let i = 0; i < BELT.count; i += 1) {
    const angle = random() * Math.PI * 2;
    const radius = range(random, BELT.inner, BELT.outer);
    rocks.push({
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
      r: range(random, BELT.rockMin, BELT.rockMax),
      spin: range(random, -0.4, 0.4),
      phase: random() * Math.PI * 2,
    });
  }
  return rocks;
}

function buildStars(random) {
  const stars = [];
  for (let i = 0; i < 420; i += 1) {
    stars.push({
      x: range(random, -WORLD.half, WORLD.half),
      y: range(random, -WORLD.half, WORLD.half),
      r: range(random, 0.6, 2.1),
      twinkle: range(random, 0, Math.PI * 2),
      depth: range(random, 0.3, 1),
    });
  }
  return stars;
}

export function createWorld(seed) {
  const random = createRandom(seed);
  const state = {
    seed,
    time: 0,
    ship: {
      x: START.x, y: START.y, vx: 0, vy: 0, angle: START.angle,
      fuel: SHIP.fuelMax, hull: SHIP.hullMax, thrusting: false,
    },
    sites: SITES.map((s) => ({ ...s, scanned: false, collected: false, scanProgress: 0 })),
    belt: buildBelt(random),
    stars: buildStars(random),
    credits: 0,
    cargo: [],
    log: [],
    targetId: null,
    autopilot: false,
    navWaypoint: null,
    lastHitAt: -10,
    lastFlareLogAt: -100,
    scanReport: null,
    scanReportTtl: 0,
    message: null,
    messageTtl: 0,
    refuelNote: false,
    flareWarned: false,
    hullWarned: false,
    complete: false,
    failed: false,
    finalCredits: 0,
    finalTime: 0,
  };
  addLog(LOG.launch);

  function addLog(text) {
    state.log.push({ t: state.time, text });
    if (state.log.length > 40) state.log.shift();
  }

  return { state, addLog, reset, step, siteById, nearestSite, surveyedCount, allSurveyed };

  function reset() {
    const fresh = createWorld(seed);
    Object.assign(state, fresh.state);
    state.log = [];
    addLog(LOG.launch);
  }

  function siteById(id) {
    return state.sites.find((s) => s.id === id) ?? null;
  }

  function surveyedCount() {
    return state.sites.filter((s) => SURVEY_IDS.includes(s.id) && s.scanned).length;
  }

  function allSurveyed() {
    return surveyedCount() === SURVEY_IDS.length;
  }

  function nearestSite(maxRange) {
    let best = null;
    let bestD = maxRange;
    for (const site of state.sites) {
      const d = dist(state.ship.x, state.ship.y, site.x, site.y) - site.radius;
      if (d < bestD) { bestD = d; best = site; }
    }
    return best;
  }

  /** Steer the ship toward `site` and work it: scan, then collect, then move on. */
  function autopilotDrive(dt, target) {
    const ship = state.ship;
    // A direct course that clips the flare zone goes around it instead: aim at a
    // waypoint on a circle clear of the star, then carry on to the site.
    let dest = { x: target.x, y: target.y };
    let waypoint = false;
    if (state.navWaypoint) {
      dest = state.navWaypoint;
      waypoint = true;
      if (dist(ship.x, ship.y, dest.x, dest.y) < 150) {
        state.navWaypoint = null;
        dest = { x: target.x, y: target.y };
        waypoint = false;
      }
    } else if (distToSegment(0, 0, ship.x, ship.y, target.x, target.y) < WORLD.flareRadius + 90) {
      const aShip = Math.atan2(ship.y, ship.x);
      const aTgt = Math.atan2(target.y, target.x);
      const dir = wrapAngle(aTgt - aShip) >= 0 ? 1 : -1;
      const aWp = aShip + dir * 0.9;
      state.navWaypoint = { x: Math.cos(aWp) * (WORLD.flareRadius + 170), y: Math.sin(aWp) * (WORLD.flareRadius + 170) };
      dest = state.navWaypoint;
      waypoint = true;
    }
    const dx = dest.x - ship.x;
    const dy = dest.y - ship.y;
    const d = Math.hypot(dx, dy);
    if (!waypoint && d <= target.radius + 150) {
      // Hold station: kill drift, then work the site.
      ship.vx *= Math.max(0, 1 - 3 * dt);
      ship.vy *= Math.max(0, 1 - 3 * dt);
      if (target.kind === 'station' || target.kind === 'depot') return 0;
      if (!target.scanned) {
        // Start the scan; the step's scan runner carries it while we hold station.
        if (target.scanProgress <= 0) target.scanProgress = 0.001;
        return 0;
      }
      if (!target.collected && target.resource) return collectTick(target);
      return 0;
    }
    const wanted = Math.atan2(dy, dx);
    const diff = wrapAngle(wanted - ship.angle);
    ship.angle += Math.max(-SHIP.turn * dt, Math.min(SHIP.turn * dt, diff));
    if (Math.abs(diff) < 0.6) {
      ship.vx += Math.cos(ship.angle) * SHIP.accel * dt;
      ship.vy += Math.sin(ship.angle) * SHIP.accel * dt;
      ship.thrusting = true;
      burnFuel(dt);
    }
    return 0;
  }

  function burnFuel(dt) {
    state.ship.fuel = Math.max(0, state.ship.fuel - SHIP.thrustBurn * dt);
  }

  function scanTick(dt, site) {
    site.scanProgress += dt / SCAN.seconds;
    if (site.scanProgress >= 1) {
      site.scanned = true;
      site.scanProgress = 0;
      state.credits += Math.floor(site.value / 2);
      state.scanReport = site;
      state.scanReportTtl = 6;
      addLog(LOG.scanDone(site));
      const n = surveyedCount();
      if (SURVEY_IDS.includes(site.id)) {
        addLog(n === SURVEY_IDS.length ? LOG.allSurveyed : LOG.surveyed(n));
      }
      return EVENT_SCAN;
    }
    return 0;
  }

  function collectTick(site) {
    site.collected = true;
    state.cargo.push(site.resource);
    state.credits += site.value;
    addLog(LOG.collected(site));
    return EVENT_COLLECT;
  }

  /** One fixed step. `drive` is {steer, thrust}; `actions` is the input bitmask. */
  function step(dt, drive, actions) {
    if (state.complete || state.failed) return 0;
    const ship = state.ship;
    state.time += dt;
    let events = 0;
    ship.thrusting = false;

    if (state.scanReportTtl > 0) state.scanReportTtl -= dt;
    if (state.messageTtl > 0) state.messageTtl -= dt;

    // Steering: the pilot's hands, or the autopilot's when it is on.
    let steer = drive.steer;
    let thrust = drive.thrust;
    const target = state.targetId ? siteById(state.targetId) : null;
    if (state.autopilot && target) {
      steer = 0;
      thrust = 0;
      events |= autopilotDrive(dt, target);
      if (target.scanned && target.collected && target.resource) {
        state.autopilot = false;
        state.targetId = null;
      }
      if ((target.kind === 'station' || target.kind === 'depot') && ship.fuel >= SHIP.fuelMax - 0.5) {
        state.autopilot = false;
        state.targetId = null;
      }
    } else {
      ship.angle += steer * SHIP.turn * dt;
      if (thrust !== 0 && ship.fuel > 0) {
        const accel = thrust > 0 ? SHIP.accel : -SHIP.accel * 0.55;
        ship.vx += Math.cos(ship.angle) * accel * dt;
        ship.vy += Math.sin(ship.angle) * accel * dt;
        ship.thrusting = thrust > 0;
        if (thrust > 0) burnFuel(dt);
      } else {
        ship.thrusting = false;
      }
    }

    // Drift: the ship keeps what the thrust gave it, eased by a whisper of drag.
    const drag = Math.max(0, 1 - SHIP.drag * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;

    // The chart has edges: bounce softly off them.
    if (ship.x < -WORLD.half) { ship.x = -WORLD.half; ship.vx = Math.abs(ship.vx) * 0.5; }
    if (ship.x > WORLD.half) { ship.x = WORLD.half; ship.vx = -Math.abs(ship.vx) * 0.5; }
    if (ship.y < -WORLD.half) { ship.y = -WORLD.half; ship.vy = Math.abs(ship.vy) * 0.5; }
    if (ship.y > WORLD.half) { ship.y = WORLD.half; ship.vy = -Math.abs(ship.vy) * 0.5; }

    // Manual scan: E starts a scan; it runs on while the ship stays in range.
    if (actions & 4) {
      const near = nearestSite(SCAN.range);
      if (near && near.resource && !near.scanned && near.scanProgress <= 0) {
        near.scanProgress = 0.001;
        state.message = `Scanning ${near.name}… hold position.`;
        state.messageTtl = 2;
      }
    }
    if (actions & 8) {
      const near = nearestSite(COLLECT.range);
      if (near && near.scanned && !near.collected && near.resource) events |= collectTick(near);
    }
    const scanning = state.sites.find((s) => s.scanProgress > 0 && !s.scanned);
    if (scanning) {
      const d = dist(ship.x, ship.y, scanning.x, scanning.y) - scanning.radius;
      if (d <= SCAN.range) events |= scanTick(dt, scanning);
      else scanning.scanProgress = 0;
    }

    // Rescue beacon: a way home when the tanks run dry.
    if (actions & 16) {
      if (state.credits >= RESCUE_COST) {
        state.credits -= RESCUE_COST;
        ship.fuel = RESCUE_FUEL;
        addLog(LOG.rescue);
      } else {
        ship.hull = Math.max(1, ship.hull - 15);
        ship.fuel = RESCUE_FUEL;
        addLog(LOG.rescueHull);
      }
      state.message = 'Rescue beacon answered — fuel restored.';
      state.messageTtl = 4;
    }

    // Refuel at Harbor Station or the Fuel Cache, free and slow, while docked close.
    const dock = state.sites.find((s) => (s.kind === 'station' || s.kind === 'depot')
      && dist(ship.x, ship.y, s.x, s.y) - s.radius <= REFUEL.range);
    if (dock && ship.fuel < SHIP.fuelMax) {
      ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + REFUEL.rate * dt);
      if (ship.fuel >= SHIP.fuelMax && !state.refuelNote) {
        state.refuelNote = true;
        addLog(LOG.refuel);
        events |= EVENT_REFUEL;
      }
    } else if (!dock) {
      state.refuelNote = false;
    }

    // The belt: a rock hit costs hull and throws the ship sideways. A hit leaves a
    // second of grace, so one cluster does not shred the hull in a single pass.
    for (const rock of state.belt) {
      const d = dist(ship.x, ship.y, rock.x, rock.y);
      if (d < rock.r + SHIP.radius && state.time - state.lastHitAt >= 1) {
        state.lastHitAt = state.time;
        ship.hull = Math.max(0, ship.hull - 5);
        const push = Math.atan2(ship.y - rock.y, ship.x - rock.x);
        ship.vx += Math.cos(push) * 260;
        ship.vy += Math.sin(push) * 260;
        ship.x = rock.x + Math.cos(push) * (rock.r + SHIP.radius + 2);
        ship.y = rock.y + Math.sin(push) * (rock.r + SHIP.radius + 2);
        state.message = 'Hull strike! Asteroid impact — hull -5.';
        state.messageTtl = 3;
        events |= EVENT_ALARM;
        break;
      }
    }

    // The flare: too close to Solara Prime burns the hull.
    const starD = Math.hypot(ship.x, ship.y);
    if (starD < WORLD.flareRadius) {
      ship.hull = Math.max(0, ship.hull - 2 * dt);
      if (!state.flareWarned) {
        state.flareWarned = true;
        if (state.time - state.lastFlareLogAt > 25) {
          state.lastFlareLogAt = state.time;
          addLog(LOG.flare);
        }
        events |= EVENT_ALARM;
      }
      state.message = 'SOLAR FLARE — pull away from the star!';
      state.messageTtl = 1;
    } else {
      state.flareWarned = false;
    }
    if (ship.hull <= 30 && !state.hullWarned) {
      state.hullWarned = true;
      addLog(LOG.hullLow);
    }
    if (ship.hull > 35) state.hullWarned = false;

    // Filing the survey: all six sites found, back at Harbor Station.
    const harbor = siteById('harbor');
    if (allSurveyed() && dist(ship.x, ship.y, harbor.x, harbor.y) - harbor.radius <= REFUEL.range) {
      const bonus = Math.max(0, Math.round(600 - state.time * 0.5));
      state.credits += bonus;
      state.finalCredits = state.credits;
      state.finalTime = state.time;
      state.complete = true;
      addLog(LOG.complete(state.credits));
      return events | EVENT_COMPLETE;
    }

    if (ship.hull <= 0) {
      state.failed = true;
      state.finalCredits = state.credits;
      state.finalTime = state.time;
      return events | EVENT_FAILED;
    }
    return events;
  }
}
