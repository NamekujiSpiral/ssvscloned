import { UnityRandom } from './UnityRandom.js';
import { Mode } from './ModeManager.js';
import { Enemy } from './Enemy.js';

export class ItemSpawnManager {
  constructor(battleTime, modeManager, stageParam, boxDeckLogic) {
    this.battleTime = battleTime;
    this.modeManager = modeManager;
    this.stageParam = stageParam;
    this.boxDeckLogic = boxDeckLogic;
    this.timer = 0;
    this.enemyId = 0;
    this.hasJumbo = false;
    this.rng = new UnityRandom((Math.random() * 0xffffffff) >>> 0);
    this.spawned = [];
  }
  makeSeed() {
    if (this.modeManager.mode === Mode.WORLD && this.modeManager.rating <= 499) {
      return this.rng.range(-100, 0);
    }
    return this.rng.range(0, 100);
  }
  canCreateJumbo() {
    if (this.battleTime.time < 30 || this.hasJumbo) return false;
    this.hasJumbo = true;
    if (this.stageParam.jumboPBoxType === 99) return false;
    if (this.stageParam.jumboPBoxType === 1) return true;
    return this.rng.range(0, 100) > 80;
  }
  createEnemy(seed) {
    if (seed >= 101) {
      return new Enemy(null, this.stageParam, this.rng, seed);
    }
    if (!this.boxDeckLogic.deck) {
      this.boxDeckLogic.initDeck(seed, this.modeManager.mode);
    }
    const card = this.boxDeckLogic.drawCard(this.battleTime.time);
    return new Enemy(card, this.stageParam, this.rng, seed);
  }
  update(dt) {
    this.spawned = [];
    this.timer += dt;
    if (this.timer > this.enemyId + 3) {
      this.timer = 0;
      if (this.battleTime.getPositionRate() >= 0.5) {
        let seed = this.makeSeed();
        if (this.canCreateJumbo()) seed = this.rng.range(100, 200);
        this.spawned.push(this.createEnemy(seed));
      }
      this.enemyId++;
    }
    return this.spawned;
  }
}
