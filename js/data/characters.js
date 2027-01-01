export const characters = [
  {
    name: 'クジラ', skills: [
      { name: 'ヘヴィショット', cost: 2, size: 108, speed: 216 / 60, behavior: 'straight', unlockP: 0 },
      { name: 'スーパーヘヴィ', cost: 5, size: 232, speed: 240 / 60, behavior: 'straight', unlockP: 3 },
      { name: 'だんまく', cost: 9, size: 17, speed: 144 / 60, behavior: 'danmaku', unlockP: 2 }
    ]
  },
  {
    name: 'ウサギ', skills: [
      { name: 'ショット', cost: 2, size: 36, speed: 7.2, behavior: 'straight', unlockP: 0 },
      { name: 'だましレフト', cost: 3, size: 36, speed: 7.2, behavior: 'curveLeft', unlockP: 2 },
      { name: 'スピードショット', cost: 7, size: 36, speed: 30, behavior: 'straight', unlockP: 2 }
    ]
  },
  {
    name: 'カエル', skills: [
      { name: 'プチショット', cost: 1, size: 18, speed: 3.6, behavior: 'straight', unlockP: 0 },
      { name: 'プチツイン', cost: 2, size: 18, speed: 3.72, behavior: 'twin', unlockP: 1 },
      { name: 'ジャンボふうせん', cost: 6, size: 18, speed: 3.6, behavior: 'balloon', unlockP: 2 }
    ]
  },
  {
    name: 'ピエロ', skills: [
      { name: 'ピエロショット', cost: 2, size: 36, speed: 7.2, behavior: 'straight', unlockP: 0 },
      { name: 'ミラーショット', cost: 4, size: 36, speed: 7.2, behavior: 'mirror', unlockP: 2 },
      { name: 'だましダブル', cost: 5, size: 36, speed: 7.2, behavior: 'trickDouble', unlockP: 2 }
    ]
  },
  {
    name: 'test', skills: [
      { name: 'test1', cost: 0, size: 120, speed: 1.8, behavior: 'straight', unlockP: 0 },
      { name: 'test2', cost: 3, size: 360, speed: 18, behavior: 'twin', unlockP: 0 },
      { name: 'testicle', cost: 1, size: 6, speed: 2.4, behavior: 'mirror', unlockP: 2 }
    ]
  },
  {
    name: 'タレット(err)', skills: [
      { name: 'タレット設置', cost: 2, size: 60, speed: 0, behavior: 'placeTurret', unlockP: 0 },
      { name: 'test2', cost: 3, size: 360, speed: 18, behavior: 'twin', unlockP: 0 },
      { name: 'testicle', cost: 1, size: 6, speed: 2.4, behavior: 'mirror', unlockP: 2 }
    ]
  },
  {
    name: 'イテ', skills: [
      { name: 'ショートエイム', cost: 2, size: 36, speed: 7.8, behavior: 'shortAim', unlockP: 0 },
      { name: 'ロングエイム', cost: 2, size: 36, speed: 7.8, behavior: 'longAim', unlockP: 2 },
      { name: 'ターンエイム', cost: 4, size: 36, speed: 7.8, behavior: 'turnAim', unlockP: 2 }
    ]
  },
  {
    name: 'ヒトデ', skills: [
      { name: 'しょぼショット', cost: 1, size: 33, speed: 2.4, behavior: 'straight', unlockP: 0 },
      { name: 'トリプルスター', cost: 5, size: 58, speed: 336 / 60, behavior: 'tripleStar', unlockP: 2 },
      { name: 'プチだんまく', cost: 7, size: 18, speed: 2.4, behavior: 'pdanmaku', unlockP: 2 }
    ]
  },
  {
    name: 'タコ', skills: [
      { name: 'カーブショット', cost: 2, size: 33, speed: 5, behavior: 'curveShot', unlockP: 0 },
      { name: 'さんれんぱつ', cost: 5, size: 36, speed: 7.2, behavior: 'tripleShot', unlockP: 2 },
      { name: 'はっぽんあし', cost: 8, size: 36, speed: 3.9, behavior: 'eightLegs', unlockP: 2 }
    ]
  },
  {
    name: 'テンビン', skills: [
      // てんびんショットは全コスト消費（costは最低消費1、表示はX）。大きさ・速さは消費で変わる（実測）
      { name: 'てんびんショット', cost: 1, costLabel: 'X', size: 58, speed: 240 / 60, behavior: 'tenbinShot', unlockP: 0 },
      { name: 'デルタ', cost: 6, size: 17, speed: 144 / 60, behavior: 'delta', unlockP: 2 },
      { name: 'ヘキサ', cost: 9, size: 17, speed: 144 / 60, behavior: 'hexa', unlockP: 2 }
    ]
  }
];

characters.forEach(ch => {
  let cum = 0;
  ch.skills.forEach(skill => {
    cum += skill.unlockP;
    skill._cumUnlockP = cum;
  });
});
