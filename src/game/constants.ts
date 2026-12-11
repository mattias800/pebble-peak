/** Size of one tile in pixels. */
export const TILE = 8;

/**
 * Player movement tuning, in pixels and seconds. Values are in the spirit of
 * modern precision platformers: snappy acceleration, short coyote time,
 * generous buffering, and a dash that cancels momentum.
 */
export const PHYS = {
  width: 6,
  height: 10,

  maxRun: 90,
  sprintRun: 135,
  runAccel: 1000,
  runReduce: 400,
  airMult: 0.65,
  /** Acceleration multiplier on ice. */
  iceMult: 0.2,

  gravity: 900,
  maxFall: 160,
  fastMaxFall: 240,
  halfGravThreshold: 40,

  jumpSpeed: -105,
  sprintJumpSpeed: -118,
  jumpHBoost: 40,
  varJumpTime: 0.2,
  coyoteTime: 0.1,
  jumpBufferTime: 0.1,

  wallJumpCheck: 3,
  wallJumpHSpeed: 130,
  wallJumpForceTime: 0.16,
  wallSlideMax: 40,

  climbUpSpeed: -45,
  climbDownSpeed: 80,
  climbAccel: 900,
  climbMaxStamina: 110,
  climbUpCost: 100 / 2.2,
  climbStillCost: 100 / 10,
  climbJumpCost: 110 / 4,
  climbHopX: 100,
  climbHopY: -120,
  tiredThreshold: 20,

  dashSpeed: 240,
  endDashSpeed: 160,
  endDashUpMult: 0.75,
  dashTime: 0.15,
  dashCooldown: 0.2,
  dashRefillCooldown: 0.1,
  dashBufferTime: 0.08,
  dashFreeze: 0.05,

  superJumpH: 260,
  hyperJumpV: -55,

  springSpeed: -185,
  stompBounce: -150,
  cornerCorrection: 4,
} as const;
