import type { Controls } from '../../engine/input';
import { approach, sign } from '../../engine/math';
import { PHYS } from '../constants';
import type { LevelMap } from '../world/levelMap';
import { Tile } from '../world/tiles';

export type PlayerState = 'normal' | 'climb' | 'dash' | 'dead' | 'frozen';

/** Everything the player needs from the outside world. */
export interface PlayerHost {
  readonly map: LevelMap;
  sound(name: string): void;
  shake(amount: number, time: number): void;
  freeze(time: number): void;
  dust(x: number, y: number, dir?: number): void;
  /** Called when the head hits a solid tile while moving up. */
  headBump(tx: number, ty: number): void;
}

/**
 * The climber. Movement is resolved one pixel at a time against the tile
 * grid with sub-pixel remainders, which keeps collisions exact at any speed.
 */
export class Player {
  x: number;
  y: number;
  readonly w = PHYS.width;
  readonly h = PHYS.height;
  vx = 0;
  vy = 0;
  private remX = 0;
  private remY = 0;

  state: PlayerState = 'normal';
  facing: 1 | -1 = 1;
  onGround = false;
  private wasOnGround = false;

  dashes = 1;
  maxDashes = 1;
  stamina: number = PHYS.climbMaxStamina;

  private coyote = 0;
  private jumpBuffer = 0;
  private dashBuffer = 0;
  private varJumpTimer = 0;
  private varJumpSpeed = 0;
  private forceMoveX = 0;
  private forceMoveTimer = 0;
  private dashTimer = 0;
  private dashCooldown = 0;
  private dashRefillCooldown = 0;
  dashDirX = 0;
  dashDirY = 0;
  private afterimageTimer = 0;
  /** Springs act as if jump were held for the variable-jump window. */
  private autoJump = false;
  /** Keeps sprint speed in the air after a running jump. */
  private sprintCarry = false;
  sprinting = false;
  wallSliding = false;

  /** Visual squash & stretch, eased back to 1. */
  scaleX = 1;
  scaleY = 1;
  /** Animation clock. */
  anim = 0;
  /** Set by the world each frame dash afterimages should be spawned. */
  wantsAfterimage = false;
  /** Seconds since the dash refilled, for the scarf flash. */
  refillFlash = 0;
  /** Bottom edge at the start of the frame (used for stomp checks). */
  prevBottom = 0;

  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
  }

  /** Places the player with feet at (fx, fy). */
  static atFeet(fx: number, fy: number): Player {
    return new Player(Math.round(fx - PHYS.width / 2), fy - PHYS.height);
  }

  get cx(): number {
    return this.x + this.w / 2;
  }

  get cy(): number {
    return this.y + this.h / 2;
  }

  get bottom(): number {
    return this.y + this.h;
  }

  get isTired(): boolean {
    return this.stamina < PHYS.tiredThreshold;
  }

  get canDash(): boolean {
    return this.dashes > 0;
  }

  // ---------------------------------------------------------------- queries

  private solidAt(host: PlayerHost, x: number, y: number): boolean {
    return host.map.rectSolid(x, y, this.w, this.h);
  }

  private groundAt(host: PlayerHost, x: number, y: number): boolean {
    return this.solidAt(host, x, y + 1) || host.map.oneWayAt(x, this.w, y + this.h);
  }

  /** Standing on ice: very little grip. */
  private onIce(host: PlayerHost): boolean {
    const ty = Math.floor(this.bottom / 8);
    return host.map.get(Math.floor(this.x / 8), ty) === Tile.Ice || host.map.get(Math.floor((this.x + this.w - 1) / 8), ty) === Tile.Ice;
  }

  /** Is there a wall `dist` pixels to the side `dir`? */
  wallAt(host: PlayerHost, dir: number, dist = 1): boolean {
    return this.solidAt(host, this.x + dir * dist, this.y);
  }

  // ------------------------------------------------------------- lifecycle

  /** Restores full abilities, e.g. from springs, crystals and stomps. */
  refillDash(): boolean {
    const had = this.dashes;
    this.dashes = this.maxDashes;
    this.stamina = PHYS.climbMaxStamina;
    if (had < this.maxDashes) this.refillFlash = 0.2;
    return had < this.maxDashes;
  }

  /**
   * Launch upward. Ends dashes and climbing.
   * - 'auto': full height regardless of input (springs)
   * - 'hold': higher while jump is held (stomps)
   * - 'none': fixed small hop
   */
  bounce(speed: number, mode: 'auto' | 'hold' | 'none' = 'hold'): void {
    if (this.state === 'dash' || this.state === 'climb') this.state = 'normal';
    this.vy = speed;
    this.varJumpSpeed = speed;
    this.varJumpTimer = mode === 'none' ? 0 : PHYS.varJumpTime;
    this.autoJump = mode === 'auto';
    this.dashTimer = 0;
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.scaleX = 0.7;
    this.scaleY = 1.3;
  }

  die(): void {
    this.state = 'dead';
    this.vx = 0;
    this.vy = 0;
  }

  // ---------------------------------------------------------------- update

  update(host: PlayerHost, input: Controls, dt: number): void {
    this.anim += dt;
    this.scaleX = approach(this.scaleX, 1, 2.5 * dt);
    this.scaleY = approach(this.scaleY, 1, 2.5 * dt);
    this.refillFlash = Math.max(0, this.refillFlash - dt);
    this.wantsAfterimage = false;
    this.prevBottom = this.bottom;
    if (this.state === 'dead' || this.state === 'frozen') return;

    this.tickTimers(dt);
    if (input.pressed('jump')) this.jumpBuffer = PHYS.jumpBufferTime;
    if (input.pressed('dash')) this.dashBuffer = PHYS.dashBufferTime;

    this.onGround = this.vy >= 0 && this.groundAt(host, this.x, this.y);
    if (this.onGround) {
      this.coyote = PHYS.coyoteTime;
      this.stamina = PHYS.climbMaxStamina;
      this.sprintCarry = false;
      if (this.dashRefillCooldown <= 0 && this.state !== 'dash' && this.dashes < this.maxDashes) {
        this.dashes = this.maxDashes;
        this.refillFlash = 0.2;
      }
    }
    if (this.onGround && !this.wasOnGround) this.land(host);
    this.wasOnGround = this.onGround;

    switch (this.state) {
      case 'normal':
        this.updateNormal(host, input, dt);
        break;
      case 'climb':
        this.updateClimb(host, input, dt);
        break;
      case 'dash':
        this.updateDash(host, input, dt);
        break;
    }

    this.moveX(host, this.vx * dt);
    this.moveY(host, this.vy * dt);
  }

  private tickTimers(dt: number): void {
    this.coyote -= dt;
    this.jumpBuffer -= dt;
    this.dashBuffer -= dt;
    this.varJumpTimer -= dt;
    this.forceMoveTimer -= dt;
    this.dashCooldown -= dt;
    this.dashRefillCooldown -= dt;
  }

  private land(host: PlayerHost): void {
    if (this.vy > 60 || !this.wasOnGround) {
      const impact = Math.min(1, this.vy / PHYS.maxFall);
      this.scaleX = 1 + 0.35 * impact;
      this.scaleY = 1 - 0.35 * impact;
      if (impact > 0.4) {
        host.dust(this.cx, this.bottom);
        host.sound('land');
      }
    }
  }

  private inputX(input: Controls): number {
    return this.forceMoveTimer > 0 ? this.forceMoveX : input.moveX;
  }

  private updateNormal(host: PlayerHost, input: Controls, dt: number): void {
    const mx = this.inputX(input);

    // Grab a wall.
    if (input.down('grab') && !this.isTiredOut() && this.vy >= 0) {
      if (this.wallAt(host, this.facing) && sign(this.vx) !== -this.facing) {
        this.startClimb();
        return;
      }
      if (mx !== 0 && mx !== this.facing && this.wallAt(host, mx)) {
        this.facing = mx as 1 | -1;
        this.startClimb();
        return;
      }
    }

    if (this.tryDash(host, input)) return;

    // Horizontal movement. Holding grab on the ground sprints.
    this.sprinting = this.onGround ? input.down('grab') && mx !== 0 : this.sprintCarry;
    const max = this.sprinting ? PHYS.sprintRun : PHYS.maxRun;
    const mult = this.onGround ? (this.onIce(host) ? PHYS.iceMult : 1) : PHYS.airMult;
    if (Math.abs(this.vx) > max && sign(this.vx) === mx) {
      this.vx = approach(this.vx, max * mx, PHYS.runReduce * mult * dt);
    } else {
      this.vx = approach(this.vx, max * mx, PHYS.runAccel * mult * dt);
    }
    if (mx !== 0) this.facing = mx as 1 | -1;

    // Gravity, fast fall and wall slide.
    let maxFall: number = input.moveY > 0 ? PHYS.fastMaxFall : PHYS.maxFall;
    this.wallSliding = false;
    if (!this.onGround && this.vy > 0 && mx !== 0 && this.wallAt(host, mx)) {
      maxFall = PHYS.wallSlideMax;
      this.wallSliding = true;
      this.facing = mx as 1 | -1;
    }
    const jumpHeld = input.down('jump') || this.autoJump;
    const halfGrav = Math.abs(this.vy) < PHYS.halfGravThreshold && jumpHeld;
    if (!this.onGround) {
      this.vy = approach(this.vy, maxFall, PHYS.gravity * (halfGrav ? 0.5 : 1) * dt);
    }

    // Variable jump height: holding jump keeps the launch speed for a while.
    if (this.varJumpTimer > 0) {
      if (jumpHeld) this.vy = Math.min(this.vy, this.varJumpSpeed);
      else this.varJumpTimer = 0;
    }
    if (this.varJumpTimer <= 0 || this.vy >= 0) this.autoJump = false;

    if (this.jumpBuffer > 0) {
      if (this.coyote > 0) this.jump(host, input);
      else if (this.wallAt(host, 1, PHYS.wallJumpCheck)) this.wallJump(host, -1);
      else if (this.wallAt(host, -1, PHYS.wallJumpCheck)) this.wallJump(host, 1);
    }
  }

  private isTiredOut(): boolean {
    return this.stamina <= 0;
  }

  private startClimb(): void {
    this.state = 'climb';
    this.vx = 0;
    this.vy *= 0.2;
    this.sprintCarry = false;
    this.wallSliding = false;
  }

  private updateClimb(host: PlayerHost, input: Controls, dt: number): void {
    if (!input.down('grab') || this.isTiredOut()) {
      this.state = 'normal';
      return;
    }
    if (this.tryDash(host, input)) return;

    if (this.jumpBuffer > 0) {
      this.state = 'normal';
      if (input.moveX === -this.facing) {
        this.wallJump(host, -this.facing as 1 | -1);
      } else {
        this.stamina -= PHYS.climbJumpCost;
        this.jump(host, input, false);
      }
      return;
    }

    if (!this.wallAt(host, this.facing)) {
      // Wall ended. If we were climbing up, hop over the ledge.
      this.state = 'normal';
      if (input.moveY < 0) this.climbHop();
      return;
    }

    this.vx = 0;
    let target = 0;
    if (input.moveY < 0) {
      // Reached the top of the wall: only the feet still touch it.
      const headClear = !host.map.rectSolid(this.x + this.facing, this.y, this.w, 4);
      if (headClear) {
        this.state = 'normal';
        this.climbHop();
        return;
      }
      target = PHYS.climbUpSpeed;
      this.stamina -= PHYS.climbUpCost * dt;
    } else if (input.moveY > 0) {
      target = PHYS.climbDownSpeed;
    } else {
      this.stamina -= PHYS.climbStillCost * dt;
    }
    if (this.onGround && target > 0) target = 0;
    this.vy = approach(this.vy, target, PHYS.climbAccel * dt);
  }

  private climbHop(): void {
    this.vx = this.facing * PHYS.climbHopX;
    this.vy = Math.min(this.vy, PHYS.climbHopY);
    this.forceMoveX = this.facing;
    this.forceMoveTimer = 0.12;
    this.varJumpTimer = 0;
  }

  private jump(host: PlayerHost, input: Controls, hBoost = true): void {
    this.autoJump = false;
    this.jumpBuffer = 0;
    this.coyote = 0;
    this.varJumpTimer = PHYS.varJumpTime;
    if (hBoost) this.vx += PHYS.jumpHBoost * input.moveX;
    const fast = Math.abs(this.vx) > PHYS.maxRun + 20;
    this.vy = fast ? PHYS.sprintJumpSpeed : PHYS.jumpSpeed;
    this.varJumpSpeed = this.vy;
    this.sprintCarry = fast;
    this.scaleX = 0.7;
    this.scaleY = 1.3;
    host.dust(this.cx, this.bottom);
    host.sound('jump');
  }

  private wallJump(host: PlayerHost, dir: 1 | -1): void {
    this.autoJump = false;
    this.jumpBuffer = 0;
    this.coyote = 0;
    this.varJumpTimer = PHYS.varJumpTime;
    this.forceMoveX = dir;
    this.forceMoveTimer = PHYS.wallJumpForceTime;
    this.vx = PHYS.wallJumpHSpeed * dir;
    this.vy = PHYS.jumpSpeed;
    this.varJumpSpeed = this.vy;
    this.facing = dir;
    this.sprintCarry = false;
    this.scaleX = 0.7;
    this.scaleY = 1.3;
    host.dust(dir > 0 ? this.x : this.x + this.w, this.cy, dir);
    host.sound('wallJump');
  }

  private tryDash(host: PlayerHost, input: Controls): boolean {
    if (this.dashBuffer <= 0 || this.dashes <= 0 || this.dashCooldown > 0) return false;
    this.dashBuffer = 0;
    this.dashes--;
    this.dashCooldown = PHYS.dashCooldown;
    this.dashRefillCooldown = PHYS.dashRefillCooldown;
    this.dashTimer = PHYS.dashTime;
    this.varJumpTimer = 0;
    this.state = 'dash';
    let dx = input.moveX;
    let dy = input.moveY;
    if (dx === 0 && dy === 0) dx = this.facing;
    // A down-dash on the ground would do nothing; turn it into a sideways dash.
    if (dy > 0 && dx === 0 && this.onGround) {
      dx = this.facing;
      dy = 0;
    }
    const len = Math.hypot(dx, dy);
    this.dashDirX = dx / len;
    this.dashDirY = dy / len;
    if (dx !== 0) this.facing = sign(dx) as 1 | -1;
    const keepX = sign(this.vx) === sign(this.dashDirX) && Math.abs(this.vx) > Math.abs(this.dashDirX * PHYS.dashSpeed);
    this.vx = keepX ? this.vx : this.dashDirX * PHYS.dashSpeed;
    this.vy = this.dashDirY * PHYS.dashSpeed;
    this.afterimageTimer = 0;
    this.sprintCarry = false;
    host.freeze(PHYS.dashFreeze);
    host.shake(2, 0.15);
    host.sound('dash');
    return true;
  }

  private updateDash(host: PlayerHost, input: Controls, dt: number): void {
    this.afterimageTimer -= dt;
    if (this.afterimageTimer <= 0) {
      this.wantsAfterimage = true;
      this.afterimageTimer = 0.035;
    }

    // Super / hyper jump: jump out of a sideways (or down-diagonal) dash on the ground.
    if (this.jumpBuffer > 0 && this.dashDirX !== 0 && this.dashDirY >= 0 && (this.onGround || this.coyote > 0)) {
      const hyper = this.dashDirY > 0;
      this.state = 'normal';
      this.jumpBuffer = 0;
      this.coyote = 0;
      this.vx = PHYS.superJumpH * sign(this.dashDirX);
      this.vy = hyper ? PHYS.hyperJumpV : PHYS.jumpSpeed;
      this.varJumpSpeed = this.vy;
      this.varJumpTimer = PHYS.varJumpTime;
      this.sprintCarry = true;
      this.dashes = Math.max(this.dashes, this.onGround ? this.maxDashes : this.dashes);
      host.dust(this.cx, this.bottom);
      host.sound('jump');
      return;
    }

    this.dashTimer -= dt;
    if (this.dashTimer <= 0) {
      this.state = 'normal';
      if (this.dashDirY <= 0) {
        this.vx = this.dashDirX * PHYS.endDashSpeed;
        this.vy = this.dashDirY * PHYS.endDashSpeed;
        if (this.dashDirY < 0) this.vy *= PHYS.endDashUpMult;
      }
      // Holding grab towards a wall at the end of a dash grabs it immediately.
      if (input.down('grab') && this.wallAt(host, this.facing)) this.startClimb();
    }
  }

  // -------------------------------------------------------------- movement

  private moveX(host: PlayerHost, amount: number): void {
    this.remX += amount;
    let move = Math.round(this.remX);
    this.remX -= move;
    const dir = sign(move);
    while (move !== 0) {
      if (!this.solidAt(host, this.x + dir, this.y)) {
        this.x += dir;
        move -= dir;
        continue;
      }
      // Dashing sideways into a ledge corner: nudge up over it.
      if (this.state === 'dash' && this.dashDirY <= 0 && this.nudgeUp(host, dir)) continue;
      this.vx = 0;
      this.remX = 0;
      break;
    }
  }

  private nudgeUp(host: PlayerHost, dir: number): boolean {
    for (let i = 1; i <= PHYS.cornerCorrection; i++) {
      if (!this.solidAt(host, this.x + dir, this.y - i)) {
        this.y -= i;
        return true;
      }
    }
    return false;
  }

  private moveY(host: PlayerHost, amount: number): void {
    this.remY += amount;
    let move = Math.round(this.remY);
    this.remY -= move;
    const dir = sign(move);
    while (move !== 0) {
      const blocked = this.solidAt(host, this.x, this.y + dir) || (dir > 0 && host.map.oneWayAt(this.x, this.w, this.y + this.h));
      if (!blocked) {
        this.y += dir;
        move -= dir;
        continue;
      }
      if (dir < 0) {
        // Bumped the head: try sliding around ceiling corners first.
        if (this.state !== 'dash' || this.dashDirX === 0) {
          if (this.nudgeSideways(host)) continue;
        }
        this.bumpHead(host);
      }
      this.vy = 0;
      this.remY = 0;
      break;
    }
  }

  private nudgeSideways(host: PlayerHost): boolean {
    for (let i = 1; i <= PHYS.cornerCorrection; i++) {
      for (const d of [-1, 1]) {
        if (!this.solidAt(host, this.x + d * i, this.y - 1)) {
          // Only nudge if we're actually moving that way or not moving at all.
          if (sign(this.vx) === -d) continue;
          this.x += d * i;
          return true;
        }
      }
    }
    return false;
  }

  private bumpHead(host: PlayerHost): void {
    this.varJumpTimer = 0;
    const ty = Math.floor((this.y - 1) / 8);
    const tx = Math.floor(this.cx / 8);
    // Prefer the tile right above the centre, then the edges.
    const candidates = [tx, Math.floor(this.x / 8), Math.floor((this.x + this.w - 1) / 8)];
    for (const c of candidates) {
      if (host.map.isSolid(c, ty)) {
        host.headBump(c, ty);
        return;
      }
    }
  }
}
