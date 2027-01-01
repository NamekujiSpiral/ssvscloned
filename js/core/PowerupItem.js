export class PowerupItem {
  constructor(x, y, owner, isHealP = false) {
    this.x = x; this.y = y; this.owner = owner; this.isHealP = isHealP;
    this.vy = owner.side * -1 * (64 / 48); // 破壊した側へ落ちる（実測1件 約1.33/s）
    this.size = 70 / 48;
    this.color = isHealP ? '#29b6f6' : '#ef8503';
  }
  update(dt) { this.y += this.vy * dt; }
  draw(ctx) {
    ctx.save(); ctx.translate(this.x, this.y);
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (Math.PI * 2 / 5) * i - Math.PI / 2;
      ctx.lineTo(Math.cos(a) * this.size, Math.sin(a) * this.size);
      const m = a + Math.PI / 5;
      ctx.lineTo(Math.cos(m) * this.size / 2, Math.sin(m) * this.size / 2);
    }
    ctx.closePath(); ctx.fillStyle = this.color; ctx.fill(); ctx.restore();
  }
  isOff() { return Math.abs(this.y) > 22; }
}
