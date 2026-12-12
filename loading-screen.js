/*
 * ローディング画面（GREEN×EXPO 2027 特設ページ用）
 *
 * いろんな花がランダムな場所に次々と咲いていくローディング画面。
 * 開くたびに花の種類・場所・大きさが変わる。
 * - 全画面オーバーレイ。読み込みが終わったらフェードアウトして消える
 * - 進捗バー付き（実際の読み込み完了までは最大90%まで進む）
 * - 「動きを減らす」設定の端末では花を静止表示する
 *
 * 使い方: ページの最初にこのJSを読み込むだけ（HTML/CSSの追加は不要）。
 * 画像は sprites/ フォルダのPNGを使う（JSファイルと同じ場所から自動解決）。
 * 手動で閉じたいときは window.FlowerLoading.done() を呼ぶ。
 */
(function () {
  'use strict';

  var CONFIG = {
    minMs: 1400,          // 最低表示時間(ms)
    spriteDir: null,      // 画像フォルダ。nullならJSと同じ場所の sprites/
    text: '花を集めています…'
  };

  var FLOWER_FILES = ['flower-sunflower.png', 'flower-tulip-red.png', 'flower-tulip-yellow.png',
    'flower-sakura.png', 'flower-cosmos-pink.png', 'flower-cosmos-magenta.png',
    'flower-daisy.png', 'flower-rose.png', 'flower-marigold.png',
    'flower-pansy.png', 'flower-hydrangea.png'];
  var PETAL_FILES = ['petal-1.png', 'petal-2.png', 'petal-3.png'];

  var scriptSrc = document.currentScript && document.currentScript.src;
  var spriteDir = (CONFIG.spriteDir !== null && CONFIG.spriteDir !== undefined)
    ? CONFIG.spriteDir
    : (scriptSrc ? new URL('sprites/', scriptSrc).href : 'sprites/');

  // オーバーレイとcanvasをJSで作る
  var overlay = document.createElement('div');
  overlay.setAttribute('aria-label', '読み込み中');
  overlay.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#fdfaf6;' +
    'transition:opacity .6s ease;';
  var cv = document.createElement('canvas');
  cv.style.cssText = 'width:100%;height:100%;display:block;';
  overlay.appendChild(cv);

  var ctx = cv.getContext('2d');
  var W = 0, H = 0;
  function resize() {
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);

  function mount() { document.body.appendChild(overlay); resize(); }
  if (document.body) mount();
  else document.addEventListener('DOMContentLoaded', mount);

  // 画像読み込み
  var flowers = [], petals = [], loaded = 0, total = FLOWER_FILES.length + PETAL_FILES.length;
  FLOWER_FILES.forEach(function (f) {
    var im = new Image();
    im.onload = im.onerror = function () { loaded++; };
    im.src = spriteDir + f;
    flowers.push(im);
  });
  PETAL_FILES.forEach(function (f) {
    var im = new Image();
    im.onload = im.onerror = function () { loaded++; };
    im.src = spriteDir + f;
    petals.push(im);
  });

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var blooms = [];   // 咲いた花 {img,x,y,size,ang,born,sway}
  var drifts = [];   // 舞う花びら {img,x,y,size,ang,vx,vy,vr}
  var start = performance.now();
  var pageLoaded = document.readyState === 'complete';
  window.addEventListener('load', function () { pageLoaded = true; });
  var finished = false;

  function easeOutBack(t) {
    t = Math.max(0, Math.min(1, t));
    var c = 1.70158;
    return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
  }

  function spawnFlower(now) {
    var ready = flowers.filter(function (im) { return im.complete && im.naturalWidth; });
    if (!ready.length) return;
    blooms.push({
      img: ready[Math.floor(Math.random() * ready.length)],
      x: Math.random() * W,
      y: Math.random() * H,
      size: 44 + Math.random() * 96,
      ang: (Math.random() - 0.5) * 0.9,
      born: now,
      sway: Math.random() * Math.PI * 2
    });
    if (blooms.length > 90) blooms.shift();
  }
  function spawnPetal() {
    var ready = petals.filter(function (im) { return im.complete && im.naturalWidth; });
    if (!ready.length) return;
    drifts.push({
      img: ready[Math.floor(Math.random() * ready.length)],
      x: Math.random() * W, y: H + 40,
      size: 30 + Math.random() * 44,
      ang: Math.random() * Math.PI * 2,
      vx: -12 - Math.random() * 26, vy: -34 - Math.random() * 44,
      vr: (Math.random() - 0.5) * 1.6
    });
  }

  var lastSpawn = 0, lastPetal = 0;
  function frame(now) {
    if (finished) return;
    var elapsed = now - start;
    ctx.clearRect(0, 0, W, H);

    if (!reduceMotion) {
      if (now - lastSpawn > 130) { spawnFlower(now); lastSpawn = now; }
      if (now - lastPetal > 260) { spawnPetal(); lastPetal = now; }
    } else if (!blooms.length) {
      for (var i = 0; i < 26; i++) spawnFlower(now - 1000);
    }

    // 咲いた花（ポップイン＋ゆらぎ）
    blooms.forEach(function (b) {
      var s = easeOutBack((now - b.born) / 420);
      var size = b.size * s;
      if (size < 2) return;
      var sway = reduceMotion ? 0 : Math.sin(now / 900 + b.sway) * 0.05;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.ang + sway);
      ctx.drawImage(b.img, -size / 2, -size / 2, size, size);
      ctx.restore();
    });

    // 舞い上がる花びら
    drifts = drifts.filter(function (p) { return p.y > -60; });
    drifts.forEach(function (p) {
      p.x += p.vx / 60; p.y += p.vy / 60; p.ang += p.vr / 60;
      ctx.save();
      ctx.globalAlpha = 0.75;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.ang);
      ctx.drawImage(p.img, -p.size / 2, -p.size / 2, p.size, p.size);
      ctx.restore();
    });
    ctx.globalAlpha = 1;

    // 中央テキストと進捗バー
    var cx = W / 2, cy = H / 2;
    ctx.fillStyle = 'rgba(253,250,246,0.82)';
    var tw = 360, th = 118, r = 20;
    var bx = cx - tw / 2, by = cy - th / 2;
    ctx.beginPath();
    ctx.moveTo(bx + r, by);
    ctx.lineTo(bx + tw - r, by); ctx.arcTo(bx + tw, by, bx + tw, by + r, r);
    ctx.lineTo(bx + tw, by + th - r); ctx.arcTo(bx + tw, by + th, bx + tw - r, by + th, r);
    ctx.lineTo(bx + r, by + th); ctx.arcTo(bx, by + th, bx, by + th - r, r);
    ctx.lineTo(bx, by + r); ctx.arcTo(bx, by, bx + r, by, r);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#14532d';
    ctx.font = '700 30px "Hiragino Sans","Noto Sans JP",sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(CONFIG.text, cx, cy - 6);
    var ratio = Math.min(0.9, loaded / total * 0.9 + elapsed / 4000 * 0.3);
    if (pageLoaded && loaded >= total) ratio = 1;
    ctx.fillStyle = '#e3ead9';
    ctx.fillRect(cx - 130, cy + 22, 260, 8);
    ctx.fillStyle = '#468c4b';
    ctx.fillRect(cx - 130, cy + 22, 260 * ratio, 8);

    // 終了判定：ページ読み込み完了＋最低表示時間
    if (pageLoaded && loaded >= total && elapsed >= CONFIG.minMs) {
      done();
      return;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  function done() {
    if (finished) return;
    finished = true;
    overlay.style.opacity = '0';
    overlay.style.pointerEvents = 'none';
    setTimeout(function () { overlay.remove(); }, 650);
  }
  window.FlowerLoading = { done: done };
})();
