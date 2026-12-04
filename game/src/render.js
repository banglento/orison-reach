// ORISON REACH — everything the player sees: a nebula sector with parallax starfields, nine
// hand-painted gradient worlds, the little survey ship with its thruster lit, and a clean
// instrument HUD — fuel and data as big figures, a sector minimap, and the rolling survey log
// the whole expedition is judged by.
import { DATA_GOAL, FUEL, LAND_MAX_SPEED, LAND_RANGE, PALETTE, SCAN_RANGE, SECTOR, VIEW } from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

// Fixed scenery, generated once from its own seed so it never changes between frames.
const sceneryRandom = createRandom(20261204);
const NEBULAE = [];
const NEBULA_COLOURS = ['#173a6e', '#3b1d5e', '#0d4d4a', '#5e2144', '#274b73'];
for (let i = 0; i < 16; i += 1) {
  NEBULAE.push({
    x: sceneryRandom() * SECTOR.width,
    y: sceneryRandom() * SECTOR.height,
    r: 260 + sceneryRandom() * 420,
    colour: NEBULA_COLOURS[i % NEBULA_COLOURS.length],
  });
}
const STAR_LAYERS = [0.15, 0.35, 0.6].map((factor, layer) => {
  const stars = [];
  for (let i = 0; i < 170; i += 1) {
    stars.push({ x: sceneryRandom() * VIEW.width * 1.4, y: sceneryRandom() * VIEW.height * 1.4, s: 0.7 + layer * 0.7 + sceneryRandom() * 1.3, tw: sceneryRandom() * Math.PI * 2 });
  }
  return { factor, stars };
});

function wrap(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line === '' ? word : `${line} ${word}`;
    if (ctx.measureText(trial).width > maxWidth && line !== '') {
      lines.push(line);
      line = word;
    } else line = trial;
  }
  if (line !== '') lines.push(line);
  return lines;
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function drawStars(state) {
    for (const layer of STAR_LAYERS) {
      for (const star of layer.stars) {
        const spanX = VIEW.width * 1.4;
        const spanY = VIEW.height * 1.4;
        let x = (star.x - state.camera.x * layer.factor) % spanX;
        let y = (star.y - state.camera.y * layer.factor) % spanY;
        if (x < 0) x += spanX;
        if (y < 0) y += spanY;
        x -= VIEW.width * 0.2;
        y -= VIEW.height * 0.2;
        const twinkle = 0.65 + 0.35 * Math.sin(state.time * 1.7 + star.tw);
        ctx.globalAlpha = twinkle * (0.35 + layer.factor * 0.8);
        ctx.fillStyle = '#dfeeff';
        ctx.fillRect(x, y, star.s, star.s);
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawPlanet(p, state) {
    const x = p.x - state.camera.x;
    const y = p.y - state.camera.y;
    if (x < -p.r - 90 || y < -p.r - 90 || x > VIEW.width + p.r + 90 || y > VIEW.height + p.r + 90) return;
    // Atmosphere glow.
    const glow = ctx.createRadialGradient(x, y, p.r * 0.7, x, y, p.r * 1.55);
    glow.addColorStop(0, `${p.light}55`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, p.r * 1.55, 0, Math.PI * 2);
    ctx.fill();
    if (p.ring) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.32);
      ctx.scale(1, 0.34);
      ctx.strokeStyle = 'rgba(244, 200, 150, 0.75)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(0, 0, p.r * 1.45, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    const body = ctx.createRadialGradient(x - p.r * 0.4, y - p.r * 0.45, p.r * 0.15, x, y, p.r * 1.05);
    body.addColorStop(0, p.light);
    body.addColorStop(0.55, p.dark);
    body.addColorStop(1, '#060a18');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(x, y, p.r, 0, Math.PI * 2);
    ctx.fill();
    // Turning surface bands.
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, p.r, 0, Math.PI * 2);
    ctx.clip();
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 3; i += 1) {
      const by = y - p.r * 0.5 + i * p.r * 0.45 + Math.sin(state.time * 0.05 + p.spin + i) * 3;
      ctx.beginPath();
      ctx.ellipse(x, by, p.r * 0.95, p.r * 0.13, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    if (p.scanned && !p.landed) {
      ctx.strokeStyle = PALETTE.amber;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([8, 7]);
      ctx.beginPath();
      ctx.arc(x, y, p.r + 12 + Math.sin(state.time * 3) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (p.landed) {
      ctx.fillStyle = PALETTE.good;
      ctx.font = 'bold 20px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('✓', x + p.r * 0.62, y - p.r * 0.62);
    }
    // Name plate.
    ctx.font = '600 17px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    const label = p.name.toUpperCase();
    const w = ctx.measureText(label).width + 22;
    ctx.fillStyle = 'rgba(4, 10, 20, 0.72)';
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y + p.r + 14, w, 26, 6);
    ctx.fill();
    ctx.fillStyle = p.landed ? PALETTE.good : PALETTE.text;
    ctx.fillText(label, x, y + p.r + 33);
    if (p.scanned && !p.landed) {
      ctx.font = '13px "Segoe UI", sans-serif';
      ctx.fillStyle = PALETTE.amber;
      ctx.fillText(`site: ${p.site} · ${p.dataValue} data`, x, y + p.r + 56);
    }
  }

  function drawDepot(state) {
    const x = state.depot.x - state.camera.x;
    const y = state.depot.y - state.camera.y;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(state.time * 0.12);
    ctx.strokeStyle = PALETTE.amber;
    ctx.lineWidth = 3;
    ctx.strokeRect(-26, -26, 52, 52);
    ctx.rotate(-state.time * 0.24);
    ctx.strokeStyle = 'rgba(255, 200, 87, 0.55)';
    ctx.strokeRect(-17, -17, 34, 34);
    ctx.restore();
    ctx.fillStyle = PALETTE.amber;
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '600 15px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(4, 10, 20, 0.72)';
    const label = 'KESTREL DEPOT · FUEL';
    const w = ctx.measureText(label).width + 20;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y + 36, w, 24, 6);
    ctx.fill();
    ctx.fillStyle = PALETTE.amber;
    ctx.fillText(label, x, y + 53);
  }

  function drawShip(state) {
    const ship = state.ship;
    const x = ship.x - state.camera.x;
    const y = ship.y - state.camera.y;
    ctx.save();
    ctx.translate(x, y);
    // Soft engine glow under the hull.
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 44);
    glow.addColorStop(0, 'rgba(110, 231, 255, 0.35)');
    glow.addColorStop(1, 'rgba(110, 231, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(ship.angle);
    if (ship.thrusting) {
      const flame = 16 + Math.sin(state.time * 41) * 5 + Math.random() * 3;
      const grad = ctx.createLinearGradient(-12, 0, -12 - flame, 0);
      grad.addColorStop(0, '#ffe9a8');
      grad.addColorStop(0.4, '#ff9d4d');
      grad.addColorStop(1, 'rgba(255, 90, 40, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-11, -5);
      ctx.lineTo(-12 - flame, 0);
      ctx.lineTo(-11, 5);
      ctx.closePath();
      ctx.fill();
    }
    const hull = ctx.createLinearGradient(0, -11, 0, 11);
    hull.addColorStop(0, '#f4fbff');
    hull.addColorStop(0.5, '#9fd8ef');
    hull.addColorStop(1, '#3d7ea6');
    ctx.fillStyle = hull;
    ctx.beginPath();
    ctx.moveTo(19, 0);
    ctx.lineTo(-7, -8);
    ctx.lineTo(-14, -15);
    ctx.lineTo(-11, -3);
    ctx.lineTo(-13, 0);
    ctx.lineTo(-11, 3);
    ctx.lineTo(-14, 15);
    ctx.lineTo(-7, 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0b2f4a';
    ctx.beginPath();
    ctx.arc(5, 0, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawWorld(state) {
    ctx.fillStyle = PALETTE.space;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    for (const neb of NEBULAE) {
      const x = neb.x - state.camera.x;
      const y = neb.y - state.camera.y;
      if (x < -neb.r || y < -neb.r || x > VIEW.width + neb.r || y > VIEW.height + neb.r) continue;
      const g = ctx.createRadialGradient(x, y, 0, x, y, neb.r);
      g.addColorStop(0, `${neb.colour}66`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - neb.r, y - neb.r, neb.r * 2, neb.r * 2);
    }
    drawStars(state);
    // Sector boundary.
    ctx.strokeStyle = 'rgba(110, 231, 255, 0.25)';
    ctx.lineWidth = 2;
    ctx.strokeRect(-state.camera.x, -state.camera.y, SECTOR.width, SECTOR.height);
    for (const relic of state.relics) {
      if (relic.taken) continue;
      const x = relic.x - state.camera.x;
      const y = relic.y - state.camera.y;
      if (x < -30 || y < -30 || x > VIEW.width + 30 || y > VIEW.height + 30) continue;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(state.time * 0.9);
      ctx.fillStyle = PALETTE.amber;
      ctx.shadowColor = PALETTE.amber;
      ctx.shadowBlur = 12;
      ctx.fillRect(-6, -6, 12, 12);
      ctx.restore();
    }
    drawDepot(state);
    for (const p of state.planets) drawPlanet(p, state);
    if (state.pulse) {
      const age = state.time - state.pulse.at;
      const x = state.pulse.x - state.camera.x;
      const y = state.pulse.y - state.camera.y;
      ctx.strokeStyle = `rgba(110, 231, 255, ${Math.max(0, 0.8 - age * 0.55)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, state.pulse.r + age * 130, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (const b of state.bursts) {
      ctx.globalAlpha = Math.max(0, b.life);
      ctx.fillStyle = b.colour;
      ctx.fillRect(b.x - state.camera.x - 2, b.y - state.camera.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;
    drawShip(state);
  }

  function drawHud(state) {
    panel(ctx, 16, 16, 348, 118);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.accent;
    ctx.font = '700 15px "Segoe UI", sans-serif';
    ctx.fillText('ORISON REACH — SURVEY', 34, 42);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '700 25px "Segoe UI", sans-serif';
    const fuelText = `FUEL ${Math.ceil(state.fuel)}`;
    ctx.fillText(fuelText, 34, 76);
    const fuelWidth = ctx.measureText(fuelText).width;
    ctx.font = '600 15px "Segoe UI", sans-serif';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`/ ${FUEL.max}`, 34 + fuelWidth + 8, 76);
    // Fuel bar.
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.roundRect(34, 86, 220, 12, 6);
    ctx.fill();
    ctx.fillStyle = state.fuel < 25 ? PALETTE.bad : PALETTE.fuel;
    ctx.beginPath();
    ctx.roundRect(34, 86, Math.max(6, 220 * (state.fuel / FUEL.max)), 12, 6);
    ctx.fill();
    ctx.font = '700 19px "Segoe UI", sans-serif';
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`DATA ${state.data} / ${DATA_GOAL}`, 34, 122);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '600 15px "Segoe UI", sans-serif';
    ctx.fillText(`WORLDS ${state.discoveries} / ${state.planets.length} · ${formatTime(state.time)}`, 196, 122);

    // Minimap.
    panel(ctx, 1074, 16, 190, 140);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = '700 12px "Segoe UI", sans-serif';
    ctx.fillText('SECTOR MAP', 1090, 36);
    const mx = 1090;
    const my = 46;
    const mw = 158;
    const mh = 96;
    ctx.strokeStyle = 'rgba(110,231,255,0.35)';
    ctx.strokeRect(mx, my, mw, mh);
    for (const p of state.planets) {
      ctx.fillStyle = p.landed ? PALETTE.good : p.light;
      ctx.beginPath();
      ctx.arc(mx + (p.x / SECTOR.width) * mw, my + (p.y / SECTOR.height) * mh, p.landed ? 4 : 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.amber;
    ctx.fillRect(mx + (state.depot.x / SECTOR.width) * mw - 3, my + (state.depot.y / SECTOR.height) * mh - 3, 6, 6);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(mx + (state.ship.x / SECTOR.width) * mw, my + (state.ship.y / SECTOR.height) * mh, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(255,255,255,${0.5 + 0.4 * Math.sin(state.time * 4)})`;
    ctx.beginPath();
    ctx.arc(mx + (state.ship.x / SECTOR.width) * mw, my + (state.ship.y / SECTOR.height) * mh, 6.5, 0, Math.PI * 2);
    ctx.stroke();

    drawLog(state);
    drawPrompt(state);
    ctx.fillStyle = 'rgba(234, 246, 255, 0.55)';
    ctx.font = '13px "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('WASD / arrows fly · hold mouse to steer · E scan · F land · P pause', 18, VIEW.height - 14);
  }

  function drawLog(state) {
    const entries = state.log.slice(-4);
    panel(ctx, 724, 486, 540, 218);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.accent;
    ctx.font = '700 14px "Segoe UI", sans-serif';
    ctx.fillText('SURVEY LOG', 742, 512);
    let y = 538;
    ctx.font = '13.5px "Segoe UI", sans-serif';
    for (let i = 0; i < entries.length; i += 1) {
      const entry = entries[i];
      const fresh = i === entries.length - 1;
      ctx.fillStyle = fresh ? PALETTE.amber : PALETTE.text;
      ctx.font = '700 13.5px "Segoe UI", sans-serif';
      ctx.fillText(entry.title, 742, y);
      ctx.font = '13.5px "Segoe UI", sans-serif';
      ctx.fillStyle = fresh ? PALETTE.text : PALETTE.muted;
      const lines = wrap(ctx, entry.body, 500).slice(0, 2);
      for (const line of lines) {
        y += 17;
        ctx.fillText(line, 742, y);
      }
      y += 26;
      if (y > 690) break;
    }
  }

  function drawPrompt(state) {
    if (state.over) return;
    let text = null;
    let colour = PALETTE.accent;
    const near = state.nearest;
    if (near && near.planet) {
      const p = near.planet;
      const speed = Math.hypot(state.ship.vx, state.ship.vy);
      if (!p.scanned && near.dist <= SCAN_RANGE) {
        text = `E — SCAN ${p.name.toUpperCase()}  (costs ${FUEL.scanCost} fuel)`;
      } else if (p.scanned && !p.landed && near.dist <= LAND_RANGE + 60) {
        if (speed <= LAND_MAX_SPEED && near.dist <= LAND_RANGE) {
          text = `F — LAND AT ${p.site.toUpperCase()}`;
          colour = PALETTE.good;
        } else {
          text = `Slow down and close in to land at ${p.site}  (${Math.round(speed)} / ${LAND_MAX_SPEED})`;
          colour = PALETTE.amber;
        }
      }
    }
    if (state.nearDepot && state.fuel < FUEL.max - 1) {
      text = 'KESTREL DEPOT — REFUELLING…';
      colour = PALETTE.amber;
    }
    if (text === null) return;
    ctx.font = '700 19px "Segoe UI", sans-serif';
    const w = ctx.measureText(text).width + 44;
    ctx.fillStyle = 'rgba(4, 10, 20, 0.85)';
    ctx.strokeStyle = colour;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(VIEW.width / 2 - w / 2, VIEW.height - 64, w, 40, 9);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = colour;
    ctx.textAlign = 'center';
    ctx.fillText(text, VIEW.width / 2, VIEW.height - 37);
  }

  function centreLines(lines, startY, gap) {
    ctx.textAlign = 'center';
    let y = startY;
    for (const line of lines) {
      ctx.font = line.font;
      ctx.fillStyle = line.colour;
      ctx.fillText(line.text, VIEW.width / 2, y);
      y += gap;
    }
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(3, 6, 16, 0.68)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    centreLines([
      { text: 'O R I S O N   R E A C H', font: '800 74px "Segoe UI", sans-serif', colour: PALETTE.text },
      { text: 'A SURVEY OF NINE STRANGE WORLDS', font: '600 21px "Segoe UI", sans-serif', colour: PALETTE.accent },
    ], 218, 44);
    panel(ctx, 340, 300, 600, 208);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = '16.5px "Segoe UI", sans-serif';
    const story = wrap(ctx, `Nine worlds hang in the Orison sector and nobody has ever landed on any of them. Fly the survey ship, scan each world, set down at the marked site and log what you find. Gather ${DATA_GOAL} data to chart the sector — but every burn costs fuel, and only Kestrel Depot gives it back.`, 540);
    let y = 336;
    for (const line of story) {
      ctx.fillText(line, VIEW.width / 2, y);
      y += 24;
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '15px "Segoe UI", sans-serif';
    ctx.fillText('WASD / arrow keys or hold the mouse — fly', VIEW.width / 2, y + 14);
    ctx.fillText('E — scan a world   ·   F — land when close and slow   ·   P — pause', VIEW.width / 2, y + 38);
    ctx.fillStyle = PALETTE.amber;
    ctx.font = '700 24px "Segoe UI", sans-serif';
    ctx.fillText('PRESS ENTER TO LAUNCH', VIEW.width / 2, 580);
    if (best > 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '15px "Segoe UI", sans-serif';
      ctx.fillText(`Best survey so far: ${best} data`, VIEW.width / 2, 616);
    }
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(3, 6, 16, 0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    centreLines([
      { text: state.won ? 'SECTOR CHARTED' : 'ADRIFT', font: '800 66px "Segoe UI", sans-serif', colour: state.won ? PALETTE.good : PALETTE.bad },
      {
        text: state.won
          ? 'The Orison survey is complete — every world named, every site logged.'
          : 'Out of fuel. The ship drifts on, its log unfinished.',
        font: '600 19px "Segoe UI", sans-serif', colour: PALETTE.text,
      },
    ], 232, 46);
    panel(ctx, 390, 320, 500, 150);
    ctx.font = '700 21px "Segoe UI", sans-serif';
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'center';
    ctx.fillText(`DATA ${state.data} / ${DATA_GOAL}`, VIEW.width / 2, 362);
    ctx.fillText(`WORLDS LANDED ${state.discoveries} / ${state.planets.length}`, VIEW.width / 2, 396);
    ctx.font = '600 17px "Segoe UI", sans-serif';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`Survey time ${formatTime(state.time)} · Best ${Math.max(best, state.data)} data`, VIEW.width / 2, 432);
    ctx.fillStyle = PALETTE.amber;
    ctx.font = '700 23px "Segoe UI", sans-serif';
    ctx.fillText('PRESS ENTER TO FLY AGAIN', VIEW.width / 2, 540);
  }

  function draw(state, screen, best) {
    if (canvas.width !== VIEW.width || canvas.height !== VIEW.height) {
      canvas.width = VIEW.width;
      canvas.height = VIEW.height;
    }
    drawWorld(state);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    if (screen === SCREEN_OVER) {
      drawHud(state);
      drawOver(state, best);
    }
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(3, 6, 16, 0.5)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.text;
      ctx.font = '800 48px "Segoe UI", sans-serif';
      ctx.fillText('PAUSED', VIEW.width / 2, 340);
      ctx.font = '600 18px "Segoe UI", sans-serif';
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText('Press P or Enter to resume', VIEW.width / 2, 380);
    }
  }

  return { draw };
}
