import { bulletSizeWorld } from './Bullet.js';

// 設置物（shot_wall / kill_wall / leader_wall / egg_wall / boy_friend）
export class Servant {
  constructor(owner, weapon, x, y) {
    this.owner = owner; this.weapon = weapon;
    this.x = x; this.y = y;
    this.size = weapon.shape && weapon.shape.startsWith('character/') ? 64 / 48 : 1.4;
    this.hp = 1;
    this.life = 0;
    this.interval = weapon.arg_int02 > 0 ? weapon.arg_int02 : null;
    this.timer = this.interval ? 0.6 : null; // 初弾約0.6秒後（子羊実測）
    this.dead = false;
  }
  update(dt, context) {
    this.life += dt;
    if (this.interval && context.fireServantWeapon) {
      this.timer -= dt;
      while (this.timer <= 0) {
        this.timer += this.interval;
        context.fireServantWeapon(this);
      }
    }
    // タマゴは一定時間で孵る（arg_int02=0、内部shot_wallへ）
    if (this.weapon.type === 'egg_wall' && this.life > 3 && !this.hatched) {
      this.hatched = true;
      if (context.hatchServant) context.hatchServant(this);
    }
  }
  draw(ctx) {
    ctx.fillStyle = this.owner.color;
    ctx.fillRect(this.x - this.size / 2, this.y - this.size / 2, this.size, this.size);
  }
}
