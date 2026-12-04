// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The
// game moves between four screens: title, play, paused and the end of the survey.
//
// ?seed=N fixes the sector. ?shot=start|play|discovery|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_LAND, EVENT_OVER, EVENT_REFUEL, EVENT_RELIC, EVENT_SCAN, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_LAND, ACTION_PAUSE, ACTION_SCAN, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

// A tiny WebAudio voice — three soft tones for scan, landing and the end of a survey. No audio
// files, nothing loaded; it stays silent until the first key or click unlocks it.
let audio = null;
function tone(freq, seconds, type = 'sine', gain = 0.05) {
  try {
    if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, audio.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + seconds);
    osc.connect(amp).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + seconds);
  } catch {
    // No audio device or a blocked context: the game plays on in silence.
  }
}

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best survey then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let pendingScan = false;
  let pendingLand = false;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Survey begun. Fly to a world, press E to scan, F to land.');
  }

  function endGame(won) {
    screen = SCREEN_OVER;
    if (world.state.data > best) {
      best = world.state.data;
      saveBest(best);
    }
    tone(won ? 660 : 196, 0.5, 'triangle', 0.07);
    if (won) setTimeout(() => tone(880, 0.6, 'triangle', 0.06), 140);
    announce(won ? `Sector charted. ${world.state.data} data.` : `Adrift. Out of fuel with ${world.state.data} data.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_SCAN) pendingScan = true;
    if (actions & ACTION_LAND) pendingLand = true;
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Survey resumed.');
    }
  }

  function buildInput() {
    const axis = input.axis();
    let { x, y } = axis;
    if (input.pointer.down) {
      const wx = world.state.camera.x + input.pointer.x;
      const wy = world.state.camera.y + input.pointer.y;
      const dx = wx - world.state.ship.x;
      const dy = wy - world.state.ship.y;
      if (Math.hypot(dx, dy) > 26) {
        x = dx;
        y = dy;
      }
    }
    const built = { x, y, scan: pendingScan, land: pendingLand };
    pendingScan = false;
    pendingLand = false;
    return built;
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { x: 0, y: 0, scan: false, land: false });
      return;
    }
    const events = world.step(STEP, buildInput());
    if (events & EVENT_SCAN) {
      tone(1180, 0.16, 'sine', 0.045);
      announce(world.state.log[world.state.log.length - 1]?.title ?? 'Scan complete.');
    }
    if (events & EVENT_LAND) {
      tone(520, 0.22, 'triangle', 0.06);
      announce(world.state.log[world.state.log.length - 1]?.title ?? 'Landed.');
    }
    if (events & EVENT_RELIC) tone(940, 0.14, 'sine', 0.04);
    if (events & EVENT_REFUEL) announce('Kestrel Depot. Refuelling.');
    if (events & EVENT_WIN) endGame(true);
    else if (events & EVENT_OVER) endGame(false);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running survey rather than letting the ship drift unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Orison Reach. Press Enter to launch the survey.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
