import { Bullet, bulletSizeWorld } from './Bullet.js';
import { FireLogic } from './FireLogic.js';
import { FireBezierLogic } from './FireBezierLogic.js';
import { FireEllipseLogic } from './FireEllipseLogic.js';
import { FireTweenLogic } from './FireTweenLogic.js';
import { Servant } from './Servant.js';
import { WeaponMasterById } from '../data/WeaponMaster.js';
import { TransformedCharacters } from '../data/CharacterMaster.js';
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
        if (!origin && (w.weapon_id === 7700 || w.weapon_id === 7701) && context.commandServants) context.commandServants(player);
        break;
      }
      case 'super_heavy':
        add(FireLogic.straight(player, w, forward)); break;
      case 'hyper_shot': // 溜め1.7秒（arg_float01と読む仮）
        bm.schedule(w.arg_float01 || 1.7, () => add(FireLogic.straight(player, w, forward)));
        break;
      case 'barrage': {
        const offset = w.arg_string01 === 'training' ? this.cycle++ : 0; // れんしゅうは使うたび内容が変わる（仮）
        scheduleRapid(w.bullet_count, 1 / 6, i => {
          add(FireLogic.barrageShot(player, w, forward, DANMAKU_RATIOS[(i + offset) % 7]));
        });
        break;
      }
      case 'straight_rapid':
        scheduleRapid(w.bullet_count, w.arg_float01 || 0.15, () => add(FireLogic.straight(player, w, forward)));
        break;
      case 'happon': {
        // はっぽんあし実測の横速度から逆算した振幅列。じゅっぽんは同じ列を伸ばす仮置き
        const amps = [0, 0.23, 0.45, 0.69, 0.46, 0.57, 0.69, 0.80, 0.91, 1.02];
        scheduleRapid(w.bullet_count, 1 / 6, i => {
          const p = FireLogic.launchPos(player, forward);
          add(new Bullet(p.x, p.y, 0, -player.side * w.bullet_speed, player, w,
            { kind: 'curve', amp: amps[i % amps.length], freq: 2 * Math.PI }));
        });
        break;
      }
      case 'triple_stars':
        addAll(FireLogic.stars(player, w, forward, [-0.3, 0, 0.3])); break;
      case 'five_stars':
        addAll(FireLogic.stars(player, w, forward, [-0.8, -0.4, 0, 0.4, 0.8])); break;
      case 'bloom_shot_x': { // ハテナスターズ: 消費で弾数が増える扇（対応式は仮）
        const n = 2 * Math.max(1, spent) + 1;
        const ratios = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * (w.arg_float01 || 0.25));
        addAll(FireLogic.stars(player, w, forward, ratios));
        break;
      }
      case 'triangle':
        addAll(FireLogic.formation(player, w, w.bullet_count,
          (w.arg_int01 || 3) * 2, (w.arg_float02 || 2) * 2,
          w.bullet_count === 6 ? Math.PI / 2 : Math.PI / 6,
          -(w.arg_float01 || 0)));
        break;
      case 'moon_spread':
        addAll(FireLogic.carousel(player, w, forward, w.bullet_count, 5, w.bullet_speed, -(w.arg_float01 || 19), 0, 0)); // 中心固定・半径上限5は仮
        break;
      case 'ink_spread':
        context.addEffect({ kind: 'ink', life: 157 / 30, owner: player });
        addAll(FireLogic.carousel(player, w, forward, w.bullet_count, 5, w.bullet_speed, -(w.arg_float01 || 10), 0, 0));
        break;
      case 'harpe_carousel':
        addAll(FireLogic.carousel(player, w, forward, w.arg_int01 || 8, 4, 2, w.arg_float01 || 30, 0, w.bullet_speed)); // ハルパー8発（仮）
        break;
      case 'spread_shot': { // 全方向放射
        const p = origin || FireLogic.launchPos(player, forward);
        for (let i = 0; i < w.bullet_count; i++) {
          const a = i * 2 * Math.PI / w.bullet_count;
          add(new Bullet(p.x, p.y, w.bullet_speed * Math.sin(a),
            -player.side * w.bullet_speed * Math.cos(a), player, w));
        }
        break;
      }
      case 'multi_speed_shot':
        for (let i = 0; i < w.bullet_count; i++) {
          straightAt(ox, oy, w.bullet_speed + i * (w.arg_float01 || 2.5));
        }
        break;
      case 'multi_speed_shot2': // あわスプレー: 4方向×速度差3列（仮）
        for (const r of [-0.3, -0.1, 0.1, 0.3])
          for (const v of [2, 4.5, 7]) addAll(FireLogic.fan(player, w, forward, [r], v));
        break;
      case 'multi_speed_spread': // あわはなび: 11方向×速度差3段（仮）
        for (let i = 0; i < w.bullet_count; i++)
          for (const v of [2, 3, 4]) addAll(FireLogic.fan(player, w, forward, [-1 + i * 0.2], v));
        break;
      case 'double_curve':
        add(FireLogic.curve(player, w, forward, w.arg_float01 || 1, 2 * Math.PI, 0.42));
        add(FireLogic.curve(player, w, forward, w.arg_float02 || -1, 2 * Math.PI, 0.42));
        break;
      case 'waver_shot':
        add(FireLogic.curve(player, w, forward, w.curve || 2, 2 * Math.PI * (w.arg_float01 || 0.5)));
        break;
      case 'expanding_curve': {
        const p = FireLogic.launchPos(player, forward);
        add(new Bullet(p.x, p.y, 0, -player.side * w.bullet_speed, player, w,
          { kind: 'expandingCurve', ampRate: (w.arg_float02 || 2) / 4, freq: Math.PI }));
        break;
      }
      case 'side_attack': // 両サイド合計4発、真前方（横オフセットは仮）
        for (const off of [-1.5, -0.5, 0.5, 1.5]) straightAt(ox + off, oy);
        break;
      case 'banana_shot':
        add(FireTweenLogic.banana(player, w, forward, 1)); break;
      case 'double_banana':
        add(FireTweenLogic.banana(player, w, forward, 1));
        add(FireTweenLogic.banana(player, w, forward, -1));
        break;
      case 'trick':
        add(FireTweenLogic.trick(player, w, forward, w.arg_float01 || -0.2)); break;
      case 'trick_double':
        add(FireTweenLogic.trick(player, w, forward, w.arg_float01 || -0.2));
        add(FireTweenLogic.trick(player, w, forward, w.arg_float02 || 0.2));
        break;
      case 'twin_shot':
        addAll(FireLogic.fan(player, w, forward, [-(w.arg_float01 || 0.3), w.arg_float01 || 0.3]));
        break;
      case 'trick_size':
        add(FireTweenLogic.balloon(player, w, forward)); break;
      case 'flap_shot': {
        const speed = (w.bullet_speed || 5) + (w.arg_float02 || 5); // 実測480=10
        for (const s of [-1, 1]) {
          const vy = -player.side * speed / Math.sqrt(1 + 0.125 ** 2);
          add(new Bullet(ox + s * 0.5, oy, Math.abs(vy) * s * 0.125, vy, player, w));
        }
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
            { kind: 'curve', amp: 1, freq: 2, phase: 5.3, size: r === 0 ? bulletSizeWorld(3) : bulletSizeWorld(2) }));
        });
        break;
      }
      case 'x_size_libra': {
        const size = TENBIN_SIZES[Math.min(10, Math.max(1, spent)) - 1];
        straightAt(ox, oy, spent >= 3 ? 5.5 : w.bullet_speed, { kind: 'linear', size }); // 消費3以上約260の実測（要再測）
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
      case 'double_knife': // 左だけ貫通、レーン±1.25（実測）
        scheduleRapid(2, 10 / 30, i => {
          const side = i === 0 ? -1 : 1;
          const b = new Bullet(player.x, player.y - player.side * forward, 0,
            -player.side * w.bullet_speed, player, w, { kind: 'knife', side });
          if (side < 0) b.piercing = true;
          add(b);
        });
        break;
      case 'multi_slash': // 6発・5f間隔・左右交差（仮）
        scheduleRapid(6, 1 / 6, i => addAll(FireLogic.fan(player, w, forward, [i % 2 ? -0.4 : 0.4])));
        break;
      case 'sonar': // 外側4発＋内側1発の回転隊列（仮）
        addAll(FireLogic.carousel(player, w, forward, 4, 1.5, 10, 60, 0, w.bullet_speed));
        addAll(FireLogic.carousel(player, w, forward, 1, 0.75, 10, -120, 0, w.bullet_speed));
        break;
      case 'torpedo': // 両サイド±3の加速レーン（仮）
        for (const off of [-3, 3]) {
          add(new Bullet(ox + off, oy, 0, -player.side * 2, player, w,
            { kind: 'accel', v0: 2, accel: 4, maxSpeed: w.bullet_speed }));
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
        scheduleRapid(w.bullet_count, 1 / 6, i => {
          addAll(FireLogic.fan(player, w, forward, [BAD_CONTROL_RATIOS[(this.cycle + i) % 7]]));
        });
        this.cycle += w.bullet_count;
        break;
      case 'whimsy_shot': {
        const kind = this.cycle++ % 4;
        if (kind === 0) add(FireLogic.straight(player, w, forward));
        else if (kind === 1) add(FireLogic.curve(player, w, forward, 1.25));
        else if (kind === 2) { const b = FireLogic.straight(player, w, forward); b.ghost = 1; add(b); }
        else { const b = FireLogic.straight(player, w, forward); b.piercing = true; add(b); }
        break;
      }
      case 'shot_wall':
      case 'kill_wall':
      case 'leader_wall':
      case 'egg_wall':
      case 'boy_friend': {
        const fwd = w.type === 'boy_friend' ? 2.81 : w.weapon_id === 2503 ? 3.17 : 3; // 設置前方約3（実測）
        const count = context.servantCount ? context.servantCount(player) : 0;
        const off = w.type === 'boy_friend' ? (count % 3 - 1) * 1.5 : 0;
        // leader_wallはID+1が設置物本体、boy_friendはファン7010-7012を順に置く
        let servantRow = w;
        if (w.type === 'leader_wall') servantRow = WeaponMasterById.get(w.weapon_id + 1) || w;
        if (w.type === 'boy_friend') servantRow = WeaponMasterById.get(7010 + (this.cycle++ % 3)) || w;
        bm.addServant(new Servant(player, servantRow, player.x + off, player.y - player.side * fwd));
        break;
      }
      case 'invisible':
        player.invisibleTime = w.arg_float01 || 5;
        break;
      case 'charm': // 当たると左右反転（持続5秒は仮）
        straightAt(ox, oy, w.bullet_speed, { kind: 'linear', charm: 5 });
        break;
      case 'stand_wave': // ファンのウェーブ（仮）: 発射横位置が波打つ12発
        scheduleRapid(12, 0.15, i => {
          const p = FireLogic.launchPos(player, forward);
          add(new Bullet(p.x + 6 * Math.sin(2 * Math.PI * i / 12), p.y, 0,
            -player.side * w.bullet_speed, player, w,
            { kind: 'curve', amp: w.curve || 0.5, freq: 2 * Math.PI }));
        });
        break;
      case 'reborn': {
        player.transformed = true;
        const baphomet = TransformedCharacters[0];
        if (baphomet) {
          player.character = baphomet;
          player.weapons = baphomet.skills.map(sk => new Weapon(WeaponMasterById.get(sk.weapon_id)));
          player.skills = player.weapons.map(x => x.row);
        }
        break;
      }
      case 'last_boss': // ダークリーダー: 4発ドリル＋ゴートへ号令
        scheduleRapid(4, 0.15, () => straightAt(player.x, player.y - player.side * forward, w.bullet_speed,
          { kind: 'linear', size: bulletSizeWorld(2) }));
        if (context.commandServants) context.commandServants(player);
        break;
      case 'dark_collapse': // ダークマター: 数値はコード側のため近似
        addAll(FireLogic.carousel(player, { ...w, bullet_speed: 3 }, forward, 12, 3, 1.5, 30));
        break;
      case 'simple_collapse_dark':
        scheduleRapid(w.arg_int01 || 5, 0.2, () => straightAt(ox, oy, 7,
          { kind: 'linear', size: bulletSizeWorld(2) }));
        break;
      case 'no_action':
        if (context.detonateServants) context.detonateServants(player);
        break;
      case 'v_shape_shot': // ライオンボム内容物: V字2発（比は仮）
        for (const r of [-0.3, 0.3]) {
          const vy = -player.side * w.bullet_speed / Math.sqrt(1 + r * r);
          add(new Bullet(ox, oy, Math.abs(vy) * r, vy, player, w));
        }
        break;
      case 'flap_bomb_content': { // タマゴボム内容物: はばたき形（仮）
        const speed = (w.bullet_speed || 3) + (w.arg_float02 || 5);
        for (const s of [-1, 1]) {
          const vy = -player.side * speed / Math.sqrt(1 + 0.125 ** 2);
          add(new Bullet(ox + s * 0.5, oy, Math.abs(vy) * s * 0.125, vy, player, w));
        }
        break;
      }
      default:
        // 未対応typeは直進で代替し、記録に残す
        if (context.noteUnsupported) context.noteUnsupported(w.type);
        if (w.bullet_speed) straightAt(ox, oy);
        break;
    }
  }
}
