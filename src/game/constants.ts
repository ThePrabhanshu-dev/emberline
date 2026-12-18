/** Shared gameplay constants. Kept separate so both logic and renderer stay in sync. */
export const LANE_COUNT = 3;

/** Depth at which Pip rides. 0 = horizon, 1 = bottom edge of the viewport. */
export const PLAYER_Z = 0.72;

/** One KINDLE pulse reaches from slightly behind Pip to this far ahead (in z units). */
export const PULSE_REACH_Z = 0.27;
export const PULSE_BEHIND_Z = 0.035;

export const DESPAWN_Z = 1.18;

export const MAX_HEARTS = 3;
export const MAX_CHARGE = 3;
export const FLOW_STEP = 4;
export const MAX_MULTIPLIER = 5;
export const MULTIPLIER_CAP_CHAIN = FLOW_STEP * (MAX_MULTIPLIER - 1);

/** Base forward speed in z-units per second before the level pace is applied. */
export const BASE_Z_SPEED = 0.44;
/** Base spacing between rows in z at pace 1 and gap factor 1. */
export const BASE_ROW_GAP_Z = 0.4;
/** First row is spawned after this tiny delay so the level opens calmly. */
export const FIRST_SPAWN_IN = 0.1;
/** New rows stop spawning at this progress so the route has a short victory coast. */
export const SPAWN_STOP_PROGRESS = 0.94;

export const PULSE_COOLDOWN = 0.3;
export const FIZZLE_COOLDOWN = 0.16;
export const HIT_INVULNERABILITY = 1.45;

export const DRIFTER_SWAY_AMOUNT = 0.27;
export const DRIFTER_SWAY_SPEED = 2.5;

export const SCORE_PRISM = 50;
export const SCORE_MOTE = 10;
export const SCORE_SHADE = 75;
export const SCORE_GATE_DODGE = 15;
export const SCORE_FALSE_STAR_DODGE = 25;
export const BONUS_PER_HEART = 150;
export const BONUS_NO_HIT = 300;
