import { PlayerLogic } from './core/PlayerLogic.js';
import { BattleTimeManager } from './core/BattleTimeManager.js';
import { ModeManager } from './core/ModeManager.js';
import { StageParam } from './core/StageParam.js';
import { BulletManager } from './core/BulletManager.js';
import { Weapon } from './core/Weapon.js';
import { BoxDeckLogic } from './core/BoxDeckLogic.js';
import { ItemSpawnManager } from './core/ItemSpawnManager.js';
import { PowerupItem } from './core/PowerupItem.js';
import { UIRenderer } from './modules/UIRenderer.js';
import { CollisionDetector } from './modules/CollisionDetector.js';
import { characters } from './data/characters.js';
import { WeaponMasterById } from './data/WeaponMaster.js';
import { WORLD_WIDTH, WORLD_HEIGHT, BUTTON_HEIGHT, MENU_WIDTH, SWIPE_THRESHOLD, BREAK_DURATION, PLAYER_COLORS } from './constants.js';

(() => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const uiRenderer = new UIRenderer(canvas, ctx);

  const battleTime = new BattleTimeManager();
  const modeManager = new ModeManager();
  const stageParam = new StageParam();
  const boxDeckLogic = new BoxDeckLogic(stageParam);
  const itemSpawnManager = new ItemSpawnManager(battleTime, modeManager, stageParam, boxDeckLogic);
  const bulletManager = new BulletManager();

  let gameOver = false;
  let breakTarget = null;
  let breakProgress = 0;
  const pressedButtons = new Map();
  const fadingButtons = [];
  const unsupportedTypes = new Set();

  window.selectedChar1 = 1;  // タコ
  window.selectedChar2 = 12; // ピエロ
  let autoOpponent = false;
  window.selectedPlanets = [0];
  stageParam.planets = window.selectedPlanets;

  let p1 = new PlayerLogic(-1, characters[window.selectedChar1], PLAYER_COLORS[0]);
  let p2 = new PlayerLogic(1, characters[window.selectedChar2], PLAYER_COLORS[1]);
  const players = [p1, p2];
  let boxes = [];
  let pItems = [];

  let menuOpen = false;
  let menuX = WORLD_WIDTH;
  let swipeStart = null;
  function closeMenu() { menuOpen = false; menuX = WORLD_WIDTH; }

  const context = {
    bulletManager,
    opponentOf: player => (player === p1 ? p2 : p1),
    addEffect: effect => bulletManager.effects.push(effect),
    noteUnsupported: type => unsupportedTypes.add(type),
    servantCount: player => bulletManager.servants.filter(s => s.owner === player).length,
    fireServantWeapon: servant => {
      const cycle = servant.cycle || 0;
      servant.cycle = cycle + 1;
      Weapon.fireInternal(servant.owner, servant.weapon.arg_int01,
        { x: servant.x, y: servant.y }, { ...context, servantCycle: () => cycle });
    },
    hatchServant: servant => {
      const row = WeaponMasterById.get(servant.weapon.arg_int01);
      if (row) { servant.weapon = row; servant.interval = row.arg_int02 || null; servant.timer = servant.interval; }
    },
    commandServants: player => {
      for (const s of bulletManager.servants.filter(s => s.owner === player && (s.weapon.weapon_id === 7711 || s.weapon.weapon_id === 7771))) {
        context.fireServantWeapon(s);
      }
    },
    detonateServants: player => {
      for (const s of bulletManager.servants.filter(s => s.owner === player)) {
        if (s.weapon.arg_int01) context.fireServantWeapon(s);
        s.dead = true;
      }
    },
  };

  function fire(player, idx) {
    if (gameOver || !player.isUnlocked(idx)) return;
    player.weapons[idx].fire(player, context);
  }

  function resetPlayers() {
    p1 = new PlayerLogic(-1, characters[window.selectedChar1], PLAYER_COLORS[0]);
    p2 = new PlayerLogic(1, characters[window.selectedChar2], PLAYER_COLORS[1]);
    players[0] = p1; players[1] = p2;
  }

  function handleInput(e) {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) / uiRenderer.scaleX;
    const y = (e.clientY - rect.top) / uiRenderer.scaleY;
    if (x > WORLD_WIDTH - SWIPE_THRESHOLD) { swipeStart = x; return; }
    if (menuOpen && x < menuX) { closeMenu(); return; }
    if (menuOpen && x >= menuX) {
      const localX = x - menuX;
      characters.forEach((c, i) => {
        const itemY = 1.9 + i * 0.82;
        if (Math.abs(y - itemY) < 0.41) {
          if (localX < MENU_WIDTH / 2) window.selectedChar1 = i;
          else window.selectedChar2 = i;
          resetPlayers();
        }
      });
      const aiY = 1.9 + characters.length * 0.82;
      if (Math.abs(y - aiY) < 0.41) autoOpponent = !autoOpponent;
      const planetBaseY = aiY + 1.2;
      for (let index = 0; index < 7; index++) {
        if (Math.abs(y - (planetBaseY + index * 0.82)) < 0.41 && index !== 0) {
          const at = window.selectedPlanets.indexOf(index);
          if (at > -1) window.selectedPlanets.splice(at, 1);
          else window.selectedPlanets.push(index);
        }
      }
      if (Math.abs(y - (planetBaseY + 7 * 0.82 + 0.4)) < 0.41) battleTime.time += 10;
      if (y < 0.7 && localX > MENU_WIDTH - 0.7) closeMenu();
      return;
    }
    const idx = Math.min(2, Math.floor(x / (WORLD_WIDTH / 3)));
    if (y < BUTTON_HEIGHT) { pressedButtons.set(e.pointerId, { player: p2, idx, start: performance.now() }); return; }
    if (y > WORLD_HEIGHT - BUTTON_HEIGHT) { pressedButtons.set(e.pointerId, { player: p1, idx, start: performance.now() }); return; }
    if (!gameOver) {
      const pl = y > WORLD_HEIGHT / 2 ? p1 : p2;
      if (pl === p2 && autoOpponent) return;
      pl.direction = x < WORLD_WIDTH / 2 ? -1 : 1;
    }
  }
  function handlePointerMove(e) {
    if (swipeStart != null) {
      const dx = (e.clientX - canvas.getBoundingClientRect().left) / uiRenderer.scaleX - swipeStart;
      menuX = Math.max(WORLD_WIDTH - MENU_WIDTH, Math.min(WORLD_WIDTH, WORLD_WIDTH + dx));
      menuOpen = true;
    }
  }
  function handlePointerUp(e) {
    if (swipeStart != null) {
      swipeStart = null;
      if (menuOpen) {
        if (menuX > WORLD_WIDTH - MENU_WIDTH / 2) closeMenu();
        else menuX = WORLD_WIDTH - MENU_WIDTH;
      }
      return;
    }
    const info = pressedButtons.get(e.pointerId);
    if (info && !gameOver) {
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) / uiRenderer.scaleX;
      const y = (e.clientY - rect.top) / uiRenderer.scaleY;
      const idxUp = Math.min(2, Math.floor(x / (WORLD_WIDTH / 3)));
      const { player, idx } = info;
      if (!(player === p2 && autoOpponent)) {
        if ((player === p2 && y < BUTTON_HEIGHT && idxUp === idx) ||
            (player === p1 && y > WORLD_HEIGHT - BUTTON_HEIGHT && idxUp === idx)) {
          fire(player, idx);
        } else {
          fadingButtons.push({ player, idx, start: performance.now() });
        }
      }
    }
    pressedButtons.delete(e.pointerId);
  }
  function handlePointerCancel(e) {
    swipeStart = null;
    const info = pressedButtons.get(e.pointerId);
    if (info) fadingButtons.push({ player: info.player, idx: info.idx, start: performance.now() });
    pressedButtons.delete(e.pointerId);
  }
  canvas.addEventListener('pointerdown', handleInput);
  canvas.addEventListener('pointermove', handlePointerMove);
  canvas.addEventListener('pointerup', handlePointerUp);
  canvas.addEventListener('pointercancel', handlePointerCancel);

  function updateAI(player) {
    let nearest = null, best = Infinity;
    for (const pi of pItems) {
      const d = Math.abs(pi.x - player.x);
      if (d < best) { best = d; nearest = pi; }
    }
    player.direction = nearest ? (nearest.x < player.x ? -1 : 1) : 0;
  }

  function updateGameLogic(dt) {
    if (gameOver) return;
    battleTime.update(dt);
    stageParam.planets = window.selectedPlanets;
    boxes.push(...itemSpawnManager.update(dt));
    if (autoOpponent) updateAI(p2);
    for (const pl of players) pl.update(dt, battleTime, stageParam);
    bulletManager.update(dt, {
      ...context,
      mirrorPlanet: stageParam.planets.includes(2),
    });
    // 設置物は同種同時最大3体（仮）
    for (const pl of players) {
      const byType = {};
      for (const s of bulletManager.servants.filter(s => s.owner === pl)) {
        (byType[s.weapon.type] ||= []).push(s);
      }
      for (const list of Object.values(byType)) while (list.length > 3) list.shift().dead = true;
    }
    bulletManager.servants = bulletManager.servants.filter(s => !s.dead);
    for (const box of boxes) box.update(dt);
    for (const pi of pItems) pi.update(dt);

    bulletManager.bullets = bulletManager.bullets.filter(b => {
      let removed = false;
      boxes = boxes.filter(box => {
        if (!CollisionDetector.checkBulletBoxCollision(b, box)) return true;
        if (b.piercing) {
          if (!b.hitBoxes.has(box)) {
            b.hitBoxes.add(box);
            if (box.hit(-Math.sign(b.vy) || 1)) {
              pItems.push(new PowerupItem(box.x, box.y, b.owner, box.isHealP));
              return false;
            }
          }
          return true;
        }
        if (box.hit(-Math.sign(b.vy) || 1)) {
          pItems.push(new PowerupItem(box.x, box.y, b.owner, box.isHealP));
          removed = true;
          return false;
        }
        removed = true;
        return true;
      });
      if (removed) return false;
      // 設置物への判定
      for (const s of bulletManager.servants) {
        if (b.owner !== s.owner && !s.dead && CollisionDetector.checkBulletServantCollision(b, s)) {
          if (b.piercing && b.hitServants.has(s)) continue;
          b.hitServants.add(s);
          if (s.weapon.type === 'kill_wall' && s.weapon.arg_int01) context.fireServantWeapon(s);
          s.dead = true;
          if (!b.piercing) removed = true;
          break;
        }
      }
      bulletManager.servants = bulletManager.servants.filter(s => !s.dead);
      if (removed) return false;
      // ブーメランキャッチ: 戻ってきた弾を自機で受けると1コスト回復
      if (b.motion.boomerang && b.life > 4 && Math.abs(b.x - b.owner.x) < 1 && Math.abs(b.y - b.owner.y) < 2) {
        b.owner.manaLogic.gain(1);
        return false;
      }
      const target = b.owner === p1 ? p2 : p1;
      if (b.motion.charm && CollisionDetector.checkBulletPlayerCollision(b, target)) {
        target.charmTime = b.motion.charm;
        return false;
      }
      if (CollisionDetector.checkBulletPlayerCollision(b, target)) {
        if (!target.isHit) {
          target.onHit();
          p1.direction = 0; p2.direction = 0;
        }
        return false;
      }
      return !b.isOff();
    });
    boxes = boxes.filter(box => !box.isOff());
    pItems = pItems.filter(pi => {
      for (const pl of players) {
        if (CollisionDetector.checkPItemPlayerCollision(pi, pl)) {
          pl.pCount++;
          if (pi.isHealP) pl.manaLogic.fill(); // 青P: 取得瞬間にコスト満タン
          return false;
        }
      }
      return !pi.isOff();
    });
    for (const pl of players) {
      if (!pl.alive && !gameOver) {
        gameOver = true;
        breakTarget = players.find(p => p.alive);
      }
    }
  }

  function drawGameElements(dt) {
    uiRenderer.applyWorldTransform();
    const ctx2 = ctx;
    for (const box of boxes) box.draw(ctx2);
    for (const s of bulletManager.servants) s.draw(ctx2);
    p1.draw(ctx2); p2.draw(ctx2);
    for (const b of bulletManager.bullets) b.draw(ctx2);
    for (const pi of pItems) pi.draw(ctx2);
    // イカスミ: 画面全体を覆う墨
    for (const e of bulletManager.effects) {
      if (e.kind !== 'ink') continue;
      ctx2.fillStyle = 'rgba(20,20,30,0.92)';
      const blobs = [[-7,10,4],[-2,13,5],[4,11,4.5],[8,14,3.5],[-6,-2,5],[0,0,6],[7,-3,5],[-4,-12,4.5],[3,-13,5]];
      for (const [x, y, r] of blobs) {
        ctx2.beginPath(); ctx2.arc(x, y, r, 0, Math.PI * 2); ctx2.fill();
      }
    }
    if (gameOver && breakTarget) {
      breakProgress += dt;
      if (breakProgress >= BREAK_DURATION) {
        uiRenderer.applyUITransform();
        ctx.fillStyle = 'black';
        ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
        ctx.fillStyle = 'white';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = `bold ${WORLD_HEIGHT * 0.08}px Arial`;
        ctx.fillText((breakTarget === p1 ? '下側' : '上側') + 'の勝利！', WORLD_WIDTH / 2, WORLD_HEIGHT * 0.4);
        ctx.font = `bold ${WORLD_HEIGHT * 0.04}px Arial`;
        ctx.fillText('クリックしてリスタート', WORLD_WIDTH / 2, WORLD_HEIGHT * 0.6);
        canvas.onclick = () => location.reload();
      }
    }
  }

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    uiRenderer.applyUITransform();
    ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    updateGameLogic(dt);
    drawGameElements(dt);
    uiRenderer.draw(p1, p2, pressedButtons, menuOpen, menuX, autoOpponent, fadingButtons);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
