export class ManaLogic {
  constructor(rate = 0.5) { this.mana = 0; this.maxMana = 10; this.rate = rate; }
  update(dt) { this.mana = Math.min(this.maxMana, this.mana + dt * this.rate); }
  canSpend(cost) { return this.mana >= cost; }
  spend(cost) { this.mana = Math.max(0, this.mana - cost); }
  fill() { this.mana = this.maxMana; }
  gain(n) { this.mana = Math.min(this.maxMana, this.mana + n); }
}
