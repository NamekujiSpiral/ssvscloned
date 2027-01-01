import { Player } from './classes/Player.js';
import { Bullet } from './classes/Bullet.js';
import { Box } from './classes/Box.js';
import { PItem } from './classes/PItem.js';
import { UIRenderer } from './modules/UIRenderer.js';
import { CollisionDetector } from './modules/CollisionDetector.js';
import { Turret } from './classes/Turret.js';
import { characters } from './data/characters.js';
import {
  VIRTUAL_WIDTH,
  VIRTUAL_HEIGHT,
  VIRTUAL_BUTTON_HEIGHT,
  INITIAL_GAP,
  MOVE_SPEED_PER_P,
  COST_RATE,
  COOLDOWN_DURATION,
  MENU_WIDTH,
  SWIPE_THRESHOLD,
  BREAK_DURATION,
  SPAWN_COUNT,
  SPAWN_TIMES,
  PLAYER_COLORS
} from './constants.js';

(() => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  const uiRenderer = new UIRenderer(canvas, ctx);

  // ゲーム状態
  let gameOver = false;
  let breakTarget = null;
  let breakProgress = 0;

  // 操作記録
  const pressedButtons = new Map();
  const fadingButtons = []; // キャンセル時の暗転フェードアウト（実測約4f）

  // 選択キャラ
  window.selectedChar1 = 8; // P1の選択キャラをグローバルに
  window.selectedChar2 = 3; // P2の選択キャラをグローバルに
  let autoOpponent = false;
  window.selectedPlanets = [0]; // 選択中のわくせい（複数選択可能）

  let p1 = new Player(VIRTUAL_HEIGHT / 2 + INITIAL_GAP / 2, window.selectedChar1, PLAYER_COLORS[0], characters);
  let p2 = new Player(VIRTUAL_HEIGHT / 2 - INITIAL_GAP / 2, window.selectedChar2, PLAYER_COLORS[1], characters);
  const players = [p1, p2];
  let bullets = [];
  let turrets = [];
  let pItems = [];
  let boxes = [];

  let nextSpawn = 0;
  let gameTime = 0;

  // メニュー設定
  let menuOpen = false;
  let menuX = VIRTUAL_WIDTH;
  let swipeStart = null;

  function closeMenu() {
    menuOpen = false;
    menuX = VIRTUAL_WIDTH;
  }

  function dropP(x, y, owner) {
    pItems.push(new PItem(x, y, owner));
  }

  // だんまく（クジラ）横/縦速度比の発射順7周期（実測）
  const DANMAKU_RATIOS = [-0.5, 0, 0.5, -0.75, -0.25, 0.25, 0.75];

  function fire(player, idx, p1, p2) {
    const skill = player.skills[idx];
    if (player.pCount < skill._cumUnlockP) return;
    if (player.cost < skill.cost || player.cooldowns[idx] > 0 || gameOver) return;

    // てんびんショットは全コスト消費。消費量で弾の大きさと速さが決まる
    let tenbinSpent = 0;
    if (skill.behavior === 'tenbinShot') {
      tenbinSpent = Math.min(10, Math.max(1, Math.floor(player.cost)));
      player.cost -= tenbinSpent;
    } else {
      player.cost -= skill.cost;
    }
    player.cooldowns[idx] = COOLDOWN_DURATION;

    // 発射位置（実測、キャラ論理中心基準）: 標準は前方96、スーパーヘヴィ90、だんまく120、デルタ／ヘキサは中心0
    const bx = player.x;
    const forward = (skill.behavior === 'delta' || skill.behavior === 'hexa') ? 0
      : skill.behavior === 'danmaku' ? 120
      : skill.name === 'スーパーヘヴィ' ? 90 : 96;
    let by = player.y + (player === p1 ? -forward : forward);

    if (skill.behavior === 'twin') {
      const ang = 15 * Math.PI / 180;
      const mag = skill.speed;
      const vy = (player === p1 ? -mag * Math.cos(ang) : mag * Math.cos(ang));
      bullets.push(new Bullet(bx, by, mag * Math.sin(ang), vy, player, skill));
      bullets.push(new Bullet(bx, by, -mag * Math.sin(ang), vy, player, skill));
      return;
    }
    if (skill.behavior === 'tripleStar') {
      const sideSpeed = skill.speed;
      const angle = Math.atan(0.3); // 横/縦比0.30（実測）
      const direction = (player === p1 ? -1 : 1);

      // 中央の弾 (スキル本来の速度とサイズ)
      bullets.push(new Bullet(bx, by, 0, direction * skill.speed, player, skill));

      const sideSkill = { ...skill, size: 33 };
      const vx = Math.sin(angle) * sideSpeed;
      const vy = Math.cos(angle) * sideSpeed * direction;
      bullets.push(new Bullet(bx, by, vx, vy, player, sideSkill));
      bullets.push(new Bullet(bx, by, -vx, vy, player, sideSkill));
      return;
    }
    if (skill.behavior === 'trickDouble') {
      const vy = (player === p1 ? -skill.speed : skill.speed);
      bullets.push(new Bullet(bx, by, 0, vy, player, { ...skill, behavior: 'curveLeft' }));
      bullets.push(new Bullet(bx, by, 0, vy, player, { ...skill, behavior: 'curveRight' }));
      return;
    }
    if (skill.behavior === 'placeTurret') {
      // タレットの幅はプレイヤーの幅の40%なので、その半分のオフセットで中央に配置
      const turretWidth = player.width * 0.4;
      turrets.push(new Turret(player.x + player.width / 2 - turretWidth / 2, player));
      return;
    }
    if (skill.behavior === 'shortAim' || skill.behavior === 'turnAim') {
      const targetX = VIRTUAL_WIDTH / 2;
      const targetY = VIRTUAL_HEIGHT / 2;
      const dx = targetX - bx;
      const dy = targetY - by;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const vx = (dx / distance) * skill.speed;
      const vy = (dy / distance) * skill.speed;
      bullets.push(new Bullet(bx, by, vx, vy, player, skill));
      return;
    }
    if (skill.behavior === 'longAim') {
      const targetPlayer = player === p1 ? p2 : p1;
      const targetX = VIRTUAL_WIDTH / 2;
      const targetY = targetPlayer.y;
      const dx = targetX - bx;
      const dy = targetY - by;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const vx = (dx / distance) * skill.speed;
      const vy = (dy / distance) * skill.speed;
      bullets.push(new Bullet(bx, by, vx, vy, player, skill));
      return;
    }
    if (skill.behavior === 'tripleShot') {
      player.multiShot = { remaining: 2, skill: skill, timer: 0.2 };
      bullets.push(new Bullet(bx, by, 0, (player === p1 ? -skill.speed : skill.speed), player, skill));
      return;
    }
    if (skill.behavior === 'eightLegs') {
      player.multiShot = { remaining: 7, skill: skill, timer: 0.2, shotIndex: 1 };
      bullets.push(new Bullet(bx, by, 0, (player === p1 ? -skill.speed : skill.speed), player, { ...skill, shotIndex: 1 }));
      return;
    }
    if (skill.behavior === 'danmaku') {
      player.multiShot = { remaining: 24, skill: skill, timer: 1 / 6, shotIndex: 1 };
      const r = DANMAKU_RATIOS[0];
      const vy = skill.speed / Math.sqrt(1 + r * r) * (player === p1 ? -1 : 1);
      bullets.push(new Bullet(bx, by, Math.abs(vy) * r, vy, player, skill));
      return;
    }
    if (skill.behavior === 'tenbinShot') {
      // 大きさ（消費1〜10、実測。6・7・9・10は5.5中心の対称性からの予測）
      const TENBIN_SIZES = [17, 58, 154, 204, 252, 252, 204, 154, 58, 17];
      const size = TENBIN_SIZES[tenbinSpent - 1];
      const speed = (tenbinSpent <= 2 ? 240 : 260) / 60;
      bullets.push(new Bullet(bx, by, 0, (player === p1 ? -speed : speed), player, { ...skill, size }));
      return;
    }
    if (skill.behavior === 'delta' || skill.behavior === 'hexa') {
      // 隊列弾（実測）: 中心144/s上昇、外側半径min(上限,成長速度×t)、内側は半径1/2、全弾貫通
      // z_k(t) = x0 + i(y0-144t) + (1/2)^(k mod 2) * min(上限,成長速度*t) * exp(i(θ0 + k*360°/弾数 + ωt))
      const params = skill.behavior === 'delta'
        ? { count: 6, radiusMax: 288, radiusGrowth: 192, theta0: Math.PI / 2, omega: 25 * Math.PI / 180 }
        : { count: 12, radiusMax: 480, radiusGrowth: 288, theta0: Math.PI / 6, omega: -30 * Math.PI / 180 };
      const direction = (player === p1 ? -1 : 1);
      for (let k = 0; k < params.count; k++) {
        bullets.push(new Bullet(bx, by, 0, direction * skill.speed, player,
          { ...skill, behavior: 'formation', piercing: true, formation: { ...params, index: k, direction } }));
      }
      return;
    }
    bullets.push(new Bullet(bx, by, 0, (player === p1 ? -skill.speed : skill.speed), player, skill));
  }

  function findNearest(items, player) {
    let minDistance = Infinity;
    let nearestItem = null;
    for (const item of items) {
      const distance = Math.abs(item.x - player.x) + Math.abs(item.y - player.y);
      if (distance < minDistance) {
        minDistance = distance;
        nearestItem = item;
      }
    }
    return nearestItem;
  }

  function decideMove(player) {
    const nearestPItem = findNearest(pItems, player);
    if (nearestPItem) {
      return nearestPItem.x < player.x ? -1 : 1;
    }
    return 0; // 何もしない
  }

  function updateAI(player, dt) {
    player.direction = decideMove(player);
    // AIがスキルを発動するロジックを追加することも可能
    // 例: if (player.cost >= player.skills[0].cost && player.cooldowns[0] <= 0) fire(player, 0);
  }

  function handleInput(e) {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) / uiRenderer.scaleX;
    const y = (e.clientY - rect.top) / uiRenderer.scaleY;

    // メニュースワイプ開始
    if (x > VIRTUAL_WIDTH - SWIPE_THRESHOLD) {
      swipeStart = x;
      return;
    }
    // メニュー外タップで閉じる
    if (menuOpen && x < menuX) {
      closeMenu();
      return;
    }
    // メニュー内部タップ：キャラ / AI / わくせい 選択
    if (menuOpen && x >= menuX) {
      const localX = x - menuX;
      const localY = y;
      // キャラリスト
      characters.forEach((c, i) => {
        const itemY = 90 + i * 60;
        if (localY > itemY - 18 && localY < itemY + 18) {
          if (localX < MENU_WIDTH / 2) window.selectedChar1 = i;
          else window.selectedChar2 = i;
          // 再生成
          p1 = new Player(VIRTUAL_HEIGHT / 2 + INITIAL_GAP / 2, window.selectedChar1, PLAYER_COLORS[0], characters);
          p2 = new Player(VIRTUAL_HEIGHT / 2 - INITIAL_GAP / 2, window.selectedChar2, PLAYER_COLORS[1], characters);
          players[0] = p1;
          players[1] = p2;
        }
      });
      // AIトグル
      const aiY = 90 + characters.length * 60;
      if (localY > aiY - 18 && localY < aiY + 18) {
        autoOpponent = !autoOpponent;
      }
      // わくせい選択
      const planetBaseY = 90 + (characters.length + 2) * 60;
      const planetYPositions = [
        planetBaseY,
        planetBaseY + 60,
        planetBaseY + 120,
        planetBaseY + 180,
        planetBaseY + 240,
        planetBaseY + 300,
        planetBaseY + 360,
      ];

      planetYPositions.forEach((planetY, index) => {
        if (localY > planetY - 18 && localY < planetY + 18) {
          if (index === 0) return; // Planet 0 cannot be deselected
          const planetIndex = window.selectedPlanets.indexOf(index);
          if (planetIndex > -1) {
            window.selectedPlanets.splice(planetIndex, 1);
          } else {
            window.selectedPlanets.push(index);
          }
        }
      });

      // デバッグボタン
      const debugButtonY = planetBaseY + planetYPositions.length * 60;
      if (localY > debugButtonY - 18 && localY < debugButtonY + 18) {
        gameTime += 10;
      }

      // 閉じるアイコン
      if (localY < 30 && localX > MENU_WIDTH - 30) {
        closeMenu();
      }
      return;
    }
    // 以下は元のpointerdown処理
    const idx = Math.floor(x / (VIRTUAL_WIDTH / 3));
    const bh = VIRTUAL_BUTTON_HEIGHT;
    if (y < bh) { pressedButtons.set(e.pointerId, { player: p2, idx, start: performance.now() }); return; }
    if (y > VIRTUAL_HEIGHT - bh) { pressedButtons.set(e.pointerId, { player: p1, idx, start: performance.now() }); return; }
    if (!gameOver) {
      const pl = y > VIRTUAL_HEIGHT / 2 ? p1 : p2;
      if (pl === p2 && autoOpponent) return;
      pl.direction = x < VIRTUAL_WIDTH / 2 ? -1 : 1;
    }
  }

  function handlePointerMove(e) {
    if (swipeStart != null) {
      const dx = (e.clientX - canvas.getBoundingClientRect().left) / uiRenderer.scaleX - swipeStart;
      menuX = VIRTUAL_WIDTH + dx;
      // clamp menuX
      menuX = Math.max(VIRTUAL_WIDTH - MENU_WIDTH, Math.min(menuX, VIRTUAL_WIDTH));
      menuOpen = true;
    }
  }

  function handlePointerUp(e) {
    if (swipeStart != null) {
      swipeStart = null;
      if (menuOpen) {
        if (menuX > VIRTUAL_WIDTH - MENU_WIDTH / 2) closeMenu();
        else menuX = VIRTUAL_WIDTH - MENU_WIDTH;
      }
      return;
    }
    const info = pressedButtons.get(e.pointerId);
    if (info && !gameOver) {
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) / uiRenderer.scaleX;
      const y = (e.clientY - rect.top) / uiRenderer.scaleY;
      const idxUp = Math.floor(x / (VIRTUAL_WIDTH / 3));
      const { player, idx } = info;
      if (player === p2 && autoOpponent) return;
      if (
        (player === p2 && y < VIRTUAL_BUTTON_HEIGHT && idxUp === idx) ||
        (player === p1 && y > VIRTUAL_HEIGHT - VIRTUAL_BUTTON_HEIGHT && idxUp === idx)
      ) {
        fire(player, idx, p1, p2);
      } else {
        // キャンセル: 発射もコスト消費もなく、暗転が約4fで戻る（実測）
        fadingButtons.push({ player, idx, start: performance.now() });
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

  function updateGameLogic(dt) {
    if (gameOver) return;

    const isMirrorPlanet = window.selectedPlanets.includes(2);
    const isMirrorPlanetB = window.selectedPlanets.includes(3);
    const isTrampolinePlanet = window.selectedPlanets.includes(4);
    const isTrampolinePlanetB = window.selectedPlanets.includes(5);

    // 1. 箱の出現
    if (nextSpawn < SPAWN_COUNT && gameTime >= SPAWN_TIMES[nextSpawn]) {
      boxes.push(new Box(nextSpawn));
      nextSpawn++;
    }

    if (autoOpponent) {
      updateAI(p2, dt);
    }

    // 2. 更新
    Player.updatePlayers(dt, gameTime, players, isMirrorPlanet, isTrampolinePlanet, isTrampolinePlanetB);

    players.forEach(player => {
      if (player.multiShot && player.multiShot.remaining > 0) {
        player.multiShot.timer -= dt;
        while (player.multiShot && player.multiShot.remaining > 0 && player.multiShot.timer <= 0) {
          player.multiShot.remaining--;
          // 余りを捨てずに足す。捨てると平均間隔が1/6秒より長くなり軌道の間隔が広がる
          player.multiShot.timer += player.multiShot.skill.behavior === 'danmaku' ? 1 / 6 : 0.2;

          const skill = player.multiShot.skill;
          const bx = player.x;
          const forward = skill.behavior === 'danmaku' ? 120 : 96; // 発射位置（実測）
          let by = player.y + (player === p1 ? -forward : forward);

          let shotSkill = skill;
          if (skill.behavior === 'eightLegs') {
            player.multiShot.shotIndex++;
            shotSkill = { ...skill, shotIndex: player.multiShot.shotIndex };
          }
          
          if (skill.behavior === 'danmaku') {
            player.multiShot.shotIndex++;
            const r = DANMAKU_RATIOS[(player.multiShot.shotIndex - 1) % DANMAKU_RATIOS.length];
            const vy = shotSkill.speed / Math.sqrt(1 + r * r) * (player === p1 ? -1 : 1);
            bullets.push(new Bullet(bx, by, Math.abs(vy) * r, vy, player, shotSkill));
          } else {
            bullets.push(new Bullet(bx, by, 0, (player === p1 ? -shotSkill.speed : shotSkill.speed), player, shotSkill));
          }

          if (player.multiShot.remaining === 0) {
            player.multiShot = null;
          }
        }
      }
    });

    bullets.forEach(b => b.update(dt, isMirrorPlanet, isMirrorPlanetB));
    turrets.forEach(t => t.update(bullets));
    pItems.forEach(pi => pi.update(dt));
    boxes.forEach(box => box.update(dt));

    // 3. 衝突判定
    bullets = bullets.filter(b => {
      let bulletShouldBeRemoved = false; // 弾が削除されるべきかどうかのフラグ

      boxes = boxes.filter(box => {
        if (CollisionDetector.checkBulletBoxCollision(b, box)) {
          if (b.skill.piercing) {
            // 貫通弾も箱を削る。同じ箱は1発につき1回だけ削り、弾は進み続ける
            if (!b.hitBoxes.has(box)) {
              b.hitBoxes.add(box);
              box.shakeDirection = -Math.sign(b.vy);
              box.shakeTime = box.shakeDuration;
              box.hp--;
              if (box.hp <= 0) {
                dropP(box.x, box.y, b.owner);
                return false; // 箱を削除（弾は消えない）
              }
            }
          } else {
            box.shakeDirection = -Math.sign(b.vy);
            box.shakeTime = box.shakeDuration;
            box.hp--;
            if (box.hp <= 0) {
              dropP(box.x, box.y, b.owner);
              bulletShouldBeRemoved = true; // 箱が破壊されたら弾も削除
              return false; // 箱を削除
            }
            bulletShouldBeRemoved = true; // 箱に当たったら弾も削除
          }
        }
        return true; // 箱を残す
      });

      if (bulletShouldBeRemoved) return false; // 弾が削除されるべきならここで削除

      // タレットへの衝突判定
      turrets = turrets.filter(turret => {
        if (b.owner !== turret.player && CollisionDetector.checkBulletTurretCollision(b, turret)) {
          return false; // タレットを破壊
        }
        return true;
      });

      if (bulletShouldBeRemoved) return false;

      // プレイヤーへの衝突判定
      const targetPlayer = b.owner === p1 ? p2 : p1;
      if (CollisionDetector.checkBulletPlayerCollision(b, targetPlayer)) {
        if (!targetPlayer.isHit) {
          targetPlayer.onHit();
          p1.direction = 0;
          p2.direction = 0;
        }
        return false; // 弾を削除
      }

      return !b.isOff();
    });

    // 4. Pアイテム取得とわくせい効果
    players.forEach(pl => {
      pl.speed = pl.baseSpeed;
      pl.costRate = COST_RATE;
    });

    pItems = pItems.filter(pi => {
      let caught = false;
      players.forEach(pl => {
        if (CollisionDetector.checkPItemPlayerCollision(pi, pl)) {
          pl.pCount++;
          caught = true;
        }
      });
      return !caught && !pi.isOff();
    });

    players.forEach(pl => {
        pl.speed = Math.min(pl.maxSpeed, pl.baseSpeed + (MOVE_SPEED_PER_P / 60) * pl.pCount);
    });

    if (window.selectedPlanets.includes(1)) {
        players.forEach(pl => {
            pl.costRate *= 1.5;
        });
    }
    if (window.selectedPlanets.includes(6)) {
        players.forEach(pl => {
            pl.costRate *= 1.5;
            pl.speed *= 1.5;
        });
    }

    // 5. ゲームオーバー判定
    players.forEach(player => {
      if (!player.alive && !gameOver) {
        gameOver = true;
        breakTarget = players.find(p => p.alive);
      }
    });
  }

  function drawGameElements(dt) {
    ctx.save();

    // 描画順序: 箱 → キャラクター → 弾 → Pアイテム
    boxes.forEach(box => box.draw(ctx));
    turrets.forEach(t => t.draw(ctx));
    p1.draw(ctx);
    p2.draw(ctx);
    bullets.forEach(b => b.draw(ctx));
    pItems.forEach(pi => pi.draw(ctx));

    if (gameOver && breakTarget) {
      breakProgress += dt;
      const t = Math.min(1, breakProgress / BREAK_DURATION);
      // drawGameElements内でctx.scaleが適用されているため、ここではscaleを考慮しない
      // breakTarget.draw(ctx, 1 - t, 1 - t); // この行は不要になりました
      if (t >= 1) {
        ctx.restore(); // ゲーム要素のスケールを元に戻す
        // ゲームオーバー画面表示
        ctx.clearRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);
        ctx.fillStyle = 'black';
        ctx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);
        ctx.fillStyle = 'white';

        // テキストのフォントサイズと位置をVIRTUAL_HEIGHTに基づいて調整
        const winTextFontSize = VIRTUAL_HEIGHT * 0.08; // 例: 高さの8%に調整
        const restartTextFontSize = VIRTUAL_HEIGHT * 0.04; // 例: 高さの4%に調整

        ctx.font = `bold ${winTextFontSize}px Arial`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText((breakTarget === p1 ? '下側' : '上側') + 'の勝利！', VIRTUAL_WIDTH / 2, VIRTUAL_HEIGHT * 0.4);

        // リスタートボタン
        ctx.font = `bold ${restartTextFontSize}px Arial`;
        ctx.fillText('クリックしてリスタート', VIRTUAL_WIDTH / 2, VIRTUAL_HEIGHT * 0.6);

        canvas.onclick = () => location.reload();
        return;
      }
    }
    ctx.restore();
  }

  let last = performance.now();
  function loop(now) {
    const dt = (now - last) / 1000;
    last = now;
    gameTime += dt;

    ctx.clearRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT); // 画面クリアをここで行う

    updateGameLogic(dt);
    drawGameElements(dt);
    uiRenderer.draw(p1, p2, pressedButtons, menuOpen, menuX, autoOpponent, fadingButtons);

    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
