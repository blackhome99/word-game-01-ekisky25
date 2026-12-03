// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens: title,
// play, paused and game over.
//
// ?seed=N fixes the ghost's deals. ?shot=start|play|challenge|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './world.js';
import { ACTION_CHALLENGE, ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer } from './render.js';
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
// A handle for live playtests: window.__ghostwriter.state shows the game.
window.__ghostwriter = world;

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
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world, worldRandom);
  let painted = 0;
  function paint() {
    renderer.draw(world.state);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

const worldRandom = createRandom(seed);

function runGame() {
  const input = createInput(canvas);
  world.reset(readBest());
  let last = performance.now();
  let accumulator = 0;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each lost candle.
  function announce(message) {
    status.textContent = message;
  }

  function handleClick(click) {
    if (!click) return;
    const hit = renderer.hitTest(click.x, click.y);
    if (!hit) return;
    if (hit.type === 'confirm') {
      if (world.state.screen === SCREEN_TITLE || world.state.screen === SCREEN_OVER) world.startGame();
      else if (world.state.screen === SCREEN_PAUSED) world.togglePause();
    } else if (hit.type === 'letter') {
      world.playLetter(hit.letter, 'player');
    } else if (hit.type === 'challenge') {
      world.challenge();
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      const s = world.state.screen;
      if (s === SCREEN_TITLE || s === SCREEN_OVER) world.startGame();
      else if (s === SCREEN_PAUSED) world.togglePause();
    }
    if (actions & ACTION_PAUSE) world.togglePause();
    if (actions & ACTION_CHALLENGE) world.challenge();
    for (const letter of input.takeLetters()) world.playLetter(letter, 'player');
    handleClick(input.takeClick());
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    while (accumulator >= STEP) {
      world.step(STEP);
      accumulator -= STEP;
    }
    const event = world.takeEvent();
    if (event) announce(event);
    if (world.state.screen === SCREEN_OVER && world.state.score >= world.state.best && world.state.score > 0) {
      saveBest(world.state.best);
    }
    renderer.draw(world.state);
  }

  // Leaving the tab pauses a running game rather than letting the clock run out unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && world.state.screen === SCREEN_PLAY) world.togglePause();
  });

  announce('GHOSTWRITER. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
