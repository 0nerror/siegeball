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
  seal: 12,
  /** Consolation for the side that lost a seal. */
  sealLost: 7,
  breach: 18,
} as const;

/** Fortress siege rules. */
export const SIEGE = {
  /** Seal positions across the end wall. One keeper can never cover all three. */
  sealX: [-8.4, 0, 8.4],
  sealY: 1.95,
  /** Distance from the end wall to the seal's centre. */
  sealInset: 1.15,
  sealRadius: 1.12,
  sealsToOpen: 2,
  /** Seconds an opened gate stays up. */
  window: 9,
  warn: 3,
  /** The stone cannot be carried this close to the enemy gate, only thrown. */
  zone: 9,
  /** Catch it inside the zone and you have this long to get rid of it. */
  fuse: 1.25,
  /** A stampeding minotaur drags the stone in with it for a little longer. */
  rushFuse: 1.6,
  holdLimit: 4,
  holdWarning: 2.5,
  wallBounce: 0.86,
  /** A thrown stone slower than this has lost the punch to break a seal. */
  breakSpeed: 8,
  shield: 10,
  /** How much harder it is to save a throw at an open gate. */
  exposed: 0.24,
  /** Seconds of sudden death before both gates jam open for good. */
  jamAfter: 60,
  quakeBonus: 3,
  /** How quickly each signature move charges. The side with the frailest players gets to use its toys most. */
  charge: { earthshaker: 1.05, fortress: 0.82, windstep: 0.75, rocket: 2.5, stampede: 2.3, seconddeath: 0.45 },
  /** Throw spread at fortress targets by team, set from AI-vs-AI results. Below 1 is steadier. */
  spread: { ironjaw: 0.88, stonewall: 1, silverwind: 1.22, scrapheap: 0.8, redhorn: 0.62, graveyard: 1.25 },
  /** Defenders this close are knocked back when their gate blows open. */
  blast: 7,
} as const;

export const PHASE = { warmup: 2.2, goal: 3.2, breach: 4.4, halftime: 6, whistle: 1.6 } as const;
