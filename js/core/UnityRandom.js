// UnityEngine.Random.set_seed(seed) の代替。正確なUnity内部列は未確定のため、
// seedで決まる決定的な列として実装する（箱順がseedで決まる構造は再現）。
export class UnityRandom {
  constructor(seed = 0) { this.setSeed(seed); }
  setSeed(seed) {
    let s = (seed | 0) >>> 0;
    if (s === 0) s = 0x9e3779b9;
    this.state = s;
  }
  nextFloat() {
    // xorshift32
    let x = this.state;
    x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
    this.state = x >>> 0;
    return this.state / 4294967296;
  }
  range(min, max) { // int版 [min,max)
    return min + Math.floor(this.nextFloat() * (max - min));
  }
  rangeFloat(min, max) { return min + this.nextFloat() * (max - min); }
}
