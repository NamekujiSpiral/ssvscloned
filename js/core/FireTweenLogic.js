import { Bullet } from './Bullet.js';
// トゥイーン系（弧・だまし・ミラー・ふうせん等）
export class FireTweenLogic {
  static banana(player, weapon, forward, side = 1) {
    const x = player.x, y = player.y - player.side * forward;
    return new Bullet(x, y, 0, -player.side * weapon.bullet_speed, player, weapon, {
      kind: 'banana', side, radius: weapon.curve || 10, speed: weapon.bullet_speed,
    });
  }
  static trick(player, weapon, forward, trickVx) {
    const x = player.x, y = player.y - player.side * forward;
    return new Bullet(x, y, 0, -player.side * weapon.bullet_speed, player, weapon, {
      kind: 'linear', trickRatio: trickVx,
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
    const growTo = 370 / 48; // size段階16の外挿（仮）
    return new Bullet(x, y, 0, -player.side * weapon.bullet_speed, player, weapon, {
      kind: 'linear', growTo, growRate: 270 / 48,
    });
  }
}
