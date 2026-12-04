// ORISON REACH — every tuning number and colour in one place. The view is a fixed 1280x720
// logical area; the sector itself is much larger and the camera follows the ship through it.

export const VIEW = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The whole charted sector, in world units. The ship starts beside the depot, near its heart. */
export const SECTOR = { width: 3000, height: 2000 };

export const SHIP = {
  radius: 13,
  accel: 300,
  damping: 0.55,
  maxSpeed: 265,
  startX: 1500,
  startY: 1060,
};

export const FUEL = {
  max: 100,
  start: 100,
  thrustPerSecond: 2.6,
  scanCost: 2,
  depotRate: 30,
  depotRadius: 92,
};

/** Survey data needed to chart the sector and win. */
export const DATA_GOAL = 150;

export const SCAN_RANGE = 150;
export const LAND_RANGE = 30;
export const LAND_MAX_SPEED = 95;

export const PALETTE = {
  space: '#04060f',
  panel: 'rgba(8, 16, 30, 0.82)',
  panelEdge: 'rgba(110, 231, 255, 0.45)',
  text: '#eaf6ff',
  muted: '#9db8cc',
  accent: '#6ee7ff',
  amber: '#ffc857',
  good: '#7dffb0',
  bad: '#ff7d6e',
  fuel: '#ffb347',
};

export const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';

export const BEST_KEY = 'orison-reach.best';
