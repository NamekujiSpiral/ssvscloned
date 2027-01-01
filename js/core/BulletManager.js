export class BulletManager {
  constructor() { this.bullets = []; this.queue = []; this.servants = []; this.effects = []; }
  add(bullet) { this.bullets.push(bullet); }
  addServant(servant) { this.servants.push(servant); }
  schedule(delay, fn) { this.queue.push({ time: delay, fn }); }
  update(dt, context) {
    for (const q of this.queue) q.time -= dt;
    const ready = this.queue.filter(q => q.time <= 0);
    this.queue = this.queue.filter(q => q.time > 0);
    for (const q of ready) q.fn();
    for (const b of this.bullets) b.update(dt, context);
    for (const s of this.servants) s.update(dt, context);
    this.effects = this.effects.filter(e => (e.life -= dt) > 0);
  }
}
