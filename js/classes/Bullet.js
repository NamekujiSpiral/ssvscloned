import { VIRTUAL_WIDTH, VIRTUAL_HEIGHT } from '../constants.js';

export class Bullet {
  constructor(x, y, vx, vy, owner, skill) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.owner = owner;
    this.originalSize = skill.size;
    this.size = skill.size;
    this.behavior = skill.behavior;
    this.passed = false;
    this.planetEffectApplied = false; // わくせい効果が適用されたか

    // for curveShot and eightLegs
    this.life = 0;
    this.initialX = x;
    this.skill = skill; // skill has amplitude and frequency
  }

  update(dt, isMirrorPlanet = false, isMirrorPlanetB = false) {
    this.life += dt;

    if (this.behavior === 'curveShot') {
      const amplitude = 72;
      const frequency = 2 * Math.PI;
      this.x = this.initialX + amplitude * Math.sin(this.life * frequency);
    } else if (this.behavior === 'eightLegs') {
      const amplitude = (this.skill.shotIndex || 1) * 21;
      const frequency = 5;
      this.x = this.initialX + amplitude * Math.sin(this.life * frequency);
    } else {
      this.x += this.vx * dt * 60;
    }

    if (this.behavior === 'turnAim' && !this.passed) {
      if ((this.vy < 0 && this.y < VIRTUAL_HEIGHT / 2) || (this.vy > 0 && this.y > VIRTUAL_HEIGHT / 2)) {
        this.passed = true;
        this.vx *= -1;
      }
    }

    if ((this.behavior === 'curveLeft' || this.behavior === 'curveRight') && !this.passed) {
      if ((this.vy < 0 && this.y < VIRTUAL_HEIGHT / 2) || (this.vy > 0 && this.y > VIRTUAL_HEIGHT / 2)) {
        this.passed = true;
        this.vx = this.behavior === 'curveLeft' ? -2.4 : 2.4;
      }
    }
    if (this.behavior === 'mirror' && !this.passed) {
      if ((this.vy < 0 && this.y < VIRTUAL_HEIGHT / 2) || (this.vy > 0 && this.y > VIRTUAL_HEIGHT / 2)) {
        this.passed = true;
        this.x = VIRTUAL_WIDTH - this.x;
      }
    }
    if (this.behavior === 'balloon') {
      if (!this.passed && ((this.vy < 0 && this.y < VIRTUAL_HEIGHT / 2) || (this.vy > 0 && this.y > VIRTUAL_HEIGHT / 2))) {
        this.passed = true;
      }
      if (this.passed && this.size < 360) {
        const growthRate = 270; // px/sec
        this.size = Math.min(360, this.size + growthRate * dt);
      }
    }
    this.y += this.vy * dt * 60;

    if (isMirrorPlanet) {
      if (this.x < -this.size) this.x = VIRTUAL_WIDTH;
      if (this.x > VIRTUAL_WIDTH) this.x = -this.size;
    }

    if (isMirrorPlanetB && !this.planetEffectApplied) {
      if ((this.vy < 0 && this.y < VIRTUAL_HEIGHT / 2) || (this.vy > 0 && this.y > VIRTUAL_HEIGHT / 2)) {
        this.vx *= -1;
        this.x = VIRTUAL_WIDTH - this.x;
        this.planetEffectApplied = true;
      }
    }
  }

  draw(ctx) {
    ctx.fillStyle = this.owner.color;
    ctx.fillRect(this.x - this.size / 2, this.y - this.size / 2, this.size, this.size);
  }

  isOff() {
    return this.y < 0 || this.y > VIRTUAL_HEIGHT;
  }
}