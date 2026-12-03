// GHOSTWRITER rules, as a small state machine. You and a ghost take turns
// adding ONE letter to a growing fragment. Finish a real word (3+ letters)
// and you lose a candle. After the ghost's move, hit CHALLENGE if you think
// its letters cannot start any word: catch a bluff and the ghost loses a
// candle; cry wolf and you lose one instead. The ghost sometimes bluffs from
// level 2 up. Take all three of the ghost's candles and it comes back
// stronger: a faster clock, tighter traps, more bluffs.
import {
  CHALLENGE_MS,
  GHOST_THINK_MS,
  LIVES,
  ROUND_END_MS,
  SCORE_BLUFF,
  SCORE_LETTER,
  SCORE_LEVEL,
  SCORE_LIFE,
  STEP,
  TURN_SECONDS,
} from './config.js';
import { ghostPick, isPrefix, isWord, shortestWord } from './words.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TAUNTS = [
  'Boo.',
  'Your move, mortal.',
  'I smell a word nearby...',
  'Careful. That letter looks final.',
  'The library remembers every word.',
  'I have haunted this shelf for centuries.',
  'One more letter. Just one more.',
  'You type like someone afraid of vowels.',
];

export function createWorld(random) {
  const state = {
    screen: SCREEN_TITLE,
    fragment: '',
    turn: 'player',
    starter: 'player',
    mover: null,
    ghostBluffed: false,
    lives: { player: LIVES, ghost: LIVES },
    score: 0,
    best: 0,
    streak: 0,
    level: 1,
    round: 1,
    timer: TURN_SECONDS[0],
    timerMax: TURN_SECONDS[0],
    ghostTimer: 0,
    overlay: null,
    overlayMs: 0,
    log: [],
    dodged: [],
    longest: 0,
    turns: 0,
    bluffsCaught: 0,
    wordsFinished: 0,
    time: 0,
    lastLetter: null,
    flash: 0,
    taunt: 'Boo.',
    dust: [],
  };
  for (let i = 0; i < 42; i++) {
    state.dust.push({
      x: random.next(),
      y: random.next(),
      r: 1 + random.next() * 2,
      s: 0.004 + random.next() * 0.01,
      o: 0.15 + random.next() * 0.35,
    });
  }

  let event = null;
  function announce(text) {
    event = text;
  }
  function pushLog(text) {
    state.log.unshift(text);
    if (state.log.length > 5) state.log.length = 5;
  }
  function turnSeconds(level) {
    return TURN_SECONDS[Math.min(level, TURN_SECONDS.length) - 1];
  }

  function newRound(starter) {
    state.fragment = '';
    state.starter = starter;
    state.turn = starter;
    state.mover = null;
    state.ghostBluffed = false;
    state.lastLetter = null;
    state.timerMax = turnSeconds(state.level);
    state.timer = state.timerMax;
    state.ghostTimer = starter === 'ghost' ? GHOST_THINK_MS / 1000 : 0;
  }

  function gameOver() {
    state.screen = SCREEN_OVER;
    if (state.score > state.best) state.best = state.score;
    announce(`Game over. Score ${state.score}. Best ${state.best}.`);
  }

  function levelUp() {
    state.score += SCORE_LEVEL;
    state.level += 1;
    state.lives.ghost = LIVES;
    pushLog(`LEVEL ${state.level} — the ghost returns, bolder`);
    announce(`Level ${state.level}. The ghost returns, bolder.`);
    state.round += 1;
    newRound('player');
  }

  /** A round ends when somebody loses a candle. */
  function endRound(loser, reason, word) {
    state.lives[loser] -= 1;
    state.flash = 1;
    state.streak = 0;
    const names = { player: 'You', ghost: 'The ghost' };
    if (reason === 'word') {
      state.wordsFinished += 1;
      if (loser === 'ghost') state.dodged.push(word);
      state.overlay = { kind: 'word', loser, word, ms: ROUND_END_MS };
      pushLog(`${names[loser]} finished "${word.toUpperCase()}" — loses a candle`);
      announce(`${names[loser]} finished the word ${word}.`);
    } else if (reason === 'bluff-caught') {
      state.bluffsCaught += 1;
      state.score += SCORE_BLUFF;
      state.overlay = { kind: 'bluff-caught', loser, word, ms: CHALLENGE_MS };
      pushLog(`BLUFF CAUGHT — "${word.toUpperCase()}" is no word! +${SCORE_BLUFF}`);
      announce(`Bluff caught. ${word} is no word.`);
    } else if (reason === 'challenge-fail') {
      state.overlay = { kind: 'challenge-fail', loser, word, ms: CHALLENGE_MS };
      pushLog(`Wrong challenge — the ghost was heading for "${word.toUpperCase()}"`);
      announce(`Wrong challenge. The ghost was heading for ${word}.`);
    } else if (reason === 'bluff-called') {
      state.overlay = { kind: 'bluff-called', loser, word, ms: CHALLENGE_MS };
      pushLog(`The ghost calls your bluff — "${word.toUpperCase()}" is no word`);
      announce(`The ghost calls your bluff. ${word} is no word.`);
    } else if (reason === 'timeout') {
      state.overlay = { kind: 'timeout', loser, word: null, ms: ROUND_END_MS };
      pushLog('Out of time — the ghost grows impatient');
      announce('Out of time.');
    }
    state.overlayMs = state.overlay.ms;
    if (state.lives.player <= 0) {
      state.lives.player = 0;
      gameOver();
      return;
    }
    if (state.lives.ghost <= 0) {
      state.lives.ghost = 0;
      state.score += SCORE_LIFE;
      levelUp();
      return;
    }
    state.round += 1;
    newRound(loser === 'player' ? 'ghost' : 'player');
  }

  function playLetter(ch, by) {
    if (state.screen !== SCREEN_PLAY || state.turn !== by) return false;
    const frag = state.fragment + ch;
    state.lastLetter = { ch, by };
    if (isWord(frag)) {
      state.fragment = frag;
      endRound(by, 'word', frag);
      return true;
    }
    if (!isPrefix(frag)) {
      state.fragment = frag;
      if (by === 'player') {
        // The ghost always checks: a dead-end letter is a called bluff.
        endRound('player', 'bluff-called', frag);
      } else {
        // The ghost bluffed on purpose: the fragment is dead, your move.
        // No announcement — the only tell is the letters themselves.
        state.ghostBluffed = true;
        state.turn = 'player';
        state.mover = 'ghost';
        state.timer = state.timerMax;
        state.taunt = random.pick(TAUNTS);
      }
      return true;
    }
    state.fragment = frag;
    state.mover = by;
    state.ghostBluffed = false;
    if (by === 'player') {
      state.turns += 1;
      // The streak bonus caps at +10 a letter: a long run pays, but the
      // score cannot run away on one lucky fragment.
      state.score += SCORE_LETTER + Math.min(state.streak, 10);
      state.streak += 1;
      state.turn = 'ghost';
      state.ghostTimer = GHOST_THINK_MS / 1000;
    } else {
      state.turn = 'player';
      state.taunt = random.pick(TAUNTS);
    }
    state.timer = state.timerMax;
    if (frag.length > state.longest) state.longest = frag.length;
    return true;
  }

  function challenge() {
    if (state.screen !== SCREEN_PLAY) return false;
    if (state.turn !== 'player' || state.mover !== 'ghost' || state.fragment === '') return false;
    if (!isPrefix(state.fragment)) {
      endRound('ghost', 'bluff-caught', state.fragment);
    } else {
      endRound('player', 'challenge-fail', shortestWord(state.fragment) ?? state.fragment);
    }
    return true;
  }

  function ghostMove() {
    const move = ghostPick(state.fragment, state.level, random);
    playLetter(move.letter, 'ghost');
  }

  function startGame() {
    state.screen = SCREEN_PLAY;
    state.lives = { player: LIVES, ghost: LIVES };
    state.score = 0;
    state.streak = 0;
    state.level = 1;
    state.round = 1;
    state.log = [];
    state.dodged = [];
    state.longest = 0;
    state.turns = 0;
    state.bluffsCaught = 0;
    state.wordsFinished = 0;
    state.overlay = null;
    state.flash = 0;
    state.taunt = 'Boo.';
    newRound('player');
    pushLog('Round 1 — you start. Do not finish a word.');
    announce(`Playing. ${LIVES} candles each. Do not finish a word.`);
  }

  function togglePause() {
    if (state.screen === SCREEN_PLAY) {
      state.screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (state.screen === SCREEN_PAUSED) {
      state.screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step(dt) {
    state.time += dt;
    if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 2);
    if (state.overlayMs > 0) {
      state.overlayMs -= dt * 1000;
      if (state.overlayMs <= 0) state.overlay = null;
    }
    if (state.screen !== SCREEN_PLAY) return;
    if (state.turn === 'player') {
      state.timer -= dt;
      if (state.timer <= 0) {
        state.timer = 0;
        endRound('player', 'timeout', null);
      }
    } else if (state.turn === 'ghost') {
      state.ghostTimer -= dt;
      if (state.ghostTimer <= 0) ghostMove();
    }
  }

  return {
    state,
    step,
    startGame,
    playLetter,
    challenge,
    togglePause,
    reset(best) {
      state.screen = SCREEN_TITLE;
      state.best = best;
      state.score = 0;
      state.overlay = null;
      state.fragment = '';
    },
    takeEvent() {
      const text = event;
      event = null;
      return text;
    },
  };
}

/** A finished round's score, for the game-over screen. */
export function levelTimer(level) {
  return TURN_SECONDS[Math.min(level, TURN_SECONDS.length) - 1];
}

export { STEP };
