import { Bullet } from './Bullet.js';
// 楕円・トロコイド系
export class FireEllipseLogic {
  static boomerang(player, weapon, forward) {
    // arg_float01=回転速度(deg/s), arg_float02=円の最大横幅
    const omega = (weapon.arg_float01 || 70) * Math.PI / 180;
    const ampX = weapon.arg_float02 || 0.5; // 横振幅そのもの（仮）
    const x = player.x, y = player.y - player.side * forward;
    return new Bullet(x, y, 0, 0, player, weapon, {
      kind: 'ellipse', ampX, ampY: Math.abs(-player.side * 20 - y) / 2, omega, centerSpeed: 0, boomerang: true,
    });
  }
  static fluffy(player, weapon, forward, cycleIndex) {
    // 14周期: R偶奇48/96→1/2単位、omega k/16 (k=6,10,4,5,8,4,7 の7周期)
    const kTable = [6, 10, 4, 5, 8, 4, 7];
    const pos = ((cycleIndex % 14) + 14) % 14;
    const radiusMax = (pos % 2 === 0) ? 1 : 2; // 1発目(奇数)=48/48=1
    const x = player.x, y = player.y - player.side * forward;
    return new Bullet(x, y, 0, 0, player, weapon, {
      kind: 'trochoid', radius0: 0.25, radiusGrowth: 1, radiusMax,
      omega: kTable[pos % 7] / 16, centerSpeed: weapon.bullet_speed,
    });
  }
}
