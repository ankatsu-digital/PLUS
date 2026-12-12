/*
 * 桜のひとひら（GREEN×EXPO 2027 特設ページ用）
 *
 * 数分に一度、画面全体に桜の花びらがふわっと散る演出。
 * - 画面全体を覆う固定canvas（pointer-events:none なので操作の邪魔をしない）
 * - 1回の演出は約15秒。終わったらcanvasを空にして待機
 * - 「動きを減らす」設定の端末では何もしない
 * - タブが非表示のあいだは出さない
 *
 * テスト用: window.Sakura.burst() でいつでも1回出せます。
 */
(function () {
  'use strict';

  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var INTERVAL_MS = 3 * 60 * 1000; // 3分おき
  var FIRST_DELAY_MS = 6000;       // 開いてから最初のひとひら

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

  var FILES = ['sprites/petal-1.png', 'sprites/petal-2.png', 'sprites/petal-3.png', 'sprites/flower-sakura.png'];
  var imgs = FILES.map(function (src) {
    var im = new Image();
    im.src = src;
    return im;
  });
  var ready = function () { return imgs.filter(function (im) { return im.complete && im.naturalWidth; }); };

  var petals = [], raf = null, started = 0, running = false;

  function burst() {
    if (document.hidden) return;
    var pool = ready();
    if (!pool.length) return;
    petals = [];
    var n = Math.round(Math.min(54, Math.max(20, W / 8)));
    for (var i = 0; i < n; i++) {
      var useFlower = Math.random() < 0.18;
      var im = useFlower ? pool[pool.length - 1] : pool[Math.floor(Math.random() * Math.min(3, pool.length))];
      petals.push({
        im: im,
        x: Math.random() * W,
        y: Math.random() * H - H * 0.15,
        size: useFlower ? 18 + Math.random() * 14 : 11 + Math.random() * 15,
        vy: 34 + Math.random() * 40,
        vx: -10 - Math.random() * 16,
        ang: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 1.5,
        sway: Math.random() * Math.PI * 2,
        alpha: 0.75 + Math.random() * 0.25
      });
    }
    started = performance.now();
    running = true;
    if (!raf) raf = requestAnimationFrame(frame);
  }

  function frame(now) {
    if (!running) { raf = null; return; }
    ctx.clearRect(0, 0, W, H);
    var alive = 0;
    for (var i = 0; i < petals.length; i++) {
      var p = petals[i];
      p.y += p.vy / 60;
      p.x += p.vx / 60 + Math.sin(now / 750 + p.sway) * 0.45;
      p.ang += p.vr / 60;
      if (p.y > H + 60 || p.x < -80) continue;
      alive++;
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.ang);
      ctx.drawImage(p.im, -p.size / 2, -p.size / 2, p.size, p.size);
      ctx.restore();
    }
    if (alive > 0) {
      raf = requestAnimationFrame(frame);
    } else {
      running = false;
      raf = null;
      ctx.clearRect(0, 0, W, H);
    }
  }

  function loop(first) {
    burst();
    setTimeout(function () { loop(false); }, INTERVAL_MS);
  }
  setTimeout(function () { loop(true); }, FIRST_DELAY_MS);

  window.Sakura = { burst: burst };
})();
