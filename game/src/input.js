// Keyboard and pointer input: letters queue up, clicks land in canvas pixels
// (the canvas is always 1280x720, CSS scales it), actions are taken once.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
// Kept for the button: challenge is a click, not a key — C and P are
// letters in this game, so they must always play as letters.
export const ACTION_CHALLENGE = 4;

export function createInput(canvas) {
  const letters = [];
  let actions = 0;
  let click = null;

  function onKey(e) {
    if (e.repeat) return;
    const k = e.key;
    // Escape pauses. Every letter key is a game move — including C and P,
    // which is why challenge lives on the on-screen button, not on a key:
    // a C or P keypress must always mean the letter, never an action.
    if (k === 'Escape') {
      actions |= ACTION_PAUSE;
    } else if (k === ' ' || k === 'Enter') {
      actions |= ACTION_CONFIRM;
      e.preventDefault();
    } else if (/^[a-zA-Z]$/.test(k)) {
      letters.push(k.toLowerCase());
    }
  }

  function onPointer(e) {
    const r = canvas.getBoundingClientRect();
    click = {
      x: ((e.clientX - r.left) * canvas.width) / r.width,
      y: ((e.clientY - r.top) * canvas.height) / r.height,
    };
  }

  window.addEventListener('keydown', onKey);
  canvas.addEventListener('pointerdown', onPointer);

  return {
    takeActions() {
      const a = actions;
      actions = 0;
      return a;
    },
    takeLetters() {
      return letters.splice(0);
    },
    takeClick() {
      const c = click;
      click = null;
      return c;
    },
  };
}
