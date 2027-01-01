import { Bullet } from './Bullet.js';
// ベジェ系。制御点はコード側のため、実測の三次式から逆算した近似を置く（未確定）
export class FireBezierLogic {
  static bezier(player, weapon, forward, points, duration) {
    const x = player.x, y = player.y - player.side * forward;
    return new Bullet(x, y, 0, 0, player, weapon, { kind: 'bezier', ...points, duration });
  }
  static jab(player, weapon, forward) {
    // 実測: s(t)=4t+3.5t^2+2t^3（ワールド単位）, 横ずれ約+1.2。48fで画面を渡る
    return this.bezier(player, weapon, forward,
      { p0: [0, 0], p1: [0.1, 2.1], p2: [0.7, 9], p3: [1.25, 22.5] }, 1.6);
  }
  static straight(player, weapon, forward) {
    return this.bezier(player, weapon, forward,
      { p0: [0, 0], p1: [0, 4], p2: [0, 14], p3: [0, 24] }, 1.8);
  }
  static uppercut(player, weapon, forward) {
    return this.bezier(player, weapon, forward,
      { p0: [0, 0], p1: [1.5, 2], p2: [-1.5, 12], p3: [0, 24] }, 1.8);
  }
  static xSlash(player, weapon, forward) {
    // ツボショット実測三次式（右弾）: h=0.79+7.52t-3.37t^2+0.41t^3, d=6.39t-0.86t^2+0.13t^3
    const mk = sign => this.bezier(player, weapon, forward, {
      p0: [sign * 0.79, 0], p1: [sign * 5.5, 4.5], p2: [sign * 2.5, 10], p3: [sign * 9.7, 24],
    }, 5.6);
    return [mk(1), mk(-1)];
  }
}
