import { UnityRandom } from './UnityRandom.js';
import { Mode } from './ModeManager.js';

export class Card {
  constructor(hp, direction, vertical, isHealP = false) {
    this.hp = hp; this.direction = direction; this.vertical = vertical;
    this.position = 0; this.isHealP = isHealP; this.weight = 1;
  }
}
export class Deck {
  constructor(seed, mode) { this.seed = seed; this.mode = mode; this.cardList = []; }
}

export class BoxDeckLogic {
  constructor(stageParam) { this.stageParam = stageParam; this.deck = null; }
  initDeck(seed, mode) {
    let useSpeedP = mode === Mode.WORLD;
    if (seed % 7 !== 0 && this.stageParam.speedPBoxType === 0) useSpeedP = false;
    if (this.stageParam.speedPBoxType === 1) useSpeedP = true;
    if (this.stageParam.speedPBoxType === 99) useSpeedP = false;
    this.deck = this.createDeck(seed, mode, useSpeedP);
  }
  createDeck(seed, mode, useSpeedP) {
    const deck = new Deck(seed, mode);
    const add = (hp, count, verticalFn) => {
      for (let i = 0; i < count; i++) {
        deck.cardList.push(new Card(hp, i % 2 === 0 ? 1 : -1, verticalFn(i)));
      }
    };
    if (seed < 0) {
      // 低レートWORLD: hp1/2/3 各8枚
      add(1, 8, () => 0);
      add(2, 8, i => (i % 3) - 1);
      add(3, 8, i => (i % 5) - 2);
    } else {
      add(1, 4, () => 0);
      add(2, 8, i => (i % 3) - 1);
      add(3, 16, i => (i % 5) - 2);
      add(4, 32, i => (i % 5) - 2);
      add(5, 2, i => -2 + i);
    }
    if (useSpeedP) {
      deck.cardList.push(new Card(1, seed % 2 === 0 ? 1 : -1, 0, true));
    }
    return deck;
  }
  getTargetHp(time) {
    if (time < 15) return 2;
    if (time < 50) return 3;
    if (time < 120) return 4;
    return 5;
  }
  drawCard(time) {
    if (!this.deck || this.deck.cardList.length === 0) {
      const seed = this.deck ? this.deck.seed : 0;
      const mode = this.deck ? this.deck.mode : Mode.WORLD;
      this.initDeck(seed, mode);
    }
    const maxHp = this.getTargetHp(time);
    let candidates = this.deck.cardList.filter(c => c.hp <= maxHp);
    if (candidates.length === 0) candidates = [...this.deck.cardList];
    const card = this.drawCardFromList(candidates);
    const idx = this.deck.cardList.indexOf(card);
    if (idx >= 0) this.deck.cardList.splice(idx, 1);
    return card;
  }
  drawCardFromList(list) {
    // 毎回 deck.seed から乱数を始める（コード読み）
    const rng = new UnityRandom(this.deck.seed);
    const total = list.reduce((s, c) => s + c.weight, 0);
    let roll = rng.range(0, total);
    for (const card of list) {
      if (card.isHealP) card.weight += 3; // 抽選のたびに増える
      if (roll < card.weight) return card;
      roll -= card.weight;
    }
    return list[list.length - 1];
  }
}
