// ワールド単位のAABB判定
export class CollisionDetector {
  static overlap(ax, ay, as, bx, by, bs, bHeight = null) {
    const bh = bHeight ?? bs;
    return Math.abs(ax - bx) * 2 < as + bs && Math.abs(ay - by) * 2 < as + bh;
  }
  static checkBulletPlayerCollision(bullet, player) {
    return Math.abs(bullet.x - player.x) * 2 < bullet.size + player.hitWidth &&
           Math.abs(bullet.y - player.y) * 2 < bullet.size + player.height;
  }
  static checkBulletBoxCollision(bullet, box) {
    return this.overlap(bullet.x, bullet.y, bullet.size, box.x, box.y, box.size);
  }
  static checkBulletServantCollision(bullet, servant) {
    return this.overlap(bullet.x, bullet.y, bullet.size, servant.x, servant.y, servant.size);
  }
  static checkPItemPlayerCollision(pItem, player) {
    return Math.abs(pItem.x - player.x) * 2 < pItem.size + player.width &&
           Math.abs(pItem.y - player.y) * 2 < pItem.size + player.height;
  }
}
