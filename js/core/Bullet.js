import { WORLD_HALF_HEIGHT } from '../constants.js';

export function bulletSizeWorld(size) {
  // CSV size段階→実測の大きさ（ワールド単位）。0はスター系の特殊値
  const table = { 0: 33 / 48, 1: 17 / 48, 2: 33 / 48, 3: 58 / 48, 4: 83 / 48, 5: 108 / 48, 9: 200 / 48, 10: 232 / 48, 12: 280 / 48, 16: 370 / 48 };
  if (size == null) return 33 / 48;
  if (table[size] != null) return table[size];
  return Math.max(17 / 48, size * 22 / 48);
}

export class Bullet {
  constructor(x, y, vx, vy, owner, weapon, motion = { kind: 'linear' }) {
    this.x = x; this.y = y; this.vx = vx; this.vy = vy;
    this.owner = owner; this.weapon = weapon; this.motion = motion;
    this.size = motion.size ?? bulletSizeWorld(weapon ? weapon.size : 2);
    this.originalSize = this.size;
    this.piercing = !!(weapon && weapon.transfix);
    this.ghost = weapon ? weapon.ghost : null;
    this.life = 0;
    this.initialX = x; this.initialY = y;
    this.passed = false;
    this.hitBoxes = new Set();
    this.hitServants = new Set();
    this.dead = false;
  }
  update(dt, context = {}) {
    this.life += dt;
    const m = this.motion;
    const dir = this.owner.side; // 下=-1（上へ進む）, 上=+1（下へ進む）。進行方向は -side
    switch (m.kind) {
      case 'curve': // x = x0 + amp*sin(freq*t+phase), y等速
        this.x = this.initialX + m.amp * Math.sin(m.freq * this.life + (m.phase || 0));
        this.y += this.vy * dt;
        break;
      case 'expandingCurve': // 振幅が育つ（ウオ スイム）
        this.x = this.initialX + m.ampRate * this.life * Math.sin(m.freq * this.life);
        this.y += this.vy * dt;
        break;
      case 'formation': { // デルタ／ヘキサ
        const radius = Math.min(m.radiusMax, m.radiusGrowth * this.life);
        const rho = (m.index % 2 === 0) ? radius : radius / 2;
        const theta = m.theta0 + m.index * 2 * Math.PI / m.count + m.omega * this.life;
        this.x = this.initialX + rho * Math.cos(theta);
        this.y = this.initialY - dir * m.centerSpeed * this.life - dir * rho * Math.sin(theta);
        break;
      }
      case 'carousel': { // 中心等速＋回転半径（ムーンスプレッド等）
        const theta = m.phase + m.omega * this.life;
        const radius = Math.min(m.radiusMax, m.radiusGrowth * this.life);
        this.x = this.initialX + radius * Math.cos(theta);
        this.y = this.initialY - dir * m.centerSpeed * this.life - dir * radius * Math.sin(theta);
        break;
      }
      case 'trochoid': { // ふわふわ: 中心等速＋半径が育つ円運動
        const r = Math.min(m.radiusMax, m.radius0 + m.radiusGrowth * this.life);
        const theta = m.omega * this.life;
        this.x = this.initialX + r * Math.sin(theta);
        this.y = this.initialY - dir * m.centerSpeed * this.life - dir * r * Math.cos(theta) + dir * m.radius0;
        break;
      }
      case 'ellipse': { // ブーメラン: 中心等速＋楕円
        const theta = m.omega * this.life;
        this.x = this.initialX + m.ampX * Math.sin(theta);
        this.y = this.initialY - dir * m.centerSpeed * this.life - dir * m.ampY * (1 - Math.cos(theta));
        break;
      }
      case 'bezier': { // 三次ベジェ（制御点は発射位置基準、進行方向を+yとして定義）
        const t = Math.min(1, this.life / m.duration);
        const u = 1 - t;
        const px = u*u*u*m.p0[0] + 3*u*u*t*m.p1[0] + 3*u*t*t*m.p2[0] + t*t*t*m.p3[0];
        const py = u*u*u*m.p0[1] + 3*u*u*t*m.p1[1] + 3*u*t*t*m.p2[1] + t*t*t*m.p3[1];
        this.x = this.initialX + px;
        this.y = this.initialY - dir * py;
        if (t >= 1) { // 終端速度で直進
          const vx = 3 * (m.p3[0] - m.p2[0]) / m.duration;
          const vy = -dir * 3 * (m.p3[1] - m.p2[1]) / m.duration;
          this.x += vx * (this.life - m.duration);
          this.y += vy * (this.life - m.duration);
        }
        break;
      }
      case 'banana': { // curve=半径の円弧。初期方向は前方からside側へ45度、速さ一定で回転
        const w = m.speed / m.radius; const phi0 = Math.PI / 4;
        this.x = this.initialX + m.side * m.radius * (Math.sin(phi0) - Math.sin(phi0 - w * this.life));
        this.y = this.initialY - dir * m.radius * (Math.cos(phi0 - w * this.life) - Math.cos(phi0));
        break;
      }
      case 'accel': { // ぎょらい: 初速から加速して上限へ
        const v = Math.min(m.maxSpeed, m.v0 + m.accel * this.life);
        this.y += -dir * v * dt;
        break;
      }
      case 'knife': { // なげナイフ: 外向きにレーンへ入ってから真前方
        const t = this.life;
        this.x = this.initialX + m.side * Math.min(1.25, 4.7 * t);
        this.y += this.vy * dt;
        break;
      }
      case 'homing': { // ぎょらい等: 相手へ緩やかに寄る
        const target = context.opponentOf ? context.opponentOf(this.owner) : null;
        if (target) {
          const dx = target.x - this.x;
          this.vx += Math.max(-m.turn * dt, Math.min(m.turn * dt, dx * dt * 2));
        }
        this.x += this.vx * dt; this.y += this.vy * dt;
        break;
      }
      default: { // linear + 特殊フラグ
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        if (!this.passed && ((dir < 0 && this.y > 0) || (dir > 0 && this.y < 0))) {
          this.passed = true;
          if (m.onCenter === 'mirror') this.x = -this.x;
          if (m.onCenter === 'turn') this.vx = -this.vx;
          if (m.onCenter === 'trick') this.vx = m.trickVx;
        }
        if (m.trickRatio != null) { // だまし: 0.5秒から0.8秒で方向比へ寄せる
          const k = Math.max(0, Math.min(1, (this.life - 0.5) / 0.3));
          this.vx = Math.abs(this.vy) * m.trickRatio * k;
        }
        if (m.growTo && this.life > 1.5) { // ジャンボふうせん: 1.5秒後に急速に膨らむ（仮）
          this.size = Math.min(m.growTo, this.size + (m.growRate || 5) * dt);
        }
        if (m.sonar) this.size = Math.min(m.sonar, this.originalSize + this.life * 3);
      }
    }
    if (context.opponentOf) { const o = context.opponentOf(this.owner); this.nearOpponent = o && Math.abs(o.y - this.y) < 3; }
    if (context.mirrorPlanet) {
      if (this.x < -11.25) this.x = 11.25;
      if (this.x > 11.25) this.x = -11.25;
    }
  }
  isVisible() {
    if (this.ghost === 1 && this.life > 0.4 && !this.nearOpponent) return false; // オバケ系不可視化（実測約12f、相手近くで再表示は仮）
    return true;
  }
  draw(ctx) {
    if (!this.isVisible()) return;
    ctx.fillStyle = this.owner.color;
    ctx.fillRect(this.x - this.size / 2, this.y - this.size / 2, this.size, this.size);
  }
  isOff() {
    return Math.abs(this.y) > WORLD_HALF_HEIGHT + 2 || Math.abs(this.x) > 30;
  }
}
