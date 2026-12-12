/*
 * 季節のひとひら（GREEN×EXPO 2027 特設ページ用）
 *
 * 数分に一度、画面全体に季節の花びらがふわっと散る演出。
 * - 春（3〜5月） 桜の花びら＋小さな桜
 * - 夏（6〜8月） ひまわり・あじさいの花びら＋緑の葉
 * - 秋（9〜11月） コスモス＋落ち葉
 * - 冬（12〜2月） 椿＋雪
 * - 画面全体を覆う固定canvas（pointer-events:none なので操作の邪魔をしない）
 * - 1回の演出は約15秒。終わったらcanvasを空にして待機
 * - 「動きを減らす」設定の端末では何もしない／タブが非表示のあいだは出さない
 *
 * テスト用: window.Sakura.burst() でいつでも1回出せます。
 *          window.Sakura.season で今の季節が分かります。
 */
(function () {
  'use strict';

  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var INTERVAL_MS = 3 * 60 * 1000; // 3分おき
  var FIRST_DELAY_MS = 6000;       // 開いてから最初のひとひら

  // 月（0〜11）で季節を決める
  function seasonName() {
    var m = new Date().getMonth();
    if (m >= 2 && m <= 4) return 'spring';
    if (m >= 5 && m <= 7) return 'summer';
    if (m >= 8 && m <= 10) return 'autumn';
    return 'winter';
  }

  var SEASONS = {
    spring: {
      flowers: ['sprites/flower-sakura.png'],
      petals: ['sprites/petal-1.png', 'sprites/petal-2.png', 'sprites/petal-3.png'],
      flowerChance: 0.18, snow: false, snowChance: 0
    },
    summer: {
      flowers: ['sprites/flower-sunflower.png', 'sprites/flower-hydrangea.png', 'sprites/flower-marigold.png'],
      petals: ['sprites/leaf-3.png', 'sprites/leaf-2.png', 'sprites/petal-2.png'],
      flowerChance: 0.24, snow: false, snowChance: 0
    },
    autumn: {
      flowers: ['sprites/flower-cosmos-pink.png', 'sprites/flower-cosmos-magenta.png'],
      petals: ['sprites/leaf-1.png', 'sprites/leaf-2.png', 'sprites/petal-3.png'],
      flowerChance: 0.2, snow: false, snowChance: 0
    },
    winter: {
      flowers: ['sprites/flower-rose.png'],
      petals: ['sprites/petal-1.png', 'sprites/petal-3.png'],
      flowerChance: 0.10, snow: true, snowChance: 0.5
    }
  };

  var season = seasonName();
  var cfg = SEASONS[season];

  var cv = document.createElement('canvas');
  cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:70;';
  var ctx = cv.getContext('2d');
  var W = 0, H = 0, dpr = 1;
  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function mount() {
    document.body.appendChild(cv);
    resize();
    window.addEventListener('resize', resize);
  }
  if (document.body) mount();
  else document.addEventListener('DOMContentLoaded', mount);

  var flowers = cfg.flowers.map(function (src) { var im = new Image(); im.src = src; return im; });
  var petals = cfg.petals.map(function (src) { var im = new Image(); im.src = src; return im; });
  function ready(list) { return list.filter(function (im) { return im.complete && im.naturalWidth; }); }

  var parts = [], raf = null, running = false;

  function burst() {
    if (document.hidden) return;
    var pFlowers = ready(flowers), pPetals = ready(petals);
    if (!pPetals.length && !pFlowers.length) return;
    parts = [];
    var n = Math.round(Math.min(60, Math.max(22, W / 8)));
    for (var i = 0; i < n; i++) {
      var r = Math.random();
      if (cfg.snow && r < cfg.snowChance) {
        parts.push({
          kind: 'snow',
          x: Math.random() * W, y: Math.random() * H - H * 0.15,
          size: 2 + Math.random() * 3.2,
          vy: 22 + Math.random() * 26, vx: -4 - Math.random() * 8,
          alpha: 0.55 + Math.random() * 0.4, sway: Math.random() * Math.PI * 2
        });
        continue;
      }
      var useFlower = pFlowers.length && Math.random() < cfg.flowerChance;
      var pool = useFlower ? pFlowers : (pPetals.length ? pPetals : pFlowers);
      parts.push({
        kind: 'img',
        im: pool[Math.floor(Math.random() * pool.length)],
        x: Math.random() * W, y: Math.random() * H - H * 0.15,
        size: useFlower ? 18 + Math.random() * 14 : 11 + Math.random() * 15,
        vy: 34 + Math.random() * 40, vx: -10 - Math.random() * 16,
        ang: Math.random() * Math.PI * 2, vr: (Math.random() - 0.5) * 1.5,
        sway: Math.random() * Math.PI * 2, alpha: 0.75 + Math.random() * 0.25
      });
    }
    running = true;
    if (!raf) raf = requestAnimationFrame(frame);
  }

  function frame(now) {
    if (!running) { raf = null; return; }
    ctx.clearRect(0, 0, W, H);
    var alive = 0;
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      p.y += p.vy / 60;
      p.x += p.vx / 60 + Math.sin(now / 750 + p.sway) * 0.45;
      if (p.y > H + 60 || p.x < -80) continue;
      alive++;
      if (p.kind === 'snow') {
        ctx.globalAlpha = p.alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        continue;
      }
      p.ang += p.vr / 60;
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.ang);
      ctx.drawImage(p.im, -p.size / 2, -p.size / 2, p.size, p.size);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    if (alive > 0) {
      raf = requestAnimationFrame(frame);
    } else {
      running = false;
      raf = null;
      ctx.clearRect(0, 0, W, H);
    }
  }

  function loop() {
    burst();
    setTimeout(loop, INTERVAL_MS);
  }
  setTimeout(loop, FIRST_DELAY_MS);

  window.Sakura = { burst: burst, season: season };
})();
