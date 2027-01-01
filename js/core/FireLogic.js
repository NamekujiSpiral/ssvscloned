import { Bullet, bulletSizeWorld } from './Bullet.js';

// 直進・曲線・連射・扇・隊列の生成規則
export class FireLogic {
  static launchPos(player, forward) {
    return { x: player.x, y: player.y - player.side * forward };
  }
  static linear(player, weapon, x, y, vx, vy, motion = { kind: 'linear' }) {
    return new Bullet(x, y, vx, vy, player, weapon, motion);
  }
  static straight(player, weapon, forward, speed = weapon.bullet_speed) {
    const p = this.launchPos(player, forward);
    return this.linear(player, weapon, p.x, p.y, 0, -player.side * speed);
  }
  static curve(player, weapon, forward, amp, freq = 2 * Math.PI, phase = 0) {
    const p = this.launchPos(player, forward);
    return this.linear(player, weapon, p.x, p.y, 0, -player.side * weapon.bullet_speed,
      { kind: 'curve', amp, freq, phase });
  }
  static fan(player, weapon, forward, ratios, speed = weapon.bullet_speed, size = null) {
    const p = this.launchPos(player, forward);
    return ratios.map(r => {
      const vy = -player.side * speed / Math.sqrt(1 + r * r);
      const motion = { kind: 'linear' };
      if (size != null) motion.size = size;
      return this.linear(player, weapon, p.x, p.y, Math.abs(vy) * r, vy, motion);
    });
  }
  static stars(player, weapon, forward, ratios) {
    // 中央大（size3相当）・左右小（size2相当）
    const p = this.launchPos(player, forward);
    return ratios.map(r => {
      const vy = -player.side * weapon.bullet_speed / Math.sqrt(1 + r * r);
      const size = r === 0 ? bulletSizeWorld(3) : bulletSizeWorld(2);
      return this.linear(player, weapon, p.x, p.y, Math.abs(vy) * r, vy, { kind: 'linear', size });
    });
  }
  static barrageShot(player, weapon, forward, ratio) {
    const p = this.launchPos(player, forward);
    const vy = -player.side * weapon.bullet_speed / Math.sqrt(1 + ratio * ratio);
    return this.linear(player, weapon, p.x, p.y, Math.abs(vy) * ratio, vy);
  }
  static formation(player, weapon, count, radiusMax, radiusGrowth, theta0, omegaDeg) {
    const bullets = [];
    for (let k = 0; k < count; k++) {
      bullets.push(new Bullet(player.x, player.y, 0, -player.side * weapon.bullet_speed, player, weapon, {
        kind: 'formation', count, index: k, radiusMax, radiusGrowth,
        theta0, omega: omegaDeg * Math.PI / 180, centerSpeed: weapon.bullet_speed,
        size: bulletSizeWorld(1),
      }));
    }
    return bullets;
  }
  static carousel(player, weapon, forward, count, radiusMax, radiusGrowth, omegaDeg, phase0 = 0, centerSpeed = null) {
    const p = this.launchPos(player, forward);
    const bullets = [];
    for (let k = 0; k < count; k++) {
      bullets.push(new Bullet(p.x, p.y, 0, -player.side * weapon.bullet_speed, player, weapon, {
        kind: 'carousel', radiusMax, radiusGrowth,
        omega: omegaDeg * Math.PI / 180,
        phase: phase0 + k * 2 * Math.PI / count,
        centerSpeed: centerSpeed ?? weapon.bullet_speed,
      }));
    }
    return bullets;
  }
}
