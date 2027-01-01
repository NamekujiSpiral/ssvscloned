export class StageParam {
  constructor() {
    this.speedPBoxType = 0; // 0=通常(seed%7),1=必ず,99=なし
    this.jumboPBoxType = 0;
    this.boxSpeedMulti = 1;
    this.useSlotPBox = false;
    this.useFluffyPBox = false;
    this.useFloatPBox = false;
    this.useGhostPBox = false;
    this.useVarietyPBox = false;
    this.planets = [0]; // 既存メニューのわくせい選択
  }
}
