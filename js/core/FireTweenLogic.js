import { Bullet } from './Bullet.js';
// トゥイーン系（弧・だまし・ミラー・ふうせん等）
export class FireTweenLogic {
  static banana(player, weapon, forward, side = 1) {
    const x = player.x, y = player.y - player.side * forward;
    return new Bullet(x, y, 0, -player.side * weapon.bullet_speed, player, weapon, {
      kind: 'banana', side, amp: (weapon.curve || 10) / 5, freq: Math.PI / 2,
    });
  }
  static trick(player, weapon, forward, trickVx) {
    const x = player.x, y = player.y - player.side * forward;
    return new Bullet(x, y, 0, -player.side * weapon.bullet_speed, player, weapon, {
      kind: 'linear', onCenter: 'trick', trickVx,
    });
  }
  static mirror(player, weapon, forward) {
    const x = player.x, y = player.y - player.side * forward;
    return new Bullet(x, y, 0, -player.side * weapon.bullet_speed, player, weapon, {
      kind: 'linear', onCenter: 'mirror',
    });
  }
  static turn(player, weapon, forward, vx, vy) {
    const x = player.x, y = player.y - player.side * forward;
    return new Bullet(x, y, vx, vy, player, weapon, { kind: 'linear', onCenter: 'turn' });
  }
  static balloon(player, weapon, forward) {
    const x = player.x, y = player.y - player.side * forward;
    const growTo = (weapon.arg_int01 || 16) * 22 / 48;
    return new Bullet(x, y, 0, -player.side * weapon.bullet_speed, player, weapon, {
      kind: 'linear', growTo, growRate: 270 / 48,
    });
  }
}
