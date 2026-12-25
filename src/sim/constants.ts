/** Every tunable number for the match simulation. Units: metres-ish and seconds. */
export const DT = 1 / 60;

export const PITCH = {
  halfWidth: 14.7,
  halfLength: 21,
  gateHalfWidth: 3.55,
  gateMinY: 0.8,
  gateMaxY: 3.22,
  arcRadius: 9,
} as const;

export const BALL = {
  radius: 0.42,
  gravity: 17,
  bounce: 0.62,
  wallBounce: 0.72,
  groundFriction: 1.5,
  airDrag: 0.05,
  /** Seconds of nobody holding the stone before it hops back to midfield. */
  stallTime: 7,
  /** Nobody may sit on the stone: after this long in one pair of hands it wriggles free. */
  holdLimit: 12,
  holdWarning: 9,
} as const;

export const MOVE = {
  baseSpeed: 5.75,
  speedPerRating: 0.13,
  sprint: 1.42,
  carry: 0.9,
  accel: 42,
  staminaDrain: 0.3,
  staminaRegen: 0.17,
  /** An exhausted athlete cannot sprint until stamina passes this. */
  exhaustedUntil: 0.28,
} as const;

export const TACKLE = {
  windup: 0.12,
  lunge: 0.24,
  recovery: 0.45,
  speed: 11.5,
  reach: 0.62,
  baseDamage: 30,
  damagePerPower: 3,
  baseGrit: 72,
  gritPerToughness: 8,
  gritRegen: 3.2,
  stagger: 0.72,
  knockout: 4,
  /** After being hit an athlete cannot be hit again for this long. */
  mercy: 1.1,
} as const;

export const SHOT = {
  chargeTime: 0.65,
  minSpeed: 17,
  maxSpeed: 27,
  /** Releasing inside this window of the meter is nearly spread-free. */
  sweetMin: 0.74,
  sweetMax: 0.92,
  releaseHeight: 2.1,
} as const;

export const PASS = {
  flatSpeed: 19,
  lobSpeed: 12.5,
  lobHold: 0.2,
  assistRadius: 1.75,
} as const;

export const CATCH = {
  radius: 1.05, height: 2.7, leapHeight: 1.7,
  /** Nobody can hit a keeper this soon after a catch in their own arc. */
  keeperGrace: 0.9,
} as const;

export const MOMENTUM = {
  max: 100,
  pass: 5,
  interception: 13,
  save: 16,
  goal: 20,
  goal3: 26,
  steal: 5,
  /** Consolation for the side that just conceded. */
  conceded: 14,
  /** Repeated passes inside this window earn progressively less. */
  passWindow: 5,
  stealCooldown: 8,
} as const;

export const PHASE = { warmup: 2.2, goal: 3.2, halftime: 6, whistle: 1.6 } as const;
