// How the coin stands when nobody touches it
const TURNED = -0.55;
const TILTED = 0.22;
const WHOLE_TURN = Math.PI * 2;

// A spring that comes to rest: how hard it pulls, and how fast its swing dies away
const PULL = 13;
const CALM = 5.6;
const STEPS = 4;
// The hardest throw of a finger, in turns of a radian each second
const FASTEST = 24;

// Where the glass coin is and how it moves on, without drawing anything. turned and tilted are angles.
export function coinMotion() {
  let turning = 0; // how fast
  let tilting = 0;
  let goal = TURNED;
  let leanX = 0;
  let leanY = 0;

  const motion = {
    turned: TURNED,
    tilted: TILTED,
    held: false,

    // In real time, so a screen of 60 pictures a second and one of 120 go at the same pace
    swing(seconds: number) {
      const step = seconds / STEPS;
      for (let i = 0; i < STEPS; i += 1) {
        if (!motion.held) {
          turning += (PULL * (goal + leanX - motion.turned) - CALM * turning) * step;
          motion.turned += turning * step;
        }
        tilting += (PULL * (TILTED + leanY - motion.tilted) - CALM * tilting) * step;
        motion.tilted += tilting * step;
      }
    },

    stillMoves() {
      const moves = Math.abs(turning) + Math.abs(tilting) > 0.004;
      const away = Math.abs(motion.turned - goal - leanX) + Math.abs(motion.tilted - TILTED - leanY) > 0.0015;
      return motion.held || moves || away;
    },

    rest() {
      motion.turned = TURNED + leanX;
      motion.tilted = TILTED + leanY;
      goal = TURNED;
      turning = 0;
      tilting = 0;
    },

    spin(turns: number) {
      goal += turns * WHOLE_TURN;
      turning += 3.5 * Math.sign(turns);
    },

    hold() {
      motion.held = true;
      turning = 0;
    },

    // It rolls on from the hand and stops at the nearest whole turn
    throwOn(speed: number) {
      turning = Math.max(-FASTEST, Math.min(FASTEST, speed));
      goal = Math.round((motion.turned + turning * 0.45 - TURNED) / WHOLE_TURN) * WHOLE_TURN + TURNED;
    },

    // x and y go from -0.5 to 0.5
    lean(x: number, y: number) {
      leanX = x * 0.5;
      leanY = y * 0.34;
    },

    // How wide the coin looks from the front, compared to how it stands at rest
    width: () => Math.abs(Math.cos(motion.turned)) / Math.cos(TURNED),
  };
  return motion;
}
