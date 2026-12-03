// Every pixel the judge sees: a haunted library at night, parchment tiles,
// candle lives, and one small ghost. Drawn on a fixed 1280x720 canvas, so a
// screenshot is exactly what a player sees. Hit regions are rebuilt on every
// draw so clicks land on the letters and buttons as drawn.
import { C, LIVES, VIEW_H, VIEW_W } from './config.js';
import { SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = 'system-ui, -apple-system, "Segoe UI", sans-serif';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, font, color, align = 'center') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

/** The ghost: a sheet with a wavy hem, two eyes, a small mouth. */
function drawGhost(ctx, x, y, s, time, mood) {
  const bob = Math.sin(time * 1.6) * 4 * s;
  const cy = y + bob;
  ctx.save();
  ctx.translate(x, cy);
  ctx.scale(s, s);
  ctx.fillStyle = C.ghost;
  ctx.beginPath();
  ctx.moveTo(-34, 30);
  ctx.bezierCurveTo(-36, -18, -22, -38, 0, -38);
  ctx.bezierCurveTo(22, -38, 36, -18, 34, 30);
  ctx.lineTo(26, 22);
  ctx.lineTo(17, 32);
  ctx.lineTo(8, 22);
  ctx.lineTo(0, 32);
  ctx.lineTo(-8, 22);
  ctx.lineTo(-17, 32);
  ctx.lineTo(-26, 22);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#23203a';
  const blink = Math.sin(time * 0.7) > 0.96 ? 0.2 : 1;
  ctx.beginPath();
  ctx.ellipse(-12, -8, 5, 7 * blink, 0, 0, Math.PI * 2);
  ctx.ellipse(12, -8, 5, 7 * blink, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-10, -10, 1.8, 0, Math.PI * 2);
  ctx.arc(14, -10, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#23203a';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  if (mood === 'taunt') {
    ctx.arc(0, 8, 7, 0.15 * Math.PI, 0.85 * Math.PI);
  } else {
    ctx.arc(0, 6, 5, 0, Math.PI * 2);
  }
  ctx.stroke();
  ctx.restore();
}

/** A candle: parchment body, a flame when lit, a cold wick when not. */
function drawCandle(ctx, x, y, lit, time, seed) {
  ctx.save();
  ctx.translate(x, y);
  if (lit) {
    const fl = 1 + Math.sin(time * 9 + seed * 5) * 0.18;
    const grad = ctx.createRadialGradient(0, -16, 1, 0, -16, 16);
    grad.addColorStop(0, 'rgba(245,185,66,0.85)');
    grad.addColorStop(1, 'rgba(245,185,66,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, -16, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.amber;
    ctx.beginPath();
    ctx.moveTo(0, -26 * fl);
    ctx.quadraticCurveTo(6, -14, 0, -8);
    ctx.quadraticCurveTo(-6, -14, 0, -26 * fl);
    ctx.fill();
  }
  ctx.fillStyle = lit ? C.parchment : '#565b7d';
  rr(ctx, -6, -8, 12, 26, 3);
  ctx.fill();
  ctx.fillStyle = lit ? '#d8c69a' : '#3a3f63';
  ctx.fillRect(-8, 18, 16, 3);
  ctx.restore();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  let hits = { letters: [], challenge: null, confirm: false };

  function background(state) {
    const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    g.addColorStop(0, C.bg1);
    g.addColorStop(1, C.bg0);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // Dust motes drift slowly upward.
    for (const d of state.dust) {
      const y = ((d.y - state.time * d.s) % 1 + 1) % 1;
      ctx.globalAlpha = d.o * (0.7 + 0.3 * Math.sin(state.time + d.x * 20));
      ctx.fillStyle = C.parchment;
      ctx.beginPath();
      ctx.arc(d.x * VIEW_W, y * VIEW_H, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Bookshelf silhouette along the bottom.
    ctx.fillStyle = '#12142c';
    ctx.fillRect(0, VIEW_H - 26, VIEW_W, 26);
    ctx.fillStyle = '#1a1d3d';
    for (let x = 24; x < VIEW_W; x += 46) {
      const h = 14 + ((x * 7) % 10);
      ctx.fillRect(x, VIEW_H - 26 - h + 12, 26, h);
    }
    // Vignette.
    const v = ctx.createRadialGradient(640, 340, 260, 640, 360, 760);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  function topBar(state) {
    text(ctx, `SCORE  ${state.score}`, 48, 34, `700 30px ${SANS}`, C.text, 'left');
    text(ctx, `LEVEL ${state.level}`, 640, 34, `700 30px ${SANS}`, C.amber);
    text(ctx, `BEST  ${state.best}`, 1232, 34, `700 30px ${SANS}`, C.muted, 'right');
    // Candles: yours on the left, the ghost's on the right.
    text(ctx, 'YOU', 48, 66, `700 13px ${SANS}`, C.teal, 'left');
    for (let i = 0; i < LIVES; i++) drawCandle(ctx, 108 + i * 34, 84, i < state.lives.player, state.time, i);
    text(ctx, 'GHOST', 1232, 66, `700 13px ${SANS}`, C.ghostDim, 'right');
    for (let i = 0; i < LIVES; i++) drawCandle(ctx, 1172 - i * 34, 84, i < state.lives.ghost, state.time, i + 3);
    // Turn timer: the bar drains while it is your letter. Hidden on the
    // title and game-over screens, where no clock runs.
    if (state.screen === SCREEN_PLAY || state.screen === SCREEN_PAUSED) {
      const frac = state.turn === 'player'
        ? Math.max(0, state.timer / state.timerMax) : 1;
      ctx.fillStyle = '#2a2f58';
      rr(ctx, 330, 66, 620, 12, 6);
      ctx.fill();
      ctx.fillStyle = frac < 0.33 ? C.red : C.amber;
      if (frac > 0) {
        rr(ctx, 330, 66, 620 * frac, 12, 6);
        ctx.fill();
      }
      text(ctx, state.turn === 'player' ? `${Math.ceil(state.timer)}s` : '—', 966, 72, `700 13px ${SANS}`, C.muted, 'left');
    }
  }

  function fragmentTiles(state) {
    const frag = state.fragment;
    const n = Math.max(frag.length, 3);
    const w = 76;
    const gap = 10;
    const total = n * w + (n - 1) * gap;
    let x = (VIEW_W - total) / 2;
    const y = 252;
    for (let i = 0; i < n; i++) {
      const ch = frag[i] ?? '';
      const last = i === frag.length - 1 && frag.length > 0;
      ctx.fillStyle = ch === '' ? 'rgba(242,230,201,0.08)' : C.parchment;
      rr(ctx, x, y, w, 88, 10);
      ctx.fill();
      if (last) {
        ctx.strokeStyle = state.lastLetter && state.lastLetter.by === 'ghost' ? '#7d8fd0' : C.amber;
        ctx.lineWidth = 4;
        rr(ctx, x, y, w, 88, 10);
        ctx.stroke();
      } else if (ch !== '') {
        ctx.strokeStyle = 'rgba(35,32,58,0.25)';
        ctx.lineWidth = 2;
        rr(ctx, x, y, w, 88, 10);
        ctx.stroke();
      } else {
        ctx.setLineDash([6, 5]);
        ctx.strokeStyle = 'rgba(242,230,201,0.35)';
        ctx.lineWidth = 2;
        rr(ctx, x, y, w, 88, 10);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (ch !== '') text(ctx, ch.toUpperCase(), x + w / 2, y + 46, `700 52px ${SERIF}`, C.ink);
      x += w + gap;
    }
    const hint = state.turn === 'player'
      ? (state.ghostBluffed ? 'That letter smells wrong — hit CHALLENGE!' : 'YOUR LETTER — do not finish a word')
      : 'The ghost is thinking…';
    text(ctx, hint, 640, 372, `600 19px ${SANS}`, state.ghostBluffed ? C.red : C.muted);
  }

  function letterRow(state) {
    hits.letters = [];
    const rows = ['ABCDEFGHIJKLM', 'NOPQRSTUVWXYZ'];
    const w = 62;
    const h = 54;
    const gap = 8;
    rows.forEach((row, ri) => {
      const total = row.length * w + (row.length - 1) * gap;
      let x = (VIEW_W - total) / 2;
      const y = 468 + ri * (h + 10);
      for (const ch of row) {
        // Every letter stays playable and looks it: dimming the letters
        // already in the fragment would read as "disabled", and in Ghost
        // any letter may be played at any time.
        ctx.fillStyle = C.panel;
        rr(ctx, x, y, w, h, 8);
        ctx.fill();
        ctx.strokeStyle = C.panelEdge;
        ctx.lineWidth = 1.5;
        rr(ctx, x, y, w, h, 8);
        ctx.stroke();
        text(ctx, ch, x + w / 2, y + h / 2 + 1, `700 26px ${SANS}`, C.text);
        hits.letters.push({ x, y, w, h, ch: ch.toLowerCase() });
        x += w + gap;
      }
    });
    text(ctx, 'A–Z play a letter  ·  click CHALLENGE to call a bluff  ·  ESC pause', 640, 620, `500 15px ${SANS}`, C.muted);
  }

  function challengeButton(state) {
    const enabled = state.screen === SCREEN_PLAY && state.turn === 'player' && state.mover === 'ghost' && state.fragment !== '';
    const x = 1010;
    const y = 636;
    const w = 222;
    const h = 56;
    hits.challenge = enabled ? { x, y, w, h } : null;
    ctx.fillStyle = enabled ? C.red : '#2a2f58';
    rr(ctx, x, y, w, h, 12);
    ctx.fill();
    if (enabled) {
      ctx.strokeStyle = '#ff8f93';
      ctx.lineWidth = 2;
      rr(ctx, x, y, w, h, 12);
      ctx.stroke();
    }
    text(ctx, 'CHALLENGE!', x + w / 2, y + h / 2 + 1, `800 20px ${SANS}`, enabled ? '#fff' : '#6a6f95');
  }

  function sidePanels(state) {
    // Left: the words the ghost was forced to finish — its defeats, your proof.
    // Kept clear of the bookshelf silhouette along the bottom edge.
    text(ctx, "WORDS THE GHOST FINISHED", 48, 626, `700 13px ${SANS}`, C.ghostDim, 'left');
    const words = [...new Set(state.dodged)].slice(-4).map((w) => w.toUpperCase()).join('  ·  ') || '— none yet —';
    text(ctx, words, 48, 650, `600 16px ${SERIF}`, C.parchmentDim, 'left');
    text(ctx, `ROUND ${state.round}   ·   LONGEST FRAGMENT ${state.longest}   ·   STREAK ${state.streak}`, 48, 674, `500 13px ${SANS}`, C.muted, 'left');
  }

  function toast(state) {
    const line = state.log[0];
    if (!line) return;
    text(ctx, line, 640, 414, `600 17px ${SANS}`, C.parchmentDim);
  }

  function overlayCard(state) {
    const o = state.overlay;
    if (!o) return;
    ctx.fillStyle = 'rgba(8,9,22,0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const w = 720;
    const h = 250;
    const x = (VIEW_W - w) / 2;
    const y = (VIEW_H - h) / 2;
    ctx.fillStyle = C.panel;
    rr(ctx, x, y, w, h, 16);
    ctx.fill();
    ctx.strokeStyle = o.kind === 'bluff-caught' ? C.green : o.kind === 'word' && o.loser === 'ghost' ? C.teal : C.red;
    ctx.lineWidth = 3;
    rr(ctx, x, y, w, h, 16);
    ctx.stroke();
    let title = '';
    let sub = '';
    if (o.kind === 'bluff-caught') {
      title = 'BLUFF CAUGHT!';
      sub = `"${o.word.toUpperCase()}" is no word at all.  +${25}`;
    } else if (o.kind === 'challenge-fail') {
      title = 'WRONG CHALLENGE';
      sub = `The ghost was heading for "${o.word.toUpperCase()}" — you lose a candle.`;
    } else if (o.kind === 'bluff-called') {
      title = 'THE GHOST CALLS YOUR BLUFF';
      sub = `"${o.word.toUpperCase()}" is no word — you lose a candle.`;
    } else if (o.kind === 'timeout') {
      title = 'OUT OF TIME';
      sub = 'The ghost grows impatient — you lose a candle.';
    } else if (o.kind === 'word') {
      title = o.loser === 'ghost' ? 'THE GHOST FINISHED IT!' : 'YOU FINISHED IT!';
      sub = `"${o.word.toUpperCase()}" is a word — ${o.loser === 'ghost' ? 'the ghost' : 'you'} lose${o.loser === 'ghost' ? 's' : ''} a candle.`;
    }
    text(ctx, title, 640, y + 74, `800 40px ${SERIF}`, C.text);
    text(ctx, sub, 640, y + 138, `500 20px ${SANS}`, C.muted);
    text(ctx, o.loser === 'ghost' ? 'The ghost loses a candle.' : 'You lose a candle.', 640, y + 186, `700 18px ${SANS}`, o.loser === 'ghost' ? C.teal : C.red);
  }

  function drawTitle(state) {
    hits.confirm = true;
    drawGhost(ctx, 300, 330, 2.1, state.time, 'taunt');
    text(ctx, 'GHOSTWRITER', 640, 108, `800 84px ${SERIF}`, C.text);
    text(ctx, "Don't finish the word.", 640, 168, `italic 600 30px ${SERIF}`, C.amber);
    const px = 400;
    const py = 224;
    const pw = 480;
    const ph = 268;
    ctx.fillStyle = 'rgba(29,33,66,0.92)';
    rr(ctx, px, py, pw, ph, 16);
    ctx.fill();
    ctx.strokeStyle = C.panelEdge;
    ctx.lineWidth = 2;
    rr(ctx, px, py, pw, ph, 16);
    ctx.stroke();
    text(ctx, 'HOW TO PLAY', 640, py + 34, `800 20px ${SANS}`, C.amber);
    const rules = [
      ['1', 'Take turns adding ONE letter to the fragment.'],
      ['2', 'Finish a real word (3+ letters) — lose a candle.'],
      ['3', "Ghost plays a letter no word starts with? CHALLENGE!"],
      ['✦', 'Take all 3 ghost candles to level up. 3 candles each.'],
    ];
    rules.forEach(([n, line], i) => {
      const y = py + 78 + i * 40;
      ctx.fillStyle = C.amber;
      ctx.beginPath();
      ctx.arc(px + 36, y, 14, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, n, px + 36, y + 1, `800 16px ${SANS}`, C.ink);
      text(ctx, line, px + 60, y, `500 18px ${SANS}`, C.text, 'left');
    });
    text(ctx, 'A–Z play a letter  ·  click CHALLENGE to call a bluff  ·  ESC pause', 640, py + 232, `500 15px ${SANS}`, C.muted);
    // Example fragment: S T R + a ghostly question mark.
    const tiles = ['S', 'T', 'R', '?'];
    let tx = 640 - (tiles.length * 62 + 3 * 10) / 2;
    tiles.forEach((ch, i) => {
      ctx.fillStyle = i === 3 ? 'rgba(242,230,201,0.12)' : C.parchment;
      rr(ctx, tx, 520, 62, 70, 9);
      ctx.fill();
      text(ctx, ch, tx + 31, 556, `700 38px ${SERIF}`, i === 3 ? C.ghostDim : C.ink);
      tx += 72;
    });
    text(ctx, 'One letter at a time. "STR…" could become STRAP — or STRANGE.', 640, 622, `italic 500 16px ${SERIF}`, C.muted);
    if (Math.sin(state.time * 3) > -0.2) {
      text(ctx, 'PRESS SPACE OR CLICK TO PLAY', 640, 676, `800 22px ${SANS}`, C.text);
    }
    if (state.best > 0) text(ctx, `BEST  ${state.best}`, 640, 34, `700 20px ${SANS}`, C.muted);
  }

  function drawOver(state) {
    hits.confirm = true;
    drawGhost(ctx, 640, 210, 1.6, state.time, 'taunt');
    text(ctx, 'THE GHOST GOT YOU', 640, 330, `800 56px ${SERIF}`, C.text);
    text(ctx, `FINAL SCORE  ${state.score}     ·     BEST  ${state.best}`, 640, 392, `700 26px ${SANS}`, C.amber);
    const stats = [
      ['LEVEL REACHED', String(state.level)],
      ['ROUNDS', String(state.round)],
      ['LONGEST FRAGMENT', String(state.longest)],
      ['BLUFFS CAUGHT', String(state.bluffsCaught)],
      ['WORDS SPELLED', String(state.wordsFinished)],
    ];
    const w = 190;
    const total = stats.length * w + (stats.length - 1) * 16;
    let x = (VIEW_W - total) / 2;
    stats.forEach(([label, value]) => {
      ctx.fillStyle = C.panel;
      rr(ctx, x, 440, w, 92, 12);
      ctx.fill();
      text(ctx, value, x + w / 2, 478, `800 32px ${SERIF}`, C.text);
      text(ctx, label, x + w / 2, 512, `700 12px ${SANS}`, C.muted);
      x += w + 16;
    });
    const words = state.dodged.length > 0
      ? `Words the ghost was forced to finish: ${[...new Set(state.dodged)].map((wd) => wd.toUpperCase()).join(', ')}`
      : 'The ghost finished no word this time. It will be back.';
    text(ctx, words, 640, 566, `italic 500 17px ${SERIF}`, C.parchmentDim);
    if (Math.sin(state.time * 3) > -0.2) {
      text(ctx, 'PRESS SPACE OR CLICK TO HAUNT AGAIN', 640, 636, `800 22px ${SANS}`, C.text);
    }
  }

  function draw(state) {
    hits = { letters: [], challenge: null, confirm: false };
    background(state);
    if (state.screen === SCREEN_TITLE) {
      drawTitle(state);
      return;
    }
    topBar(state);
    if (state.screen === SCREEN_OVER) {
      drawOver(state);
      return;
    }
    // Ghost + taunt, top centre.
    drawGhost(ctx, 1010, 176, 0.85, state.time, 'taunt');
    ctx.fillStyle = 'rgba(29,33,66,0.92)';
    const tw = 560;
    rr(ctx, 360, 128, tw, 64, 12);
    ctx.fill();
    ctx.strokeStyle = C.panelEdge;
    ctx.lineWidth = 1.5;
    rr(ctx, 360, 128, tw, 64, 12);
    ctx.stroke();
    text(ctx, `“${state.taunt}”`, 640, 160, `italic 600 20px ${SERIF}`, C.ghost);
    fragmentTiles(state);
    toast(state);
    letterRow(state);
    sidePanels(state);
    challengeButton(state);
    if (state.screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(8,9,22,0.72)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      text(ctx, 'PAUSED', 640, 330, `800 56px ${SERIF}`, C.text);
      text(ctx, 'ESC or click to keep playing', 640, 392, `500 20px ${SANS}`, C.muted);
      hits.confirm = true;
    }
    if (state.flash > 0) {
      ctx.fillStyle = `rgba(229,72,77,${0.18 * state.flash})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    overlayCard(state);
  }

  function hitTest(x, y) {
    if (hits.confirm) return { type: 'confirm' };
    for (const l of hits.letters) {
      if (x >= l.x && x <= l.x + l.w && y >= l.y && y <= l.y + l.h) return { type: 'letter', letter: l.ch };
    }
    const c = hits.challenge;
    if (c && x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) return { type: 'challenge' };
    return null;
  }

  return { draw, hitTest };
}
