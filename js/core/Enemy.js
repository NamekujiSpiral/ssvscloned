import { BOX_SIZE } from '../constants.js';

// 箱1個の実体（元クラス名 Enemy）
export class Enemy {
  constructor(card, stageParam, rng, seed = null) {
    this.stageParam = stageParam;
    this.isJumbo = seed !== null && seed >= 101;
    this.isHealP = !!(card && card.isHealP);
    this.isSlotP = stageParam.useSlotPBox;
    this.isFluffyP = stageParam.useFluffyPBox;
    this.isFloatP = stageParam.useFloatPBox;
    this.isGhostP = stageParam.useGhostPBox;
    if (stageParam.useVarietyPBox && !this.isHealP && seed !== null) {
      const v = ((seed % 5) + 5) % 5;
      this.isGhostP = v === 1; this.isFloatP = v === 2;
      this.isSlotP = v === 3; this.isFluffyP = v === 4;
    }
    if (this.isJumbo) {
      this.maxHp = this.hp = 10;
      this.direction = rng.range(0, 100) < 51 ? -1 : 1;
      this.x = -this.direction * 15;
      this.y = 0;
      this.speed = 0.5;
      this.size = BOX_SIZE * 1.5;
    } else {
      this.maxHp = this.hp = card.hp;
      this.direction = card.direction;
      if (this.isHealP) {
        this.x = -this.direction * 25;
        this.y = 0.5;
      } else {
        this.x = -this.direction * 15;
        this.y = card.vertical + rng.rangeFloat(-0.5, 0.5);
      }
      // コード読み（修正版）: clamp(3/hp,0.5,3)、特殊箱のみ3倍。通常は144/hp換算=3/hp
      let speed = Math.max(0.5, Math.min(3, 3 / this.hp));
      if (this.isSlotP) speed = Math.max(0.5, Math.min(1.5, 3 / this.hp));
      if (this.isHealP || stageParam.useVarietyPBox) speed *= 3;
      this.speed = speed;
      this.size = BOX_SIZE;
    }
    this.speedMulti = stageParam.boxSpeedMulti > 1 ? stageParam.boxSpeedMulti : 1;
    this.shakeTime = 0; this.shakeDuration = 0.3; this.shakeDirection = 0;
  }
  update(dt) {
    this.x += this.direction * this.speed * this.speedMulti * dt;
    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
  }
  hit(dirY) {
    this.shakeDirection = dirY; this.shakeTime = this.shakeDuration;
    this.hp--;
    return this.hp <= 0;
  }
  draw(ctx) {
    const shake = this.shakeTime > 0
      ? Math.sin((this.shakeTime / this.shakeDuration / 2) * Math.PI * 4) * 0.2 * this.shakeDirection : 0;
    ctx.fillStyle = this.isHealP ? '#4fc3f7' : '#ffd54f';
    ctx.fillRect(this.x - this.size / 2, this.y - this.size / 2 + shake, this.size, this.size);
    ctx.save();
    ctx.translate(this.x, this.y + shake);
    ctx.scale(1, -1); // ワールドy上向き描画で文字だけ戻す
    ctx.fillStyle = '#000';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `${this.size * 0.8}px sans-serif`;
    ctx.fillText(String(this.hp), 0, 0);
    ctx.restore();
  }
  isOff() { return Math.abs(this.x) > 30; }
}
