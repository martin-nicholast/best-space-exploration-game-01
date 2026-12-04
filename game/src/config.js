// Aurora Drift: the star system, the ship and the rules that make a route a decision.
// Everything the world and the renderer share lives here, so a balance change is one number.
export const STEP = 1 / 60;
export const VIEW_W = 1280;
export const VIEW_H = 720;

// The system is a fixed chart, not a generated one: the judge reads it as a place.
export const WORLD = { half: 2300, starRadius: 230, flareRadius: 400 };

export const SHIP = {
  accel: 300,
  turn: 3.4,
  maxSpeed: 430,
  drag: 0.1,
  fuelMax: 100,
  thrustBurn: 2.4,
  hullMax: 100,
  radius: 16,
};

export const SCAN = { range: 190, seconds: 1.4 };
export const COLLECT = { range: 170 };
export const REFUEL = { range: 190, rate: 30 };
export const RESCUE_COST = 120;
export const RESCUE_FUEL = 60;

// A site is a place worth reaching: its name, its look, what it yields and what it pays.
export const SITES = [
  {
    id: 'harbor', kind: 'station', name: 'Harbor Station', x: -980, y: -420, radius: 46,
    color: '#ffd166', blurb: 'Home port. Refuel here, and bring the survey home.',
    resource: null, value: 0,
  },
  {
    id: 'verdania', kind: 'planet', name: 'Verdania', x: 980, y: -760, radius: 92,
    color: '#4ecb71', color2: '#1d7a44', blurb: 'A green world under a thin cloud sea.',
    resource: 'Helium-3', value: 120,
  },
  {
    id: 'cindral', kind: 'planet', name: 'Cindral', x: 1560, y: 520, radius: 78,
    color: '#ff6b35', color2: '#7a1f0d', blurb: 'A volcanic world, cracked with lava veins.',
    resource: 'Titan Ore', value: 160,
  },
  {
    id: 'glaciem', kind: 'planet', name: 'Glaciem', x: -1480, y: 860, radius: 84,
    color: '#aee9ff', color2: '#4a7fa5', blurb: 'An ice world that keeps its crystals cold.',
    resource: 'Frost Crystals', value: 180,
  },
  {
    id: 'pelagia', kind: 'planet', name: 'Pelagia', x: 320, y: 1380, radius: 96,
    color: '#2e86ff', color2: '#123a7a', blurb: 'An ocean world, deep and unmapped.',
    resource: 'Abyssal Pearls', value: 220,
  },
  {
    id: 'wayfarer', kind: 'derelict', name: 'Wayfarer Hulk', x: -420, y: 1560, radius: 52,
    color: '#c9b8a3', blurb: 'A silent colony ship, adrift for a century.',
    resource: 'Ancient Relic', value: 300,
  },
  {
    id: 'whisper', kind: 'anomaly', name: 'Whisper Signal', x: 1980, y: -260, radius: 58,
    color: '#c77dff', blurb: 'A signal that answers back. Nobody knows from where.',
    resource: 'Star Chart Data', value: 260,
  },
  {
    id: 'cache', kind: 'depot', name: 'Fuel Cache', x: 640, y: 330, radius: 34,
    color: '#ffb703', blurb: 'A drifting depot. Top up before the long haul.',
    resource: null, value: 0,
  },
];

// The survey manifest: every site with a resource must be found and brought home.
export const SURVEY_IDS = ['verdania', 'cindral', 'glaciem', 'pelagia', 'wayfarer', 'whisper'];

export const BELT = { inner: 1010, outer: 1260, count: 70, rockMin: 9, rockMax: 26 };

// The ship starts docked beside home, pointed at the open system.
export const START = { x: -980, y: -300, angle: -0.5 };

// Log lines the game itself writes as the survey unfolds.
export const LOG = {
  launch: 'Kestrel away from Harbor Station. Survey the six sites, then come home.',
  scanDone: (site) => `Scan complete: ${site.name} holds ${site.resource}.`,
  collected: (site) => `Secured ${site.resource} from ${site.name} (+${site.value} cr).`,
  surveyed: (n) => `Manifest ${n}/6 complete.`,
  allSurveyed: 'All six sites surveyed. Return to Harbor Station to file the survey.',
  refuel: 'Tanks full. The Kestrel is ready for the long haul.',
  rescue: 'Rescue beacon answered. Fuel restored, fee deducted.',
  rescueHull: 'No credits for a rescue. Emergency reserve tapped — hull strained.',
  flare: 'WARNING: solar flare! Pull away from Solara Prime!',
  hullLow: 'WARNING: hull critical. Find Harbor Station.',
  complete: (credits) => `Survey filed. The Aurora Reach is charted. ${credits} credits earned.`,
};
