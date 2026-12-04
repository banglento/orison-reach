// ORISON REACH — the sector and everything in it. Nine strange worlds, one fuel depot and a
// scatter of drifting relics wait in a 3000x2000 sector. The ship burns fuel to fly; scanning a
// world costs a little, landing on it pays survey data (and sometimes volatile fuel). Reach
// DATA_GOAL data to chart the sector and win; run dry and the ship drifts, lost.
import { DATA_GOAL, FUEL, LAND_MAX_SPEED, LAND_RANGE, SCAN_RANGE, SECTOR, SHIP, VIEW } from './config.js';
import { randomRange } from './random.js';

export const EVENT_SCAN = 1;
export const EVENT_LAND = 2;
export const EVENT_WIN = 4;
export const EVENT_OVER = 8;
export const EVENT_RELIC = 16;
export const EVENT_REFUEL = 32;

// name, x, y, radius, kind, light colour, dark colour, ring?
const WORLD_DEFS = [
  ['Vespera', 420, 380, 74, 'ocean', '#7fd4ff', '#144a7a', false],
  ['Khaldun Prime', 1050, 250, 62, 'desert', '#ffd98a', '#8a5a1d', false],
  ["Ione's Tear", 2050, 330, 58, 'ice', '#e8fbff', '#5d87a8', false],
  ['Brass Hollow', 2620, 620, 84, 'ringed', '#f4b183', '#6e3a1e', true],
  ['Ostara Veil', 560, 980, 66, 'jungle', '#9dffb0', '#1d5c33', false],
  ['Murmur', 2380, 1180, 54, 'crystal', '#e3b3ff', '#4b256e', false],
  ['Tessellate', 900, 1560, 70, 'barren', '#cfd6dd', '#4c565f', false],
  ['Yara Minor', 1680, 1690, 60, 'volcanic', '#ffab7a', '#7a2413', false],
  ['Cold Anvil', 2720, 1700, 68, 'ice', '#cfeaff', '#33506e', false],
];

const TEASERS = {
  ocean: 'a warm ocean world, cloud bands turning slowly',
  desert: 'a dune sea under a white sun, ruins half-buried',
  ice: 'a frozen shell with something dark beneath the ice',
  ringed: 'a ringed giant with a solid, walkable shepherd moon',
  jungle: 'a green world breathing fog, canopy unbroken',
  crystal: 'a small world of violet crystal spires, still growing',
  barren: 'a grey world scored by perfectly straight canyons',
  volcanic: 'a young world, lava rivers stitching black plains',
};

const SITES = [
  ['Shattered Obelisk Fields', 'Nine stone markers lean over a plaza older than every chart we carry. Their shadows still point at Orison.'],
  ['The Listening Dunes', 'The sand carries a repeating pulse, three beats and a pause. It answers when the wind drops.'],
  ['Glassroot Forest', 'Trees of living glass ring like bells in the breeze and root straight through bedrock.'],
  ['Subglacial Vault', 'Under two kilometres of ice, a chamber stays at room temperature. Something maintained it.'],
  ['Ashen Amphitheatre', 'A natural bowl of black glass, acoustics perfect. Scorch marks form a seating plan.'],
  ['The Tide Engine', 'Stone gears the size of houses turn with the tide, grinding nothing, counting something.'],
  ['Mirror Flats', 'A salt pan so flat our lander saw its own reflection from orbit. Instruments refuse to date it.'],
  ['Choir Caves', 'Wind through crystal caves makes chords. The crew hummed along before they noticed.'],
  ['Ember Orchards', 'Trees that store lightning and fruit that glows for a week after picking. Samples secured.'],
  ['The Straight Canyons', 'Canyons cut ruler-straight for 400 kilometres. Erosion does not draw lines like these.'],
  ['Frost Cathedral', 'Ice arches forty metres high, grown around a skeleton nobody can identify.'],
  ['Signal Garden', 'Metal flowers track the ship as it passes. They were already facing us when we landed.'],
];

const RELIC_NOTES = [
  'a brass astrolabe, still warm, its needle pointing at the ship',
  'a seed vault capsule, labels written in mirror script',
  'a navigation buoy blinking a prime-number pattern',
  'a frozen bouquet of flowers that do not grow anywhere known',
];

export function createWorld(random) {
  const state = {
    time: 0,
    ship: { x: SHIP.startX, y: SHIP.startY, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false },
    camera: { x: SHIP.startX - VIEW.width / 2, y: SHIP.startY - VIEW.height / 2 },
    fuel: FUEL.start,
    data: 0,
    discoveries: 0,
    planets: [],
    relics: [],
    depot: { x: 1500, y: 920, name: 'Kestrel Depot' },
    log: [],
    nearest: null,
    nearDepot: false,
    refuelNoteAt: -99,
    pulse: null,
    bursts: [],
    won: false,
    over: false,
  };

  function addLog(title, body) {
    state.log.push({ title, body, at: state.time });
    if (state.log.length > 40) state.log.shift();
  }

  function reset() {
    state.time = 0;
    state.ship.x = SHIP.startX;
    state.ship.y = SHIP.startY;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.ship.angle = -Math.PI / 2;
    state.ship.thrusting = false;
    state.fuel = FUEL.start;
    state.data = 0;
    state.discoveries = 0;
    state.won = false;
    state.over = false;
    state.log = [];
    state.pulse = null;
    state.bursts = [];
    state.refuelNoteAt = -99;
    state.planets = WORLD_DEFS.map((def, index) => {
      const site = SITES[(index * 5 + Math.floor(random() * 3)) % SITES.length];
      return {
        name: def[0], x: def[1], y: def[2], r: def[3], kind: def[4],
        light: def[5], dark: def[6], ring: def[7],
        scanned: false, landed: false,
        site: site[0], finding: site[1],
        dataValue: 16 + Math.floor(random() * 13),
        fuelValue: def[4] === 'ice' || def[4] === 'volcanic' ? 14 + Math.floor(random() * 8) : 0,
        spin: random() * Math.PI * 2,
      };
    });
    state.relics = [];
    for (let i = 0; i < 6; i += 1) {
      state.relics.push({
        x: 260 + random() * (SECTOR.width - 520),
        y: 220 + random() * (SECTOR.height - 440),
        taken: false,
        note: RELIC_NOTES[i % RELIC_NOTES.length],
        value: 6,
      });
    }
    addLog('SURVEY BEGUN', `Chart the Orison sector: gather ${DATA_GOAL} data from its nine worlds before the tanks run dry. Kestrel Depot refuels.`);
    updateCamera();
  }

  function updateCamera() {
    state.camera.x = Math.min(SECTOR.width - VIEW.width, Math.max(0, state.ship.x - VIEW.width / 2));
    state.camera.y = Math.min(SECTOR.height - VIEW.height, Math.max(0, state.ship.y - VIEW.height / 2));
  }

  function nearestPlanet() {
    let best = null;
    let bestDist = Infinity;
    for (const p of state.planets) {
      const d = Math.hypot(p.x - state.ship.x, p.y - state.ship.y) - p.r;
      if (d < bestDist) { bestDist = d; best = p; }
    }
    return { planet: best, dist: bestDist };
  }

  function burst(x, y, colour, count) {
    for (let i = 0; i < count; i += 1) {
      const a = random() * Math.PI * 2;
      const s = randomRange(random, 30, 140);
      state.bursts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.9, colour });
    }
    if (state.bursts.length > 240) state.bursts.splice(0, state.bursts.length - 240);
  }

  /** Advance one fixed step. `input` is {x, y, scan, land}; returns EVENT_* flags. */
  function step(dt, input) {
    let events = 0;
    state.time += dt;
    const ship = state.ship;
    if (!state.over) {
      const mag = Math.hypot(input.x, input.y);
      ship.thrusting = mag > 0 && state.fuel > 0;
      if (ship.thrusting) {
        const nx = input.x / (mag || 1);
        const ny = input.y / (mag || 1);
        ship.vx += nx * SHIP.accel * dt;
        ship.vy += ny * SHIP.accel * dt;
        state.fuel = Math.max(0, state.fuel - FUEL.thrustPerSecond * dt);
        ship.angle = Math.atan2(ny, nx);
      } else if (Math.hypot(ship.vx, ship.vy) > 4) {
        ship.angle = Math.atan2(ship.vy, ship.vx);
      }
      const damp = Math.max(0, 1 - SHIP.damping * dt);
      ship.vx *= damp;
      ship.vy *= damp;
      const speed = Math.hypot(ship.vx, ship.vy);
      if (speed > SHIP.maxSpeed) {
        ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
        ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
      }
      ship.x = Math.min(SECTOR.width - 20, Math.max(20, ship.x + ship.vx * dt));
      ship.y = Math.min(SECTOR.height - 20, Math.max(20, ship.y + ship.vy * dt));

      // Gentle collision: worlds are solid; slide to the surface instead of sinking in.
      for (const p of state.planets) {
        const dx = ship.x - p.x;
        const dy = ship.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d < p.r + SHIP.radius && d > 0.01) {
          ship.x = p.x + (dx / d) * (p.r + SHIP.radius);
          ship.y = p.y + (dy / d) * (p.r + SHIP.radius);
          ship.vx *= 0.4;
          ship.vy *= 0.4;
        }
      }

      const near = nearestPlanet();
      state.nearest = near;

      if (input.scan && near.planet && !near.planet.scanned && near.dist <= SCAN_RANGE && state.fuel >= FUEL.scanCost) {
        const p = near.planet;
        p.scanned = true;
        state.fuel -= FUEL.scanCost;
        state.pulse = { x: p.x, y: p.y, r: p.r, at: state.time };
        addLog(`SCAN — ${p.name.toUpperCase()}`, `${TEASERS[p.kind]}. Landing site marked: ${p.site}.`);
        events |= EVENT_SCAN;
      }

      const speedNow = Math.hypot(ship.vx, ship.vy);
      if (input.land && near.planet && near.planet.scanned && !near.planet.landed && near.dist <= LAND_RANGE && speedNow <= LAND_MAX_SPEED) {
        const p = near.planet;
        p.landed = true;
        state.data += p.dataValue;
        state.discoveries += 1;
        let reward = `+${p.dataValue} DATA`;
        if (p.fuelValue > 0) {
          state.fuel = Math.min(FUEL.max, state.fuel + p.fuelValue);
          reward += `, +${p.fuelValue} FUEL siphoned`;
        }
        addLog(`LANDED — ${p.name.toUpperCase()}`, `${p.site}: ${p.finding} (${reward}.)`);
        burst(p.x, p.y - p.r, p.light, 26);
        events |= EVENT_LAND;
        if (state.data >= DATA_GOAL) {
          state.won = true;
          state.over = true;
          addLog('SECTOR CHARTED', 'The Orison survey is complete. Every world has a name, a site and a story now.');
          events |= EVENT_WIN;
        }
      }

      for (const relic of state.relics) {
        if (!relic.taken && Math.hypot(relic.x - ship.x, relic.y - ship.y) < 30) {
          relic.taken = true;
          state.data += relic.value;
          addLog('RELIC RECOVERED', `Drifting salvage: ${relic.note}. (+${relic.value} DATA.)`);
          burst(relic.x, relic.y, '#ffc857', 16);
          events |= EVENT_RELIC;
          if (state.data >= DATA_GOAL && !state.over) {
            state.won = true;
            state.over = true;
            events |= EVENT_WIN;
          }
        }
      }

      const depotDist = Math.hypot(state.depot.x - ship.x, state.depot.y - ship.y);
      state.nearDepot = depotDist < FUEL.depotRadius;
      if (state.nearDepot && state.fuel < FUEL.max) {
        state.fuel = Math.min(FUEL.max, state.fuel + FUEL.depotRate * dt);
        if (state.time - state.refuelNoteAt > 20) {
          state.refuelNoteAt = state.time;
          addLog('KESTREL DEPOT', 'Docking clamps on. Tanks topping up — the depot keeper waves you off the meter.');
          events |= EVENT_REFUEL;
        }
      }

      if (state.fuel <= 0 && !state.over) {
        state.over = true;
        addLog('ADRIFT', 'The tanks are dry. The ship keeps its momentum and loses its mission.');
        events |= EVENT_OVER;
      }
    }
    if (state.pulse && state.time - state.pulse.at > 1.4) state.pulse = null;
    for (let i = state.bursts.length - 1; i >= 0; i -= 1) {
      const b = state.bursts[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0) state.bursts.splice(i, 1);
    }
    updateCamera();
    return events;
  }

  reset();
  return { state, reset, step };
}
