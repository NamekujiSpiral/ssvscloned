export class BattleTimeManager {
  constructor() { this.time = 0; }
  update(dt) { this.time += dt; }
  // コード読み: clamp((120-time)/120+0.5, 0.3, 1)
  getPositionRate() {
    return Math.max(0.3, Math.min(1, (120 - this.time) / 120 + 0.5));
  }
  // 初期y=±12、接近後は率に比例（ゼロ距離付近でgap約7.2〜8）
  playerBaseY(side) { return side * Math.max(4, 12 * this.getPositionRate()); } // ゼロ距離8で停止
}
