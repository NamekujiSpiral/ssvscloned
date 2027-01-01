import { WORLD_WIDTH, WORLD_HEIGHT, BUTTON_WIDTH, BUTTON_HEIGHT, BUTTON_PITCH, COST_SEGMENT_WIDTH, COST_SEGMENT_HEIGHT, COST_SEGMENT_PITCH, MENU_WIDTH, PLAYER_COLORS } from '../constants.js';
import { characters } from '../data/characters.js';

// UI座標: x 0..22.5, y 0..40（上から）。表示時に解像度へ合わせる。
export class UIRenderer {
  constructor(canvas, ctx) {
    this.canvas = canvas; this.ctx = ctx;
    this.scaleX = 1; this.scaleY = 1;
    this.gontaFont = new FontFace('Gonta', 'url("/ssvscloned/data/FZゴンタかな.otf")');
    this.gontaFont.load().then(f => document.fonts.add(f)).catch(() => {});
    window.addEventListener('resize', this.resize.bind(this));
    this.resize();
  }
  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    const ratio = WORLD_WIDTH / WORLD_HEIGHT;
    let dw, dh;
    if (w / h > ratio) { dh = h; dw = Math.round(dh * ratio); }
    else { dw = w; dh = Math.round(dw / ratio); }
    this.canvas.style.width = dw + 'px';
    this.canvas.style.height = dh + 'px';
    this.canvas.style.left = '50%'; this.canvas.style.top = '50%';
    this.canvas.style.transform = 'translate(-50%,-50%)';
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.max(1, Math.round(dw * dpr));
    this.canvas.height = Math.max(1, Math.round(dh * dpr));
    this.scaleX = dw / WORLD_WIDTH;
    this.scaleY = dh / WORLD_HEIGHT;
    this.dpr = dpr; this.dw = dw; this.dh = dh;
    this.ctx = this.canvas.getContext('2d');
  }
  // ワールド座標（x -11.25..11.25, y -20..20 上向き）で描く変換
  applyWorldTransform() {
    const s = this.scaleX * this.dpr;
    this.ctx.setTransform(s, 0, 0, -s, this.canvas.width / 2, this.canvas.height / 2);
  }
  applyUITransform() {
    const s = this.scaleX * this.dpr;
    this.ctx.setTransform(s, 0, 0, s, 0, 0);
  }
  drawCostBar(player, y) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(0,0,50,0.2)';
    ctx.fillRect(0, y, WORLD_WIDTH, COST_SEGMENT_HEIGHT);
    for (let i = 0; i < player.maxCost; i++) {
      const x = i * COST_SEGMENT_PITCH + (COST_SEGMENT_PITCH - COST_SEGMENT_WIDTH) / 2;
      ctx.fillStyle = i < Math.floor(player.cost) ? player.color : '#2f2f31';
      ctx.beginPath();
      ctx.roundRect(x, y, COST_SEGMENT_WIDTH, COST_SEGMENT_HEIGHT, 0.125);
      ctx.fill();
    }
    ctx.fillStyle = this.hexToRgba(player.color, 0.3);
    ctx.fillRect(0, y, WORLD_WIDTH / player.maxCost * player.cost, COST_SEGMENT_HEIGHT);
  }
  draw(p1, p2, pressedButtons, menuOpen, menuX, autoOpponent, fadingButtons = []) {
    this.applyUITransform();
    const ctx = this.ctx;
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let i = 0; i < 3; i++) {
      const x0 = i * BUTTON_PITCH;
      for (const [player, y0] of [[p2, 0], [p1, WORLD_HEIGHT - BUTTON_HEIGHT]]) {
        const weapon = player.weapons[i];
        const unlocked = player.isUnlocked(i);
        const ready = unlocked && weapon.canFire(player);
        ctx.fillStyle = !unlocked ? 'rgba(130,130,130,1)' : (!ready ? 'rgba(200,200,200,1)' : player.color);
        ctx.fillRect(x0, y0, BUTTON_WIDTH, BUTTON_HEIGHT);
        // ため表示: 約3fで0.24暗転、キャンセル復帰約4f
        let alpha = 0;
        for (const info of pressedButtons.values()) {
          if (info.player === player && info.idx === i) {
            alpha = Math.max(alpha, 0.24 * Math.min(1, (performance.now() - info.start) / 100));
          }
        }
        for (let k = fadingButtons.length - 1; k >= 0; k--) {
          const f = fadingButtons[k];
          const elapsed = performance.now() - f.start;
          if (elapsed > 133) { fadingButtons.splice(k, 1); continue; }
          if (f.player === player && f.idx === i) alpha = Math.max(alpha, 0.24 * (1 - elapsed / 133));
        }
        if (alpha > 0) { ctx.fillStyle = `rgba(0,0,0,${alpha})`; ctx.fillRect(x0, y0, BUTTON_WIDTH, BUTTON_HEIGHT); }
        ctx.fillStyle = '#fff';
        ctx.font = `${BUTTON_HEIGHT * 0.22}px Gonta`;
        ctx.fillText(weapon.name, x0 + BUTTON_WIDTH / 2, y0 + BUTTON_HEIGHT * 0.3);
        if (unlocked) {
          ctx.font = `${BUTTON_HEIGHT * 0.3}px Gonta`;
          ctx.fillText(String(weapon.costLabel), x0 + BUTTON_WIDTH / 2, y0 + BUTTON_HEIGHT * 0.75);
        } else {
          const maxP = weapon.row.hole_count || 0;
          const prevCum = i > 0 ? player.cumUnlockP(i - 1) : 0;
          const haveP = Math.max(0, player.pCount - prevCum);
          const starSize = 1.45, gap = starSize * 1.2;
          const startX = x0 + BUTTON_WIDTH / 2 - gap * (maxP - 1) / 2;
          for (let s = 0; s < maxP; s++) {
            this.drawStar(startX + s * gap, y0 + BUTTON_HEIGHT * 0.72, starSize / 2,
              s < haveP ? '#ef8503' : 'rgba(100,100,100,1)');
          }
        }
      }
    }
    const barMargin = 0.125;
    this.drawCostBar(p2, BUTTON_HEIGHT + barMargin);
    this.drawCostBar(p1, WORLD_HEIGHT - BUTTON_HEIGHT - COST_SEGMENT_HEIGHT - barMargin);
    ctx.fillStyle = '#fff';
    ctx.font = `${COST_SEGMENT_HEIGHT * 0.8}px Gonta`;
    ctx.fillText(`${Math.floor(p2.cost)}/${p2.maxCost}`, WORLD_WIDTH / 2,
      BUTTON_HEIGHT + barMargin + COST_SEGMENT_HEIGHT / 2);
    ctx.fillText(`${Math.floor(p1.cost)}/${p1.maxCost}`, WORLD_WIDTH / 2,
      WORLD_HEIGHT - BUTTON_HEIGHT - barMargin - COST_SEGMENT_HEIGHT / 2);
    if (menuOpen) this.drawMenu(menuX, autoOpponent);
    ctx.restore();
  }
  drawMenu(menuX, autoOpponent) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(menuX, 0, MENU_WIDTH, WORLD_HEIGHT);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'left';
    ctx.font = '0.625px sans-serif';
    ctx.fillText('設定', menuX + 0.25, 1);
    characters.forEach((c, i) => {
      const y = 1.9 + i * 0.82;
      ctx.fillStyle = '#fff'; ctx.font = '0.55px sans-serif';
      ctx.fillText(c.name_ja.replace('せいじん', ''), menuX + 0.25, y);
      if (i === window.selectedChar1) { ctx.fillStyle = PLAYER_COLORS[0]; ctx.fillText('(P1)', menuX + 4.2, y); }
      if (i === window.selectedChar2) { ctx.fillStyle = PLAYER_COLORS[1]; ctx.fillText('(P2)', menuX + 5.6, y); }
    });
    const aiY = 1.9 + characters.length * 0.82;
    ctx.fillStyle = '#fff'; ctx.font = '0.55px sans-serif';
    ctx.fillText('AI Opponent:', menuX + 0.25, aiY);
    ctx.fillStyle = autoOpponent ? '#0f0' : '#f00';
    ctx.fillText(autoOpponent ? 'ON' : 'OFF', menuX + 3.75, aiY);
    const planetNames = ['デフォルト','スピードわくせいB','ミラーわくせい','ミラーわくせいB','トランポリンわくせい','トランポリンわくせいB','スピードわくせいD'];
    const planetBaseY = aiY + 1.2;
    ctx.fillStyle = '#fff';
    ctx.fillText('わくせい', menuX + 0.4, planetBaseY - 0.6);
    planetNames.forEach((name, index) => {
      ctx.fillStyle = window.selectedPlanets.includes(index) ? '#0f0' : '#fff';
      ctx.fillText(name, menuX + 0.5, planetBaseY + index * 0.82);
    });
    ctx.fillStyle = '#fff';
    ctx.fillText('時間+10s', menuX + 0.5, planetBaseY + planetNames.length * 0.82 + 0.4);
    ctx.fillText('✕', menuX + MENU_WIDTH - 0.5, 0.5);
  }
  drawStar(cx, cy, r, color) {
    const ctx = this.ctx;
    ctx.save(); ctx.translate(cx, cy); ctx.beginPath();
    for (let k = 0; k < 5; k++) {
      const a = (Math.PI * 2 / 5) * k - Math.PI / 2;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      const m = a + Math.PI / 5;
      ctx.lineTo(Math.cos(m) * r / 2, Math.sin(m) * r / 2);
    }
    ctx.closePath(); ctx.fillStyle = color; ctx.fill(); ctx.restore();
  }
  hexToRgba(hex, alpha) {
    const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r},${g},${b},${alpha})`;
  }
}
