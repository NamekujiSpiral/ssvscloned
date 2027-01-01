import { Bullet, bulletSizeWorld } from './Bullet.js';
import { FireLogic } from './FireLogic.js';
import { FireBezierLogic } from './FireBezierLogic.js';
import { FireEllipseLogic } from './FireEllipseLogic.js';
import { FireTweenLogic } from './FireTweenLogic.js';
import { Servant } from './Servant.js';
import { WeaponMasterById } from '../data/WeaponMaster.js';
import { LAUNCH_FORWARD, LAUNCH_FORWARD_DANMAKU, LAUNCH_FORWARD_SUPER_HEAVY, COOLDOWN_DURATION } from '../constants.js';

const DANMAKU_RATIOS = [-0.5, 0, 0.5, -0.75, -0.25, 0.25, 0.75];
const BAD_CONTROL_RATIOS = [-0.2, 0.3, -0.5, 0.4, 0.15, -0.4, -0.15]; // よいどれ7周期（実測）
const TENBIN_SIZES = [17, 58, 154, 204, 252, 252, 204, 154, 58, 17].map(v => v / 48);

export class Weapon {
  constructor(row) {
    this.row = row;
    this.cooldown = 0;
    this.cycle = 0; // よいどれ・ふわふわ・れんしゅう等の周期カウンタ
  }
  get name() { return this.row.name_ja.replace(/_/g, ''); }
  get costLabel() { return this.row.mana < 0 ? 'X' : this.row.mana; }
  costOf(player) {
    if (this.row.mana < 0) return Math.min(10, Math.max(1, Math.floor(player.cost)));
    return this.row.mana;
  }
  canFire(player) {
    return this.cooldown <= 0 && player.cost >= this.costOf(player);
  }
  fire(player, context) {
    if (!this.canFire(player)) return false;
    const spent = this.costOf(player);
    player.manaLogic.spend(spent);
    this.cooldown = COOLDOWN_DURATION;
    this.spawn(player, context, spent, null);
    return true;
  }
  // 設置物が撃つ内部武器
  static fireInternal(player, weaponId, origin, context) {
    const row = WeaponMasterById.get(weaponId);
    if (!row) return;
    const w = new Weapon(row);
    w.cycle = context.servantCycle ? context.servantCycle() : 0;
    w.spawn(player, context, 0, origin);
  }
  spawn(player, context, spent, origin) {
    const w = this.row;
    const bm = context.bulletManager;
    const forward = origin ? 0 : (w.type === 'barrage' ? LAUNCH_FORWARD_DANMAKU
      : w.type === 'super_heavy' ? LAUNCH_FORWARD_SUPER_HEAVY
      : w.type === 'triangle' ? 0 : LAUNCH_FORWARD);
    const ox = origin ? origin.x : player.x;
    const oy = origin ? origin.y : player.y - player.side * forward;
    const add = b => bm.add(b);
    const addAll = bs => bs.forEach(add);
    const straightAt = (x, y, speed = w.bullet_speed, motion = { kind: 'linear' }) =>
      add(new Bullet(x, y, 0, -player.side * speed, player, w, motion));
    const scheduleRapid = (count, interval, make) => {
      for (let i = 0; i < count; i++) {
        if (i === 0) make(i);
        else bm.schedule(interval * i, () => make(i));
      }
    };

    switch (w.type) {
      case 'single_shot': {
        if (w.ghost === 10) { add(FireTweenLogic.mirror(player, w, forward)); break; }
        if (w.curve) { add(FireLogic.curve(player, w, forward, w.curve)); break; }
        if (origin) straightAt(ox, oy); else add(FireLogic.straight(player, w, forward));
        break;
      }
      case 'super_heavy':
      case 'hyper_shot':
        add(FireLogic.straight(player, w, forward)); break;
      case 'barrage':
        scheduleRapid(w.bullet_count, 1 / 6, i => {
          add(FireLogic.barrageShot(player, w, forward, DANMAKU_RATIOS[i % 7]));
        });
        break;
      case 'straight_rapid':
        scheduleRapid(w.bullet_count, w.arg_float01 || 0.15, () => add(FireLogic.straight(player, w, forward)));
        break;
      case 'happon':
        scheduleRapid(w.bullet_count, 1 / 6, i => {
          const p = FireLogic.launchPos(player, forward);
          add(new Bullet(p.x, p.y, 0, -player.side * w.bullet_speed, player, w,
            { kind: 'curve', amp: (i + 1) * 21 / 48, freq: w.arg_float01 || 5 }));
        });
        break;
      case 'triple_stars':
        addAll(FireLogic.stars(player, w, forward, [-0.3, 0, 0.3])); break;
      case 'five_stars':
      case 'bloom_shot_x':
        addAll(FireLogic.stars(player, w, forward, [-0.8, -0.4, 0, 0.4, 0.8])); break;
      case 'triangle':
        addAll(FireLogic.formation(player, w, w.bullet_count,
          (w.arg_int01 || 3) * 2, (w.arg_float02 || 2) * 2,
          w.bullet_count === 6 ? Math.PI / 2 : Math.PI / 6,
          -(w.arg_float01 || 0)));
        break;
      case 'moon_spread':
        addAll(FireLogic.carousel(player, w, forward, w.bullet_count, 5, 2.5, w.arg_float01 || 19));
        break;
      case 'ink_spread':
        context.addEffect({ kind: 'ink', life: 157 / 30, owner: player });
        break;
      case 'harpe_carousel':
        addAll(FireLogic.carousel(player, w, forward, w.bullet_count, 2, 1, w.arg_float01 || 30));
        break;
      case 'spread_shot': {
        const ratios = Array.from({ length: w.bullet_count }, (_, i) =>
          -1 + 2 * i / Math.max(1, w.bullet_count - 1));
        addAll(FireLogic.fan(player, w, forward, ratios));
        break;
      }
      case 'multi_speed_shot':
        for (let i = 0; i < w.bullet_count; i++) {
          straightAt(ox, oy, w.bullet_speed + i * (w.arg_float01 || 2.5));
        }
        break;
      case 'multi_speed_shot2':
        addAll(FireLogic.fan(player, w, forward, [-0.3, -0.1, 0.1, 0.3], w.bullet_speed + 2.5));
        break;
      case 'multi_speed_spread': {
        const ratios = Array.from({ length: w.bullet_count }, (_, i) =>
          -0.8 + 1.6 * i / Math.max(1, w.bullet_count - 1));
        addAll(FireLogic.fan(player, w, forward, ratios, w.bullet_speed + 5));
        break;
      }
      case 'double_curve':
        add(FireLogic.curve(player, w, forward, w.arg_float01 || 1));
        add(FireLogic.curve(player, w, forward, w.arg_float02 || -1));
        break;
      case 'waver_shot':
        add(FireLogic.curve(player, w, forward, w.curve || 2, 2 * Math.PI * (w.arg_float01 || 0.5)));
        break;
      case 'expanding_curve': {
        const p = FireLogic.launchPos(player, forward);
        add(new Bullet(p.x, p.y, 0, -player.side * w.bullet_speed, player, w,
          { kind: 'expandingCurve', ampRate: w.arg_float02 || 2, freq: Math.PI }));
        break;
      }
      case 'side_attack':
        for (const sx of [-11.25, 11.25]) for (let i = 0; i < 2; i++) {
          add(new Bullet(sx, -player.side * (4 + i * 3), -Math.sign(sx) * w.bullet_speed, 0, player, w));
        }
        break;
      case 'banana_shot':
        add(FireTweenLogic.banana(player, w, forward, 1)); break;
      case 'double_banana':
        add(FireTweenLogic.banana(player, w, forward, 1));
        add(FireTweenLogic.banana(player, w, forward, -1));
        break;
      case 'trick':
        add(FireTweenLogic.trick(player, w, forward, (w.arg_float01 || -0.2) * 15)); break;
      case 'trick_double':
        add(FireTweenLogic.trick(player, w, forward, (w.arg_float01 || -0.2) * 15));
        add(FireTweenLogic.trick(player, w, forward, (w.arg_float02 || 0.2) * 15));
        break;
      case 'twin_shot':
        addAll(FireLogic.fan(player, w, forward, [-(w.arg_float01 || 0.3), w.arg_float01 || 0.3]));
        break;
      case 'trick_size':
        add(FireTweenLogic.balloon(player, w, forward)); break;
      case 'flap_shot': {
        const speed = (w.bullet_speed || 5) + (w.arg_float02 || 5); // 実測480=10
        addAll(FireLogic.fan(player, w, forward, [-0.126, 0.126], speed));
        break;
      }
      case 'boomerang':
        add(FireEllipseLogic.boomerang(player, w, forward)); break;
      case 'scissors_attack':
        addAll(FireLogic.fan(player, w, forward, [-0.5, -0.3, -0.1, 0.1, 0.3, 0.5])); break;
      case 'fluffy':
        add(FireEllipseLogic.fluffy(player, w, forward, this.cycle++)); break;
      case 'fluffy_stars': {
        const ratios = [-0.53, -0.31, 0, 0.27, 0.47];
        const p = FireLogic.launchPos(player, forward);
        ratios.forEach(r => {
          const vy = -player.side * w.bullet_speed / Math.sqrt(1 + r * r);
          add(new Bullet(p.x, p.y, Math.abs(vy) * r, vy, player, w,
            { kind: 'curve', amp: 1, freq: 2, size: r === 0 ? bulletSizeWorld(3) : bulletSizeWorld(2) }));
        });
        break;
      }
      case 'x_size_libra': {
        const size = TENBIN_SIZES[Math.min(10, Math.max(1, spent)) - 1];
        straightAt(ox, oy, w.bullet_speed, { kind: 'linear', size });
        break;
      }
      case 'short_aim': {
        const dx = 0 - ox, dy = 0 - oy;
        const d = Math.hypot(dx, dy) || 1;
        const vx = dx / d * w.bullet_speed, vy = dy / d * w.bullet_speed;
        if (w.ghost === 31) add(FireTweenLogic.turn(player, w, forward, vx, vy));
        else add(new Bullet(ox, oy, vx, vy, player, w));
        break;
      }
      case 'long_aim': {
        const opp = context.opponentOf(player);
        const dx = 0 - ox, dy = (opp ? opp.y : 0) - oy;
        const d = Math.hypot(dx, dy) || 1;
        add(new Bullet(ox, oy, dx / d * w.bullet_speed, dy / d * w.bullet_speed, player, w));
        break;
      }
      case 'double_knife':
        scheduleRapid(2, 10 / 30, i => straightAt(player.x + (i === 0 ? -0.2 : 0.2),
          player.y - player.side * forward));
        break;
      case 'multi_slash':
        scheduleRapid(w.bullet_count, 0.2, i => {
          addAll(FireLogic.fan(player, w, forward, [-0.4 + i * 0.27]));
        });
        break;
      case 'sonar':
        straightAt(ox, oy, w.bullet_speed, { kind: 'linear', sonar: 3 }); break;
      case 'torpedo':
        for (const off of [-0.5, 0.5]) {
          add(new Bullet(ox + off, oy, 0, -player.side * w.bullet_speed, player, w,
            { kind: 'homing', turn: 3 }));
        }
        break;
      case 'bezier_jab': add(FireBezierLogic.jab(player, w, forward)); break;
      case 'bezier_straight': add(FireBezierLogic.straight(player, w, forward)); break;
      case 'bezier_uppercut': add(FireBezierLogic.uppercut(player, w, forward)); break;
      case 'x_slash_bezier': addAll(FireBezierLogic.xSlash(player, w, forward)); break;
      case 'bad_control': {
        const r = BAD_CONTROL_RATIOS[this.cycle++ % 7];
        addAll(FireLogic.fan(player, w, forward, [r]));
        break;
      }
      case 'bad_control_rush':
        scheduleRapid(w.bullet_count, 0.15, i => {
          addAll(FireLogic.fan(player, w, forward, [BAD_CONTROL_RATIOS[(this.cycle + i) % 7]]));
        });
        this.cycle += w.bullet_count;
        break;
      case 'whimsy_shot': {
        const kind = this.cycle++ % 4;
        if (kind === 0) add(FireLogic.straight(player, w, forward));
        else if (kind === 1) add(FireLogic.curve(player, w, forward, 60 / 48));
        else if (kind === 2) addAll(FireLogic.fan(player, w, forward, [0.3]));
        else add(FireLogic.curve(player, w, forward, -60 / 48));
        break;
      }
      case 'shot_wall':
      case 'kill_wall':
      case 'leader_wall':
      case 'egg_wall':
      case 'boy_friend': {
        const fwd = w.type === 'boy_friend' ? 135 / 48 : 2;
        const count = context.servantCount ? context.servantCount(player) : 0;
        const off = w.type === 'boy_friend' ? (count % 3 - 1) * 1.5 : 0;
        bm.addServant(new Servant(player, w, player.x + off, player.y - player.side * fwd));
        break;
      }
      case 'invisible':
        player.invisibleTime = w.arg_float01 || 5;
        straightAt(ox, oy);
        break;
      case 'charm': {
        const opp = context.opponentOf(player);
        if (opp) opp.charmTime = 3;
        straightAt(ox, oy);
        break;
      }
      case 'stand_wave':
        for (let i = 0; i < 5; i++) {
          add(FireLogic.curve(player, w, forward, w.curve || 0.5, 2 * Math.PI, i * Math.PI / 2));
        }
        break;
      case 'reborn':
        player.transformed = true;
        player.manaLogic.fill();
        break;
      case 'no_action':
        if (context.detonateServants) context.detonateServants(player);
        break;
      case 'v_shape_shot':
        addAll(FireLogic.fan(player, w, forward, [-0.5, 0.5])); break;
      case 'flap_bomb_content':
        addAll(FireLogic.fan(player, w, forward, [-0.3, 0.3])); break;
      default:
        // 未対応typeは直進で代替し、記録に残す
        if (context.noteUnsupported) context.noteUnsupported(w.type);
        if (w.bullet_speed) straightAt(ox, oy);
        break;
    }
  }
}
