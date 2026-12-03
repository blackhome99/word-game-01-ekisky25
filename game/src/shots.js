// The screenshot scenes behind ?shot=start|play|challenge|end. Each one plays
// the real rules forward from a fresh world for a fixed number of steps,
// steered by a simple autopilot, so the frame is what a short game really
// looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { finishingLetters, playerPick } from './words.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

const START_SECONDS = 3;
const PLAY_LIMIT_SECONDS = 120;
const END_LIMIT_SECONDS = 600;

/** A careful player: the roomiest safe letter, or a finishing letter when cornered. */
function carefulTurn(world, random) {
  const s = world.state;
  let pick = playerPick(s.fragment, random);
  if (pick === null) {
    const fin = finishingLetters(s.fragment);
    pick = fin.length > 0 ? fin[0] : 'e';
  }
  world.playLetter(pick, 'player');
}

/** A hurried player: a random safe letter, often a finishing one. */
function hurriedTurn(world, random) {
  const s = world.state;
  const fin = finishingLetters(s.fragment);
  if (fin.length > 0 && random.chance(0.35)) {
    world.playLetter(fin[0], 'player');
    return;
  }
  carefulTurn(world, random);
}

function drive(world, random, seconds, stopWhen, turnFn) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    world.step(STEP);
    const s = world.state;
    // The stop condition is checked BEFORE the autopilot moves: after a
    // ghost bluff the autopilot must challenge, not play another letter
    // into the dead fragment and lose the round first.
    if (stopWhen && stopWhen(s)) return true;
    if (s.screen === SCREEN_PLAY && s.turn === 'player' && !s.overlay) turnFn(world, random);
    if (s.screen === SCREEN_OVER) return true;
  }
  return false;
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * start: the title after a few seconds of idle drift. play: a real mid-game
 * with a fragment of five or more letters and a score. challenge: a bluff
 * the autopilot catches, frozen on the verdict. end: a hurried player losing
 * all three candles, on the game-over screen.
 */
export function stageShot(name, world, random) {
  world.reset(0);
  if (name !== 'play' && name !== 'challenge' && name !== 'end') {
    drive(world, random, START_SECONDS, null, carefulTurn);
    return { screen: SCREEN_TITLE };
  }
  world.startGame();
  if (name === 'play') {
    drive(world, random, PLAY_LIMIT_SECONDS, (s) => !s.overlay && s.fragment.length >= 5 && s.turns >= 8, carefulTurn);
    const s = world.state;
    s.timer = s.timerMax * 0.6;
    return { screen: SCREEN_PLAY };
  }
  if (name === 'challenge') {
    // Level 3 bluffs one move in ten: drive until the ghost bluffs, then
    // challenge at once, so the verdict card is what the frame shows. If
    // the careful player loses all three candles first, start over and try
    // again — the verdict, not a game-over screen, is this shot.
    for (let attempt = 0; attempt < 4; attempt++) {
      if (attempt > 0) {
        world.startGame();
      }
      world.state.level = 3;
      drive(world, random, PLAY_LIMIT_SECONDS, (s) => {
        if (s.ghostBluffed && s.turn === 'player') {
          world.challenge();
          return true;
        }
        return false;
      }, carefulTurn);
      const s = world.state;
      if (s.screen === SCREEN_PLAY && s.overlay && s.overlay.kind === 'bluff-caught') {
        return { screen: SCREEN_PLAY };
      }
    }
    return { screen: world.state.screen === SCREEN_OVER ? SCREEN_OVER : SCREEN_PLAY };
  }
  drive(world, random, END_LIMIT_SECONDS, null, hurriedTurn);
  return { screen: world.state.screen === SCREEN_OVER ? SCREEN_OVER : SCREEN_PLAY };
}
