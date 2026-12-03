// GHOSTWRITER tuning: one small file, every number the game plays by.
// Lives are candles: three each, you and the ghost. The turn timer shrinks
// as the ghost gets bolder, and the ghost starts bluffing from level 2.
export const STEP = 1 / 60;
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const BEST_KEY = 'ghostwriter-best';
export const LIVES = 3;
export const MIN_WORD = 3;
export const MAX_WORD = 8;
export const TURN_SECONDS = [12, 11, 10, 9, 8, 7, 6];
export const GHOST_THINK_MS = 900;
export const BLUFF_CHANCE = [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3];
export const SCORE_LETTER = 10;
export const SCORE_BLUFF = 25;
export const SCORE_LIFE = 25;
export const SCORE_LEVEL = 100;
export const CHALLENGE_MS = 2200;
export const ROUND_END_MS = 1800;

// Palette: a haunted library at night — ink blue, parchment, candle amber.
export const C = {
  bg0: '#0d0f24',
  bg1: '#171a38',
  panel: '#1d2142',
  panelEdge: '#343a6e',
  parchment: '#f2e6c9',
  parchmentDim: '#cbbd97',
  ink: '#23203a',
  ghost: '#eef4ff',
  ghostDim: '#9fb0d8',
  amber: '#f5b942',
  ember: '#e07b39',
  teal: '#46c2a0',
  red: '#e5484d',
  green: '#5ec98a',
  text: '#f4f1e6',
  muted: '#a9aecf',
};
