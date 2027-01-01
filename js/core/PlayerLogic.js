import { PLAYER_WIDTH, PLAYER_HEIGHT, PLAYER_HIT_WIDTH, MOVE_SPEED_BASE, MOVE_SPEED_PER_P, MOVE_SPEED_MAX, WORLD_HALF_WIDTH } from '../constants.js';
import { ManaLogic } from './ManaLogic.js';
import { Weapon } from './Weapon.js';
import { WeaponMasterById } from '../data/WeaponMaster.js';

export class PlayerLogic {
  constructor(side, character, color) {
    this.side = side; // 下=-1, 上=+1
    this.character = character;
    this.color = color;
    this.x = 0;
    this.y = -side * 12;
    this.initialY = this.y;
    this.width = PLAYER_WIDTH; this.height = PLAYER_HEIGHT; this.hitWidth = PLAYER_HIT_WIDTH;
    this.direction = 0;
    this.pCount = 0;
    this.manaLogic = new ManaLogic(character.mana || 0.5);
    this.weapons = character.skills.map(s => new Weapon(WeaponMasterById.get(s.weapon_id)));
    this.skills = this.weapons.map(w => w.row);
    this.cooldowns = this.weapons.map(() => 0);
    this.alive = true; this.isHit = false; this.hitTime = 0; this.hitDuration = 1.5;
    this.invisibleTime = 0; this.charmTime = 0; this.transformed = false;
    this.shatterParticles = [];
    this.bounceOffsetY = 0;
  }
  get cost() { return this.manaLogic.mana; }
  set cost(v) { this.manaLogic.mana = v; }
  get maxCost() { return this.manaLogic.maxMana; }
  get speed() {
    return Math.min(MOVE_SPEED_MAX, MOVE_SPEED_BASE + MOVE_SPEED_PER_P * this.pCount);
  }
  cumUnlockP(idx) {
    let cum = 0;
    for (let i = 0; i <= idx; i++) cum += this.weapons[i].row.hole_count || 0;
    return cum;
  }
  isUnlocked(idx) { return this.pCount >= this.cumUnlockP(idx); }
  onHit() { if (!this.isHit) { this.isHit = true; this.hitTime = 0; } }
  update(dt, battleTime, stageParam) {
    let baseY = battleTime.playerBaseY(this.side);
    if (stageParam.planets.includes(4)) baseY += Math.abs(Math.sin(battleTime.time * 1.5)) * 3.75;
    if (stageParam.planets.includes(5)) baseY -= Math.abs(Math.sin(battleTime.time * 1.5)) * 3.75;
    this.y = baseY;
    if (!this.alive) return;
    if (this.isHit) {
      this.hitTime += dt;
      if (this.hitTime > this.hitDuration) this.alive = false;
      return;
    }
    const dir = this.charmTime > 0 ? -this.direction : this.direction;
    this.x += dir * this.speed * dt * (stageParam.planets.includes(6) ? 1.5 : 1);
    if (stageParam.planets.includes(2)) {
      if (this.x < -WORLD_HALF_WIDTH) this.x = WORLD_HALF_WIDTH;
      if (this.x > WORLD_HALF_WIDTH) this.x = -WORLD_HALF_WIDTH;
    } else {
      this.x = Math.max(-WORLD_HALF_WIDTH + this.width / 2,
        Math.min(WORLD_HALF_WIDTH - this.width / 2, this.x));
    }
    this.manaLogic.rate = 0.5 * (stageParam.planets.includes(1) || stageParam.planets.includes(6) ? 1.5 : 1);
    this.manaLogic.update(dt);
    this.cooldowns = this.weapons.map(w => { w.cooldown = Math.max(0, w.cooldown - dt); return w.cooldown; });
    this.invisibleTime = Math.max(0, this.invisibleTime - dt);
    this.charmTime = Math.max(0, this.charmTime - dt);
  }
  draw(ctx) {
    if (!this.alive || this.invisibleTime > 0) return;
    ctx.save();
    if (this.isHit && this.hitTime <= 0.2) {
      ctx.translate(this.x, this.y); ctx.rotate(10 * Math.PI / 180);
      ctx.fillStyle = 'white';
      ctx.fillRect(-this.width / 2, -this.height / 2, this.width, this.height);
    } else if (!this.isHit) {
      ctx.fillStyle = this.color;
      ctx.fillRect(this.x - this.width / 2, this.y - this.height / 2, this.width, this.height);
    }
    ctx.restore();
  }
}
