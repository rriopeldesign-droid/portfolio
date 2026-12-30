// resolution.js: how many pixels to draw. Starts at full sharpness, gives some up when the device
// can't keep pace, and takes them back once it can. It only watches frame times, so it is easy to test.

const STEPS = [1, 0.85, 0.72, 0.61, 0.52]; // share of full sharpness, per side
const SLOW = 22;      // ms; a frame longer than this missed a beat even at 60 Hz
const WINDOW = 1000;  // ms of frames to look at before deciding anything

export function createResolution() {
  let step = 0, since = null, frames = 0, slow = 0, total = 0;
  let calm = 0;                 // smooth windows in a row
  let hold = 6000, retry = 0;   // how long to wait before trying to go sharper again
  let before = 0;               // average frame time when the current descent began
  let climbed = false;
  const reset = (now) => { since = now; frames = slow = total = 0; };

  return {
    get scale() { return STEPS[step]; },
    // Forget the frames so far: after a pause, a resize, or a tab coming back
    pause() { since = null; },
    // Feed every frame's length; returns true when the scale changed
    frame(now, ms) {
      if (since === null || ms > 250) { reset(now); return false; }
      frames++; total += ms; if (ms > SLOW) slow++;
      if (now - since < WINDOW || frames < 12) return false;
      const avg = total / frames, share = slow / frames, was = step;
      reset(now);

      if (share > 0.35) {
        calm = 0;
        // Going sharper didn't work out: step back and wait longer before the next try
        if (climbed) { hold = Math.min(hold * 2, 120000); climbed = false; }
        if (step === 0) before = avg;
        if (step >= 3 && avg > before * 0.92) {
          // Three steps down and no faster, so pixels aren't what is slow (a phone saving power
          // runs at 30 frames a second whatever we draw). Take the sharpness back.
          step = 0; retry = now; hold = 120000; before = 0;
          this.capped = now + 60000;
        } else if (step < STEPS.length - 1 && !(this.capped > now)) step++;
        retry = now + hold;
      } else if (share < 0.04) {
        calm++;
        if (climbed && calm > 8) { climbed = false; hold = 6000; }
        if (step > 0 && calm >= 3 && now >= retry) { step--; calm = 0; climbed = true; retry = now + 3000; }
      } else calm = 0;
      return step !== was;
    },
    capped: 0,
  };
}
