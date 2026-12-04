// Everything the eye sees: the starfield, the planets as places, the ship, and the
// interface that fits the fiction — manifest, log, fuel, credits and the star chart.
import { SCAN, SHIP, SURVEY_IDS, VIEW_H, VIEW_W, WORLD } from './config.js';
import { dist } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_DONE = 'done';

const FONT = "'Trebuchet MS', 'Segoe UI', sans-serif";
const MONO = "'Consolas', 'SF Mono', monospace";

function fmtTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function fmtCredits(n) {
  return `${n.toLocaleString('en-US')} cr`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;

  function camera(state) {
    const x = Math.max(-WORLD.half + VIEW_W / 2, Math.min(WORLD.half - VIEW_W / 2, state.ship.x));
    const y = Math.max(-WORLD.half + VIEW_H / 2, Math.min(WORLD.half - VIEW_H / 2, state.ship.y));
    return { x, y };
  }

  function toScreen(cam, wx, wy) {
    return { x: wx - cam.x + VIEW_W / 2, y: wy - cam.y + VIEW_H / 2 };
  }

  function drawBackground(state, cam) {
    const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    g.addColorStop(0, '#050914');
    g.addColorStop(0.6, '#0a1030');
    g.addColorStop(1, '#12082b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Nebula washes, fixed to the world so the chart feels like a place.
    nebula(-1400, -1100, 900, 'rgba(80, 40, 160, 0.20)');
    nebula(1300, 900, 1000, 'rgba(20, 110, 140, 0.18)');
    nebula(300, -1500, 700, 'rgba(160, 40, 90, 0.14)');

    for (const star of state.stars) {
      const p = toScreen(cam, star.x * star.depth + cam.x * (1 - star.depth) * 0.2, star.y * star.depth + cam.y * (1 - star.depth) * 0.2);
      if (p.x < -4 || p.x > VIEW_W + 4 || p.y < -4 || p.y > VIEW_H + 4) continue;
      const tw = 0.55 + 0.45 * Math.sin(state.time * 1.5 + star.twinkle);
      ctx.globalAlpha = tw;
      ctx.fillStyle = '#dfe9ff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function nebula(wx, wy, r, color) {
    const g = ctx.createRadialGradient(wx, wy, 0, wx, wy, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(wx - r, wy - r, r * 2, r * 2);
  }

  function drawStar(cam) {
    const p = toScreen(cam, 0, 0);
    const pulse = 1 + 0.02 * Math.sin(Date.now() / 900);
    const r = WORLD.starRadius * pulse;
    const g = ctx.createRadialGradient(p.x, p.y, r * 0.1, p.x, p.y, r * 2.4);
    g.addColorStop(0, 'rgba(255, 236, 170, 0.95)');
    g.addColorStop(0.25, 'rgba(255, 180, 80, 0.55)');
    g.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 2.4, 0, Math.PI * 2);
    ctx.fill();
    const body = ctx.createRadialGradient(p.x - r * 0.25, p.y - r * 0.25, r * 0.1, p.x, p.y, r);
    body.addColorStop(0, '#fff7d6');
    body.addColorStop(0.6, '#ffc46b');
    body.addColorStop(1, '#ff7b2f');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = `600 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('SOLARA PRIME', p.x, p.y + r + 24);
    // Flare line, so the danger reads before the warning does.
    ctx.strokeStyle = 'rgba(255, 90, 60, 0.5)';
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, WORLD.flareRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawPlanet(site, cam, state) {
    const p = toScreen(cam, site.x, site.y);
    const r = site.radius;
    if (p.x < -r - 80 || p.x > VIEW_W + r + 80 || p.y < -r - 80 || p.y > VIEW_H + r + 80) return;
    const g = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.35, r * 0.1, p.x, p.y, r);
    g.addColorStop(0, site.color);
    g.addColorStop(1, site.color2);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    // Surface marks, so each world reads as a different place.
    ctx.save();
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = site.color2;
    ctx.lineWidth = 5;
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.arc(p.x, p.y + i * r * 0.32, r * 0.9, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#ffffff';
    if (site.id === 'glaciem') {
      ctx.beginPath(); ctx.arc(p.x - r * 0.3, p.y - r * 0.2, r * 0.16, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(p.x + r * 0.35, p.y + r * 0.25, r * 0.12, 0, Math.PI * 2); ctx.fill();
    }
    if (site.id === 'cindral') {
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(p.x - r * 0.5, p.y + r * 0.1); ctx.lineTo(p.x, p.y - r * 0.3); ctx.lineTo(p.x + r * 0.45, p.y + r * 0.2); ctx.stroke();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    drawSiteLabel(site, p, r);
  }

  function drawStation(site, cam) {
    const p = toScreen(cam, site.x, site.y);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(0.4);
    ctx.fillStyle = '#8d99ae';
    ctx.fillRect(-34, -10, 68, 20);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(-12, -26, 24, 52);
    ctx.fillStyle = '#2b2d42';
    ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#48cae4';
    ctx.fillRect(-46, -6, 12, 12);
    ctx.fillRect(34, -6, 12, 12);
    ctx.restore();
    drawSiteLabel(site, p, site.radius);
  }

  function drawDerelict(site, cam) {
    const p = toScreen(cam, site.x, site.y);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(-0.7);
    ctx.fillStyle = '#6c584c';
    ctx.fillRect(-40, -12, 80, 24);
    ctx.fillStyle = '#3e2f26';
    ctx.fillRect(-8, -22, 16, 44);
    ctx.fillStyle = 'rgba(255, 209, 102, 0.8)';
    ctx.fillRect(18, -6, 8, 5);
    ctx.fillRect(30, 2, 6, 4);
    ctx.restore();
    drawSiteLabel(site, p, site.radius);
  }

  function drawAnomaly(site, cam, state) {
    const p = toScreen(cam, site.x, site.y);
    for (let i = 3; i >= 1; i -= 1) {
      const rr = site.radius + ((state.time * 26 + i * 22) % 66);
      ctx.strokeStyle = `rgba(199, 125, 255, ${0.55 - i * 0.13})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
      ctx.stroke();
    }
    const g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, site.radius * 0.7);
    g.addColorStop(0, '#f3e8ff');
    g.addColorStop(1, 'rgba(157, 78, 221, 0.15)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, site.radius * 0.7, 0, Math.PI * 2);
    ctx.fill();
    drawSiteLabel(site, p, site.radius);
  }

  function drawDepot(site, cam) {
    const p = toScreen(cam, site.x, site.y);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = '#ffb703';
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1d3557';
    ctx.font = `700 15px ${MONO}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('F', 0, 1);
    ctx.textBaseline = 'alphabetic';
    ctx.restore();
    drawSiteLabel(site, p, site.radius);
  }

  function drawSiteLabel(site, p, r) {
    ctx.fillStyle = '#eaf2ff';
    ctx.font = `600 14px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(site.name.toUpperCase(), p.x, p.y + r + 20);
    if (site.scanned && site.resource) {
      ctx.fillStyle = '#7dffb2';
      ctx.font = `12px ${MONO}`;
      ctx.fillText(site.collected ? `✓ ${site.resource}` : `◆ ${site.resource}`, p.x, p.y + r + 38);
    } else if (site.scanProgress > 0) {
      ctx.fillStyle = '#ffd166';
      ctx.font = `12px ${MONO}`;
      ctx.fillText(`SCANNING ${Math.round(site.scanProgress * 100)}%`, p.x, p.y + r + 38);
    }
    if (site.id === 'harbor') {
      ctx.fillStyle = '#ffd166';
      ctx.font = `12px ${MONO}`;
      ctx.fillText('HOME — REFUEL — FILE SURVEY', p.x, p.y + r + 38);
    }
  }

  function drawBelt(state, cam) {
    ctx.fillStyle = '#8d99ae';
    for (const rock of state.belt) {
      const p = toScreen(cam, rock.x, rock.y);
      if (p.x < -40 || p.x > VIEW_W + 40 || p.y < -40 || p.y > VIEW_H + 40) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(rock.phase + state.time * rock.spin * 0.1);
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.moveTo(-rock.r, -rock.r * 0.4);
      ctx.lineTo(-rock.r * 0.3, -rock.r);
      ctx.lineTo(rock.r, -rock.r * 0.5);
      ctx.lineTo(rock.r * 0.8, rock.r * 0.6);
      ctx.lineTo(-rock.r * 0.4, rock.r);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function drawShip(state, cam) {
    const ship = state.ship;
    const p = toScreen(cam, ship.x, ship.y);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(ship.angle);
    if (ship.thrusting) {
      const flick = 14 + Math.random() * 10;
      const g = ctx.createLinearGradient(-14, 0, -14 - flick, 0);
      g.addColorStop(0, 'rgba(255, 200, 90, 0.95)');
      g.addColorStop(1, 'rgba(255, 90, 40, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-12, -6);
      ctx.lineTo(-14 - flick, 0);
      ctx.lineTo(-12, 6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#e63946';
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-12, -12);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-12, 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f1faee';
    ctx.beginPath();
    ctx.arc(6, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-12, -12);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-12, 12);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#fff';
    ctx.font = `600 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('SS KESTREL', p.x, p.y + 30);
  }

  function drawRoute(state, cam) {
    const target = state.targetId ? state.sites.find((s) => s.id === state.targetId) : null;
    if (!target) return;
    const a = toScreen(cam, state.ship.x, state.ship.y);
    const b = toScreen(cam, target.x, target.y);
    ctx.strokeStyle = 'rgba(72, 202, 228, 0.65)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.setLineDash([]);
    const d = Math.round(dist(state.ship.x, state.ship.y, target.x, target.y));
    ctx.fillStyle = '#48cae4';
    ctx.font = `12px ${MONO}`;
    ctx.textAlign = 'center';
    ctx.fillText(`NAV → ${target.name}  ${d}u`, (a.x + b.x) / 2, (a.y + b.y) / 2 - 10);
  }

  function panel(x, y, w, h, alpha = 0.72) {
    ctx.fillStyle = `rgba(6, 12, 28, ${alpha})`;
    ctx.strokeStyle = 'rgba(120, 160, 255, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();
  }

  function gauge(x, y, w, label, value, max, color) {
    ctx.fillStyle = '#cdd6f4';
    ctx.font = `700 12px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText(label, x, y + 11);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.roundRect(x + 52, y, w - 52, 12, 6);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x + 52, y, Math.max(0, (w - 52) * Math.max(0, value / max)), 12, 6);
    ctx.fill();
  }

  function drawHud(state, screen) {
    // Top bar: credits, fuel, hull, cargo, clock — the resource figure, always visible.
    panel(12, 10, VIEW_W - 24, 52);
    ctx.fillStyle = '#ffd166';
    ctx.font = `700 20px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText(fmtCredits(state.credits), 28, 43);
    gauge(200, 25, 240, 'FUEL', state.ship.fuel, SHIP.fuelMax, state.ship.fuel < 25 ? '#ef476f' : '#06d6a0');
    gauge(470, 25, 240, 'HULL', state.ship.hull, SHIP.hullMax, state.ship.hull < 30 ? '#ef476f' : '#48cae4');
    ctx.fillStyle = '#cdd6f4';
    ctx.font = `700 13px ${MONO}`;
    ctx.fillText(`CARGO ${state.cargo.length}/6`, 740, 41);
    ctx.fillStyle = state.cargo.length > 0 ? '#7dffb2' : '#8d99ae';
    ctx.font = `12px ${MONO}`;
    const shown = state.cargo.slice(0, 3).join(' · ');
    ctx.fillText(shown + (state.cargo.length > 3 ? ' · …' : '') || '— empty —', 740, 56);
    ctx.fillStyle = '#cdd6f4';
    ctx.font = `700 15px ${MONO}`;
    ctx.textAlign = 'right';
    ctx.fillText(`◷ ${fmtTime(state.time)}`, VIEW_W - 28, 43);
    ctx.textAlign = 'left';

    // Manifest: the survey checklist on the left.
    panel(12, 74, 218, 222);
    ctx.fillStyle = '#ffd166';
    ctx.font = `700 13px ${MONO}`;
    ctx.fillText('SURVEY MANIFEST', 26, 96);
    let y = 118;
    for (const id of SURVEY_IDS) {
      const site = state.sites.find((s) => s.id === id);
      ctx.fillStyle = site.collected ? '#7dffb2' : site.scanned ? '#ffd166' : '#8d99ae';
      ctx.font = `13px ${MONO}`;
      ctx.fillText(`${site.collected ? '✓' : site.scanned ? '◆' : '○'} ${site.name}`, 26, y);
      ctx.fillStyle = '#8d99ae';
      ctx.font = `11px ${MONO}`;
      ctx.fillText(site.scanned ? site.resource : 'not scanned', 44, y + 14);
      y += 26;
    }
    ctx.fillStyle = '#cdd6f4';
    ctx.font = `11px ${MONO}`;
    ctx.fillText(state.targetId ? `NAV: ${state.sites.find((s) => s.id === state.targetId)?.name ?? ''}` : 'Click a site to set NAV', 26, y + 4);

    // Log: what was found, newest last, bottom left.
    const entries = state.log.slice(-5);
    panel(12, VIEW_H - 34 - entries.length * 20 - 26, 430, entries.length * 20 + 34);
    ctx.fillStyle = '#48cae4';
    ctx.font = `700 12px ${MONO}`;
    ctx.fillText('SHIP LOG', 26, VIEW_H - 34 - entries.length * 20 - 8);
    ctx.font = `12px ${MONO}`;
    entries.forEach((entry, i) => {
      ctx.fillStyle = i === entries.length - 1 ? '#ffffff' : '#9aa5c4';
      ctx.fillText(`[${fmtTime(entry.t)}] ${entry.text}`, 26, VIEW_H - 34 - entries.length * 20 + 12 + i * 20);
    });

    // Star chart minimap, bottom right.
    const mw = 210;
    const mh = 210;
    const mx = VIEW_W - mw - 12;
    const my = VIEW_H - mh - 12;
    panel(mx, my, mw, mh);
    ctx.fillStyle = '#ffd166';
    ctx.font = `700 12px ${MONO}`;
    ctx.fillText('STAR CHART', mx + 12, my + 18);
    const scale = (mw - 30) / (WORLD.half * 2);
    const cx = mx + mw / 2;
    const cy = my + 34 + (mh - 46) / 2;
    ctx.fillStyle = '#ffb703';
    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, Math.PI * 2);
    ctx.fill();
    for (const site of state.sites) {
      const px = cx + site.x * scale;
      const py = cy + site.y * scale;
      ctx.fillStyle = site.collected ? '#7dffb2' : site.scanned ? '#ffd166' : site.color;
      ctx.beginPath();
      ctx.arc(px, py, site.kind === 'planet' ? 5 : 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(cx + state.ship.x * scale, cy + state.ship.y * scale, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.beginPath();
    ctx.arc(cx + state.ship.x * scale, cy + state.ship.y * scale, 6, 0, Math.PI * 2);
    ctx.stroke();

    // Centre message and hints.
    if (state.message && state.messageTtl > 0) {
      ctx.fillStyle = '#ffea99';
      ctx.font = `700 16px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(state.message, VIEW_W / 2, 92);
      ctx.textAlign = 'left';
    }
    const near = state.sites.find((s) => s.resource
      && dist(state.ship.x, state.ship.y, s.x, s.y) - s.radius <= SCAN.range);
    // The hint sits in the gap between the log and the star chart, never over a panel.
    ctx.textAlign = 'center';
    if (screen === SCREEN_PLAY && near) {
      ctx.fillStyle = '#eaf2ff';
      ctx.font = `600 14px ${FONT}`;
      const hint = !near.scanned
        ? `Press E to scan ${near.name}`
        : !near.collected ? `Press F to collect ${near.resource}` : `${near.resource} secured`;
      ctx.fillText(hint, 750, VIEW_H - 24);
    } else if (screen === SCREEN_PLAY) {
      ctx.fillStyle = '#8d99ae';
      ctx.font = `12px ${FONT}`;
      ctx.fillText('WASD / arrows — fly · E — scan · F — collect · T — autopilot · H — rescue · P — pause', 750, VIEW_H - 24);
    }
    ctx.textAlign = 'left';

    // Scan report card, held up after a discovery lands.
    if (state.scanReport && state.scanReportTtl > 0) {
      const site = state.scanReport;
      panel(VIEW_W / 2 - 190, 110, 380, 96);
      ctx.fillStyle = '#7dffb2';
      ctx.font = `700 15px ${MONO}`;
      ctx.textAlign = 'center';
      ctx.fillText('SCAN COMPLETE', VIEW_W / 2, 134);
      ctx.fillStyle = '#fff';
      ctx.font = `600 17px ${FONT}`;
      ctx.fillText(`${site.name} — ${site.resource}`, VIEW_W / 2, 160);
      ctx.fillStyle = '#cdd6f4';
      ctx.font = `13px ${FONT}`;
      ctx.fillText(site.blurb, VIEW_W / 2, 182);
      ctx.fillStyle = '#ffd166';
      ctx.font = `13px ${MONO}`;
      ctx.fillText(`Survey data +${Math.floor(site.value / 2)} cr · Collect for +${site.value} cr`, VIEW_W / 2, 198);
      ctx.textAlign = 'left';
    }
  }

  function drawTitle(state) {
    ctx.fillStyle = 'rgba(4, 8, 20, 0.62)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#ffd166';
    ctx.font = `700 26px ${MONO}`;
    ctx.textAlign = 'center';
    ctx.fillText('A U R O R A   D R I F T', VIEW_W / 2, 190);
    ctx.fillStyle = '#fff';
    ctx.font = `600 44px ${FONT}`;
    ctx.fillText('Survey of the Kestrel', VIEW_W / 2, 248);
    ctx.fillStyle = '#cdd6f4';
    ctx.font = `17px ${FONT}`;
    ctx.fillText('Six sites. One ship. A whole system to chart — and just enough fuel to choose your route.', VIEW_W / 2, 288);
    ctx.fillStyle = '#8d99ae';
    ctx.font = `15px ${FONT}`;
    ctx.fillText('Fly with WASD or arrows · E scans a site · F collects its resource · T autopilots to your NAV target', VIEW_W / 2, 322);
    ctx.fillText('Refuel at Harbor Station or the Fuel Cache · mind the asteroid belt and the solar flare', VIEW_W / 2, 346);
    ctx.fillStyle = '#7dffb2';
    ctx.font = `700 20px ${MONO}`;
    ctx.fillText('PRESS ENTER TO LAUNCH', VIEW_W / 2, 420);
    ctx.fillStyle = '#8d99ae';
    ctx.font = `13px ${MONO}`;
    ctx.fillText('Survey all six sites, then return to Harbor Station to file the survey.', VIEW_W / 2, 452);
    ctx.textAlign = 'left';
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(4, 8, 20, 0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#fff';
    ctx.font = `700 40px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 10);
    ctx.fillStyle = '#cdd6f4';
    ctx.font = `16px ${FONT}`;
    ctx.fillText('Press P to keep flying', VIEW_W / 2, VIEW_H / 2 + 26);
    ctx.textAlign = 'left';
  }

  function drawOver(state, done) {
    ctx.fillStyle = 'rgba(4, 8, 20, 0.68)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    if (done) {
      ctx.fillStyle = '#7dffb2';
      ctx.font = `700 44px ${FONT}`;
      ctx.fillText('SURVEY FILED', VIEW_W / 2, 250);
      ctx.fillStyle = '#fff';
      ctx.font = `20px ${FONT}`;
      ctx.fillText('The Aurora Reach is charted. The Kestrel came home.', VIEW_W / 2, 296);
    } else {
      ctx.fillStyle = '#ef476f';
      ctx.font = `700 44px ${FONT}`;
      ctx.fillText('KESTREL LOST', VIEW_W / 2, 250);
      ctx.fillStyle = '#fff';
      ctx.font = `20px ${FONT}`;
      ctx.fillText('Hull breached. The survey ends here — the Reach keeps its secrets.', VIEW_W / 2, 296);
    }
    ctx.fillStyle = '#ffd166';
    ctx.font = `700 22px ${MONO}`;
    ctx.fillText(`${fmtCredits(state.finalCredits)}  ·  ${fmtTime(state.finalTime)}  ·  ${state.cargo.length}/6 cargo`, VIEW_W / 2, 350);
    ctx.fillStyle = '#cdd6f4';
    ctx.font = `15px ${FONT}`;
    const found = state.sites.filter((s) => SURVEY_IDS.includes(s.id) && s.scanned).map((s) => s.name);
    ctx.fillText(`Surveyed: ${found.join(', ') || 'none'}`, VIEW_W / 2, 388);
    ctx.fillStyle = '#7dffb2';
    ctx.font = `700 18px ${MONO}`;
    ctx.fillText('PRESS ENTER TO FLY AGAIN', VIEW_W / 2, 440);
    ctx.textAlign = 'left';
  }

  function draw(state, screen) {
    // The title frames the star, not the ship: the system itself is the postcard.
    const cam = screen === SCREEN_TITLE ? { x: 0, y: 0 } : camera(state);
    drawBackground(state, cam);
    drawStar(cam);
    drawBelt(state, cam);
    for (const site of state.sites) {
      if (site.kind === 'planet') drawPlanet(site, cam, state);
      else if (site.kind === 'station') drawStation(site, cam);
      else if (site.kind === 'derelict') drawDerelict(site, cam);
      else if (site.kind === 'anomaly') drawAnomaly(site, cam, state);
      else if (site.kind === 'depot') drawDepot(site, cam);
    }
    drawRoute(state, cam);
    drawShip(state, cam);
    if (screen !== SCREEN_TITLE) drawHud(state, screen);
    if (screen === SCREEN_TITLE) drawTitle(state);
    if (screen === SCREEN_PAUSED) drawPaused();
    if (screen === SCREEN_OVER) drawOver(state, false);
    if (screen === SCREEN_DONE) drawOver(state, true);
  }

  return { draw, camera, toScreen };
}
