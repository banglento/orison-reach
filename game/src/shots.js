// The screenshot scenes behind ?shot=start|play|discovery|end. Each one flies the real rules
// forward from a fresh sector with a simple autopilot — steer at the nearest unvisited world,
// brake on approach, scan, then set down — so every frame is a moment a real survey could
// reach, and the same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_LAND, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** One autopilot step toward a point: burn toward it when far, brake when close. */
function pilotInput(state, tx, ty) {
  const ship = state.ship;
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const dist = Math.hypot(dx, dy);
  const speed = Math.hypot(ship.vx, ship.vy);
  let x = 0;
  let y = 0;
  if (dist > 110) {
    // Coast when already moving the right way at cruise speed: burning the whole way across
    // the sector is how the first staged survey ran its tanks dry in half a minute.
    const toward = speed > 0 ? (ship.vx * dx + ship.vy * dy) / (speed * dist) : 0;
    if (speed < 165 || toward < 0.86) {
      x = dx / dist;
      y = dy / dist;
    }
  } else if (speed > 38) {
    x = -ship.vx / (speed || 1);
    y = -ship.vy / (speed || 1);
  } else if (dist > 16) {
    x = dx / (dist || 1);
    y = dy / (dist || 1);
  }
  return { x, y, scan: false, land: false };
}

function nearestUnlanded(state) {
  let best = null;
  let bestDist = Infinity;
  for (const p of state.planets) {
    if (p.landed) continue;
    const d = Math.hypot(p.x - state.ship.x, p.y - state.ship.y);
    if (d < bestDist) { bestDist = d; best = p; }
  }
  return best;
}

/** Fly to the depot and sit in its radius until the tanks are nearly full. */
function refuel(world, seconds) {
  const limit = Math.floor(seconds / STEP);
  for (let i = 0; i < limit; i += 1) {
    const input = pilotInput(world.state, world.state.depot.x, world.state.depot.y);
    world.step(STEP, input);
    if (world.state.fuel > 92 && Math.hypot(world.state.ship.x - world.state.depot.x, world.state.ship.y - world.state.depot.y) < 60) break;
  }
}

/** Visit one world: approach, scan inside range, brake onto the surface and land. */
function visit(world, planet, seconds) {
  const limit = Math.floor(seconds / STEP);
  for (let i = 0; i < limit; i += 1) {
    const state = world.state;
    const input = pilotInput(state, planet.x, planet.y);
    const near = state.nearest;
    if (near && near.planet === planet) {
      if (!planet.scanned && near.dist <= 130) input.scan = true;
      const speed = Math.hypot(state.ship.vx, state.ship.vy);
      if (planet.scanned && !planet.landed && near.dist <= 26 && speed <= 80) input.land = true;
    }
    const events = world.step(STEP, input);
    if (events & EVENT_LAND) return true;
    if (state.over) return false;
  }
  return planet.landed;
}

/** Fly a full survey: world after world, topping up at the depot whenever the tanks dip. */
function survey(world, maxWorlds, secondsPerWorld) {
  let landed = 0;
  while (landed < maxWorlds && !world.state.over) {
    const planet = nearestUnlanded(world.state);
    if (!planet) break;
    if (world.state.fuel < 46) refuel(world, 60);
    if (visit(world, planet, secondsPerWorld)) landed += 1;
    else break;
  }
  return landed;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best score.
 * start: the title over a fresh sector. play: two worlds logged, mid-flight to a third.
 * discovery: the moment of a first landing, particles still in the air. end: a won survey.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    survey(world, 2, 90);
    const planet = nearestUnlanded(world.state);
    if (planet) {
      // Caught mid-burn toward the next world, thruster lit, log full behind us.
      for (let i = 0; i < Math.floor(2.6 / STEP); i += 1) {
        world.step(STEP, pilotInput(world.state, planet.x, planet.y));
      }
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'discovery') {
    const planet = nearestUnlanded(world.state);
    if (planet) visit(world, planet, 90);
    // A breath after touchdown: the discovery burst is still hanging over the site.
    for (let i = 0; i < 10; i += 1) world.step(STEP, { x: 0, y: 0, scan: false, land: false });
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    survey(world, 9, 120);
    if (!world.state.won) {
      // Whatever happened out there, hold on the end screen the run produced.
      world.state.over = true;
    }
    return { screen: SCREEN_OVER, best: world.state.data };
  }
  // start: drift a few quiet seconds so the starfield settles, then the title.
  for (let i = 0; i < Math.floor(3 / STEP); i += 1) world.step(STEP, { x: 0, y: 0, scan: false, land: false });
  return { screen: SCREEN_TITLE, best: 0 };
}
