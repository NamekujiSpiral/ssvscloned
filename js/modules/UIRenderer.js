import { VIRTUAL_WIDTH, VIRTUAL_HEIGHT, VIRTUAL_BUTTON_WIDTH, VIRTUAL_BUTTON_HEIGHT, COST_SEGMENT_WIDTH, COST_SEGMENT_HEIGHT, COST_SEGMENT_PITCH, MENU_WIDTH, PLAYER_COLORS } from '../constants.js';
import { characters } from '../data/characters.js';

export class UIRenderer {
  constructor(canvas, ctx) {
    this.canvas = canvas;
    this.ctx = ctx;
    this.scaleX = 1;
    this.scaleY = 1;
    this.gontaFont = new FontFace('Gonta', 'url("/ssvscloned/data/FZゴンタかな.otf")');
    this.gontaFont.load().then(font => document.fonts.add(font)).catch(err => console.error('Font load failed:', err));
    window.addEventListener('resize', this.resize.bind(this));
    this.resize();
  }

resize() {

  const w = window.innerWidth;
  const h = window.innerHeight;
  const ratio = VIRTUAL_WIDTH / VIRTUAL_HEIGHT;
  let dw, dh;

  if (w / h > ratio) {
    dh = h;
    dw = Math.round(dh * ratio);
  } else {
    dw = w;
    dh = Math.round(dw / ratio);
  }

  this.canvas.style.width  = dw + 'px';
  this.canvas.style.height = dh + 'px';

  // CSS 中央寄せは CSS に任せる
  this.canvas.style.left = '50%';
  this.canvas.style.top  = '50%';
  this.canvas.style.transform = 'translate(-50%,-50%)';

  const dpr = window.devicePixelRatio || 1;
  const bufW = Math.max(1, Math.round(dw * dpr));
  const bufH = Math.max(1, Math.round(dh * dpr));
  this.canvas.width  = bufW;
  this.canvas.height = bufH;

  this.scaleX = dw / VIRTUAL_WIDTH;
  this.scaleY = dh / VIRTUAL_HEIGHT;

  this.ctx = this.canvas.getContext('2d');

  // 仮想→内部ピクセルの変換を一度だけ設定（これで以降は仮想座標で描ける）
  this.ctx.setTransform(this.scaleX * dpr, 0, 0, this.scaleY * dpr, 0, 0);

  // ピクセルアートなら false
  this.ctx.imageSmoothingEnabled = true;

  // デバッグ出力（必要ならコメントアウト）
  // console.log('resize', {dw, dh, bufW, bufH, dpr, scaleX: this.scaleX, scaleY: this.scaleY, transform: this.ctx.getTransform()});
}




  drawCostBar(player, y) {
    const barH = COST_SEGMENT_HEIGHT;
    const segmentWidth = COST_SEGMENT_PITCH;
    const segmentMargin = COST_SEGMENT_PITCH - COST_SEGMENT_WIDTH;
    const cornerRadius = 6;
    const barY = y;
    const barHeight = barH;
    const verticalMargin = 0;

    const intCost = Math.floor(player.cost);

    // 1. 最背面: うっすい紺色の長方形
    this.ctx.fillStyle = 'rgba(0, 0, 50, 0.2)';
    this.ctx.fillRect(0, barY, VIRTUAL_WIDTH, barHeight);

    // 2. 中間: 10個の角丸長方形 (#2f2f31)
    this.ctx.lineWidth = 4.8;
    for (let i = 0; i < player.maxCost; i++) {
        const x = i * segmentWidth + segmentMargin / 2;
        const w = segmentWidth - segmentMargin;
        
        // 溜まっていない部分
        this.ctx.fillStyle = '#2f2f31';
        this.ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
        
        this.ctx.beginPath();
        this.ctx.roundRect(x, barY + verticalMargin, w, barHeight - verticalMargin * 2, cornerRadius);
        this.ctx.fill();
        this.ctx.stroke();
    }
    
    // 3. 溜まった分だけプレイヤーカラーで表示
    for (let i = 0; i < intCost; i++) {
        const x = i * segmentWidth + segmentMargin / 2;
        const w = segmentWidth - segmentMargin;

        this.ctx.fillStyle = player.color;
        this.ctx.strokeStyle = 'rgba(0, 0, 0, 0.7)';

        this.ctx.beginPath();
        this.ctx.roundRect(x, barY + verticalMargin, w, barHeight - verticalMargin * 2, cornerRadius);
        this.ctx.fill();
        this.ctx.stroke();
    }

    // 4. 最前面: うすいプレイヤーカラーのバー
    const totalProgressWidth = (VIRTUAL_WIDTH / player.maxCost) * player.cost;
    this.ctx.fillStyle = this.hexToRgba(player.color, 0.3); // うすいプレイヤーカラー
    this.ctx.fillRect(0, barY, totalProgressWidth, barHeight);
  }

  draw(p1, p2, pressedButtons, menuOpen, menuX, autoOpponent, fadingButtons = []) {
    this.ctx.save();

    // UI描画
    const bhPx = VIRTUAL_BUTTON_HEIGHT;
    const bwPx = VIRTUAL_BUTTON_WIDTH;
    const buttonPitch = VIRTUAL_WIDTH / 3; // 横ピッチ360、ボタン幅354で間隔6
    this.ctx.textAlign = 'center';

    for (let i = 0; i < 3; i++) {
      const x0 = i * buttonPitch;
      const y0p = 0;
      const y0m = VIRTUAL_HEIGHT - bhPx;
      const skill2 = p2.skills[i];
      const skill1 = p1.skills[i];
      const unlocked2 = p2.pCount >= skill2._cumUnlockP;
      const ready2 = unlocked2 && p2.cost >= skill2.cost && p2.cooldowns[i] <= 0;
      const unlocked1 = p1.pCount >= skill1._cumUnlockP;
      const ready1 = unlocked1 && p1.cost >= skill1.cost && p1.cooldowns[i] <= 0;

      // ボタン背景
      this.ctx.fillStyle = !unlocked2 ? 'rgba(130,130,130,1)' : (!ready2 ? 'rgba(200,200,200,1)' : p2.color);
      this.ctx.fillRect(x0, y0p, bwPx, bhPx);
      this.ctx.fillStyle = !unlocked1 ? 'rgba(130,130,130,1)' : (!ready1 ? 'rgba(200,200,200,1)' : p1.color);
      this.ctx.fillRect(x0, y0m, bwPx, bhPx);

      // ため表示（実測）: 押しているボタンだけ約0.76倍に暗転、約3fで最暗。文字・大きさは不変
      const pressAlpha = (player) => {
        let alpha = 0;
        for (const info of pressedButtons.values()) {
          if (info.player === player && info.idx === i) {
            alpha = Math.max(alpha, 0.24 * Math.min(1, (performance.now() - info.start) / 100));
          }
        }
        for (let k = fadingButtons.length - 1; k >= 0; k--) {
          const f = fadingButtons[k];
          const elapsed = performance.now() - f.start;
          if (elapsed > 133) { fadingButtons.splice(k, 1); continue; } // キャンセル復帰は約4f
          if (f.player === player && f.idx === i) alpha = Math.max(alpha, 0.24 * (1 - elapsed / 133));
        }
        return alpha;
      };
      const alpha2 = pressAlpha(p2);
      if (alpha2 > 0) { this.ctx.fillStyle = `rgba(0,0,0,${alpha2})`; this.ctx.fillRect(x0, y0p, bwPx, bhPx); }
      const alpha1 = pressAlpha(p1);
      if (alpha1 > 0) { this.ctx.fillStyle = `rgba(0,0,0,${alpha1})`; this.ctx.fillRect(x0, y0m, bwPx, bhPx); }

      // 技名
      this.ctx.fillStyle = '#fff';
      this.ctx.font = `${Math.floor(bhPx * 0.22)}px Gonta`;
      this.ctx.fillText(skill2.name, x0 + bwPx / 2, bhPx * 0.3);
      this.ctx.fillText(skill1.name, x0 + bwPx / 2, y0m + bhPx * 0.3);

      // コスト or 必要Pの星形表示
      const starSize = 42 * 2 * 0.8; // =70
      const gap = starSize * 1.2;

      // p2
      if (unlocked2) {
        this.ctx.font = `${Math.floor(bhPx * 0.3)}px Gonta`;
        this.ctx.fillText(skill2.costLabel ?? skill2.cost, x0 + bwPx / 2, bhPx * 0.8);
      } else {
        const maxP = skill2.unlockP;
        const haveP = p2.pCount - (i > 0 ? p2.skills[i - 1]._cumUnlockP : 0);
        const startX = x0 + bwPx / 2 - (gap * (maxP - 1)) / 2;
        for (let s = 0; s < maxP; s++) {
          const cx = startX + s * gap;
          const cy = bhPx * 0.7;
          this.drawStar(cx, cy, starSize / 2, s < haveP ? '#ef8503' : 'rgba(100,100,100,1)');
        }
      }
      // p1
      if (unlocked1) {
        this.ctx.font = `${Math.floor(bhPx * 0.3)}px Gonta`;
        this.ctx.fillText(skill1.costLabel ?? skill1.cost, x0 + bwPx / 2, y0m + bhPx * 0.8);
      } else {
        const maxP = skill1.unlockP;
        const haveP = p1.pCount - (i > 0 ? p1.skills[i - 1]._cumUnlockP : 0);
        const startX = x0 + bwPx / 2 - (gap * (maxP - 1)) / 2;
        for (let s = 0; s < maxP; s++) {
          const cx = startX + s * gap;
          const cy = y0m + bhPx * 0.7;
          this.drawStar(cx, cy, starSize / 2, s < haveP ? '#ef8503' : 'rgba(100,100,100,1)');
        }
      }
    }

    const barH = COST_SEGMENT_HEIGHT;
    const barMargin = 6; // Margin between bar and buttons

    // Player cost bars
    this.drawCostBar(p2, bhPx + barMargin);
    this.drawCostBar(p1, VIRTUAL_HEIGHT - bhPx - barH - barMargin);

    // Text on top of bars
    this.ctx.fillStyle = '#fff';
    this.ctx.font = `${barH * 0.8}px Gonta`;
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    this.ctx.fillText(`${Math.floor(p2.cost)}/${p2.maxCost}`, VIRTUAL_WIDTH / 2, bhPx + barMargin + barH / 2);
    this.ctx.fillText(`${Math.floor(p1.cost)}/${p1.maxCost}`, VIRTUAL_WIDTH / 2, VIRTUAL_HEIGHT - bhPx - barMargin - barH / 2);

    // メニュー描画
    if (menuOpen) {
      this.ctx.fillStyle = 'rgba(0,0,0,0.7)';
      this.ctx.fillRect(menuX, 0, MENU_WIDTH, VIRTUAL_HEIGHT);
      // メニュー固定フォント
      this.ctx.fillStyle = '#fff';
      this.ctx.font = '30px sans-serif';
      this.ctx.textAlign = 'left';
      this.ctx.fillText('設定', menuX + 12, 48);
      // キャラ選択リスト
      characters.forEach((c, i) => {
        const y = 90 + i * 60;
        // キャラ名
        this.ctx.fillStyle = '#fff';
        this.ctx.fillText(c.name, menuX + 12, y);
        // 選択状態
        if (i === window.selectedChar1) {
          this.ctx.fillStyle = PLAYER_COLORS[0];
          this.ctx.fillText('(P1)', menuX + 20 + this.ctx.measureText(c.name).width + 6, y);
        }
        if (i === window.selectedChar2) {
          this.ctx.fillStyle = PLAYER_COLORS[1];
          this.ctx.fillText('(P2)', menuX + 20 + this.ctx.measureText(c.name).width + 36, y);
        }
      });
      // AI項目
      const aiY = 90 + characters.length * 60;
      this.ctx.fillStyle = '#fff';
      this.ctx.fillText(`AI Opponent:`, menuX + 12, aiY);
      this.ctx.fillStyle = autoOpponent ? '#0f0' : '#f00';
      this.ctx.fillText(autoOpponent ? 'ON' : 'OFF', menuX + 180, aiY);

      // わくせい選択
      const planetBaseY = 90 + (characters.length + 2) * 60; // スペースを追加
      const planetNames = [
        'デフォルト',
        'スピードわくせいB',
        'ミラーわくせい',
        'ミラーわくせいB',
        'トランポリンわくせい',
        'トランポリンわくせいB',
        'スピードわくせいD'
      ];

      this.ctx.fillStyle = '#fff';
      this.ctx.fillText('わくせい', menuX + 20, planetBaseY - 30);

      planetNames.forEach((name, index) => {
        const planetY = planetBaseY + index * 60;
        this.ctx.fillStyle = window.selectedPlanets.includes(index) ? '#0f0' : '#fff';
        this.ctx.fillText(name, menuX + 24, planetY);
      });

      // デバッグボタン
      const debugButtonY = planetBaseY + planetNames.length * 100;
      this.ctx.fillStyle = '#fff';
      this.ctx.fillText('時間+10s', menuX + 24, debugButtonY);

      // 閉じるアイコン（白固定）
      this.ctx.fillStyle = '#fff';
      this.ctx.fillText('✕', menuX + MENU_WIDTH - 24, 24);
    }
    this.ctx.restore();
  }

  isButtonPressed(pressedButtons, player, idx) {
    for (const info of pressedButtons.values()) {
      if (info.player === player && info.idx === idx) return true;
    }
    return false;
  }

  drawStar(cx, cy, r, color) {
    this.ctx.save();
    this.ctx.translate(cx, cy);
    this.ctx.beginPath();
    for (let k = 0; k < 5; k++) {
      const ang = (Math.PI * 2 / 5) * k - Math.PI / 2;
      this.ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
      const mid = ang + Math.PI / 5;
      this.ctx.lineTo(Math.cos(mid) * (r / 2), Math.sin(mid) * (r / 2));
    }
    this.ctx.closePath();
    this.ctx.fillStyle = color;
    this.ctx.fill();
    this.ctx.restore();
  }

  hexToRgba(hex, alpha) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
}