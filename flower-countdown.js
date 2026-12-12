/*
 * 花文字カウントダウン（GREEN×EXPO 2027 特設ページ用）
 *
 * 花びらが飛んできて集まり、花文字の数字ができあがるアニメーション。
 * - 開幕日までの日数を自動計算して表示する
 * - 花の並びは「日数＋桁位置」で決まるので、毎日・各桁とも配置が変わる
 *   （66の左右も、69日→68日の6も同じ並びにならない）
 * - 形成は1回だけ。終わったら静止する（繰り返しなし）
 * - 「動きを減らす」設定の端末では、形成済みの状態で表示する
 *
 * 使い方:
 *   <canvas id="flower-countdown" width="1000" height="700"></canvas>
 *   <div id="flower-countdown-label"></div>
 *   scriptタグで flower-countdown.js を読み込む
 * 画像は sprites/ フォルダのPNGを読み込む（CONFIG.spriteDir で変更可）。
 */
(function () {
  'use strict';

  // JSファイル自身の場所（sprites/ の自動解決に使う。currentScriptは実行中しか取れない）
  var scriptSrc = document.currentScript && document.currentScript.src;

  function init() {
    var CONFIG = {
      targetDate: '2027-03-19T00:00:00+09:00', // 開幕日
      duration: 3400,        // 形成にかかる時間(ms)
      loadingMinMs: 1200,    // ローディング画面の最低表示時間(ms)。画像が速く揃っても一瞬で消えないように
      showLabel: true,       // 「あと◯日」表示
      prefix: '',            // 見出し（例: '開幕まで'）。指定するとラベルはこの文言だけになる
      suffix: '',            // 数字の右に添える文字（例: '日'）
      clickReplay: false,    // クリックで再生し直す
      spriteDir: null,       // 画像フォルダ。nullならJSファイルと同じ場所の sprites/ を自動で使う
                             // （ページとJSの置き場所が違っても壊れない。別の場所に置くときだけパスを指定）
      canvasId: 'flower-countdown',
      labelId: 'flower-countdown-label'
    };

    // ページ側から表示の調整を渡せるようにする（例: window.FLOWER_COUNTDOWN_OPTS = {prefix:'開幕まで', suffix:'日'}）
    if (window.FLOWER_COUNTDOWN_OPTS) {
      Object.keys(window.FLOWER_COUNTDOWN_OPTS).forEach(function (k) {
        CONFIG[k] = window.FLOWER_COUNTDOWN_OPTS[k];
      });
    }

    var SPRITE_FILES = {
      flowers: ['flower-sunflower.png', 'flower-tulip-red.png', 'flower-tulip-yellow.png',
                'flower-sakura.png', 'flower-cosmos-pink.png', 'flower-cosmos-magenta.png',
                'flower-daisy.png', 'flower-rose.png', 'flower-marigold.png',
                'flower-pansy.png', 'flower-hydrangea.png'],
      leaves: ['leaf-1.png', 'leaf-2.png', 'leaf-3.png'],
      petals: ['petal-1.png', 'petal-2.png', 'petal-3.png']
    };

    // ---- 数字ストローク定義（x:0..1, y:0..1.5、下向き正） ----
    function arc(cx, cy, rx, ry, a0, a1, n) {
      n = n || 28;
      var p = [];
      for (var i = 0; i <= n; i++) {
        var a = (a0 + (a1 - a0) * i / n) * Math.PI / 180;
        p.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
      }
      return p;
    }
    function line(p, q, n) {
      n = n || 12;
      var r = [];
      for (var i = 0; i <= n; i++) {
        r.push([p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n]);
      }
      return r;
    }
    var DIGITS = {
      '0': [arc(0.5, 0.75, 0.42, 0.72, 0, 360, 40)],
      '1': [line([0.28, 0.28], [0.55, 0.05]), line([0.55, 0.05], [0.55, 1.45]), line([0.3, 1.45], [0.8, 1.45])],
      '2': [arc(0.5, 0.42, 0.4, 0.4, 180, 360).concat(arc(0.5, 0.42, 0.4, 0.4, 0, 55), line([0.82, 0.72], [0.15, 1.42]), line([0.15, 1.45], [0.9, 1.45]))],
      '3': [arc(0.48, 0.4, 0.38, 0.38, 200, 360).concat(arc(0.48, 0.4, 0.38, 0.38, 0, 110), arc(0.48, 1.05, 0.42, 0.42, -95, 180))],
      '4': [line([0.62, 0.05], [0.15, 1.0]), line([0.08, 1.0], [0.92, 1.0]), line([0.62, 0.05], [0.62, 1.45])],
      '5': [line([0.88, 0.08], [0.22, 0.08]).concat(line([0.22, 0.08], [0.22, 0.68]), arc(0.5, 1.02, 0.4, 0.42, 215, 360), arc(0.5, 1.02, 0.4, 0.42, 0, 165))],
      '6': [arc(0.55, 0.75, 0.42, 0.7, 300, 180).concat(arc(0.5, 1.05, 0.4, 0.4, 180, 540, 36))],
      '7': [line([0.12, 0.08], [0.9, 0.08]), line([0.9, 0.08], [0.38, 1.45])],
      '8': [arc(0.5, 0.4, 0.34, 0.38, 0, 360, 32), arc(0.5, 1.08, 0.42, 0.4, 0, 360, 36)],
      '9': [arc(0.5, 0.42, 0.4, 0.4, 0, 360, 36), arc(0.5, 0.78, 0.4, 0.7, -30, 150, 30)]
    };

    // ---- ユーティリティ ----
    function mulberry32(a) {
      return function () {
        a |= 0; a = a + 0x6D2B79F5 | 0;
        var t = Math.imul(a ^ a >>> 15, 1 | a);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
      };
    }
    // ストロークを等間隔にサンプリング（prog: 線全体に対する進捗0..1）
    function sampleStroke(stroke, step) {
      var pts = [], dist = 0, target = 0;
      for (var i = 0; i < stroke.length - 1; i++) {
        var a = stroke[i], b = stroke[i + 1];
        var seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
        while (target <= dist + seg) {
          var t = seg ? (target - dist) / seg : 0;
          pts.push({
            x: a[0] + (b[0] - a[0]) * t,
            y: a[1] + (b[1] - a[1]) * t,
            ang: Math.atan2(b[1] - a[1], b[0] - a[0]),
            prog: target
          });
          target += step;
        }
        dist += seg;
      }
      pts.forEach(function (p) { p.prog /= dist || 1; });
      return pts;
    }
    function easeOutBack(t) {
      t = Math.max(0, Math.min(1, t));
      var c = 1.70158;
      return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
    }

    // ---- 日数計算 ----
    var params = new URLSearchParams(location.search);
    var text = params.get('d'); // ?d=6 で任意の数字をテスト表示
    if (text && !/^\d{1,3}$/.test(text)) text = null; // 数字以外は無効にして通常表示へ
    if (!text) {
      var days = Math.max(0, Math.ceil((new Date(CONFIG.targetDate) - Date.now()) / 86400000));
      text = String(days);
    }
    if (CONFIG.showLabel) {
      var label = document.getElementById(CONFIG.labelId);
      if (label) label.textContent = text === '0' ? '開幕！'
        : (CONFIG.prefix || ('開幕まで あと' + text + '日'));
    }

    var spriteDir = (CONFIG.spriteDir !== null && CONFIG.spriteDir !== undefined)
      ? CONFIG.spriteDir
      : (scriptSrc ? new URL('sprites/', scriptSrc).href : 'sprites/');

    // ---- 画像読み込み ----
    var imgs = { flowers: [], leaves: [], petals: [] };
    var loaded = 0, total = 0;
    var loadStart = performance.now();
    function imagesReady() {
      // ローディング画面を最低 loadingMinMs は見せてから形成を始める
      var wait = CONFIG.loadingMinMs - (performance.now() - loadStart);
      if (wait > 0) {
        setTimeout(start, wait);
      } else {
        start();
      }
    }
    Object.keys(SPRITE_FILES).forEach(function (k) {
      SPRITE_FILES[k].forEach(function (file) {
        total++;
        var im = new Image();
        im.onload = im.onerror = function () { if (++loaded === total) imagesReady(); };
        im.src = spriteDir + file;
        imgs[k].push(im);
      });
    });

    var cv = document.getElementById(CONFIG.canvasId);
    if (!cv) return;
    var ctx = cv.getContext('2d');
    var W = cv.width, H = cv.height;

    // ---- ローディング画面：画像が揃うまで花びらが回る ----
    var loadingDone = false;
    function drawLoading(now) {
      if (loadingDone) return;
      ctx.clearRect(0, 0, W, H);
      var cx = W / 2, cy = H / 2 - 30;
      var rot = now / 900; // 回転速度
      var colors = ['#f5a0b9', '#f8c3d4', '#e86a92', '#fadce6'];
      for (var i = 0; i < 8; i++) {
        var a = rot + i * Math.PI / 4;
        var px = cx + Math.cos(a) * 62, py = cy + Math.sin(a) * 62;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(a + Math.PI / 2);
        ctx.globalAlpha = 0.45 + 0.55 * ((i / 8 + (now / 1400) % 1) % 1);
        ctx.fillStyle = colors[i % colors.length];
        ctx.beginPath();
        ctx.ellipse(0, 0, 17, 30, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#14532d';
      ctx.font = '700 34px "Hiragino Sans","Noto Sans JP",sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('花を集めています…', cx, cy + 130);
      // 進捗バー
      var ratio = total ? loaded / total : 0;
      ctx.fillStyle = '#e3ead9';
      ctx.fillRect(cx - 150, cy + 155, 300, 8);
      ctx.fillStyle = '#468c4b';
      ctx.fillRect(cx - 150, cy + 155, 300 * ratio, 8);
      requestAnimationFrame(drawLoading);
    }
    requestAnimationFrame(drawLoading); // 画像が速く揃っても最低表示時間は出す

    // ---- シーン構築：花・葉の配置と、花びらの飛行経路を決める ----
    function buildScene() {
      var items = [], stems = [], flights = [];
      var n = text.length;
      var suffix = (text === '0') ? '' : (CONFIG.suffix || '');
      var baseScale = Math.min(400, (W - 160) / (n * 1.12));
      var suffixSize = Math.round(baseScale * 0.5);
      ctx.font = '900 ' + suffixSize + 'px "Hiragino Sans","Noto Sans JP",sans-serif';
      var suffixW = 0, gap = 0;
      if (suffix) {
        gap = baseScale * 0.10;
        suffixW = ctx.measureText(suffix).width + gap;
      }
      var scale = Math.min(400, (W - 160 - suffixW) / (n * 1.12));
      var totalW = n * scale * 1.12;
      var startX = (W - (totalW + suffixW)) / 2;
      for (var i = 0; i < n; i++) {
        // 日数と桁位置でシードを変える＝毎日・各桁とも花の並びが変わる
        var rand = mulberry32(parseInt(text, 10) * 100 + i * 37 + 11);
        var ox = startX + i * scale * 1.12 + scale * 0.06;
        var oy = (H - scale * 1.5) / 2;
        DIGITS[text[i]].forEach(function (stroke) {
          stems.push(stroke.map(function (p) { return [ox + p[0] * scale, oy + p[1] * scale]; }));
          // 葉：線の両側に交互
          sampleStroke(stroke, 0.13).forEach(function (p, j) {
            items.push({
              img: imgs.leaves[Math.floor(rand() * imgs.leaves.length)],
              x: ox + p.x * scale, y: oy + p.y * scale, size: scale * 0.34,
              ang: p.ang + (j % 2 ? -1 : 1) * 0.84, appear: 0.15 + 0.55 * p.prog
            });
          });
          // 花：要所に大きく咲く
          sampleStroke(stroke, 0.42).forEach(function (p) {
            var it = {
              img: imgs.flowers[Math.floor(rand() * imgs.flowers.length)],
              x: ox + p.x * scale, y: oy + p.y * scale,
              size: scale * 0.44 * (0.9 + rand() * 0.2),
              ang: (rand() - 0.5) * 0.5, appear: 0.18 + 0.55 * p.prog
            };
            items.push(it);
            // この花へ飛んでくる花びら3枚（二次ベジェ曲線で収束）
            for (var k = 0; k < 3; k++) {
              var a0 = (-170 + rand() * 160) * Math.PI / 180;
              var dist = 320 + rand() * 320;
              flights.push({
                img: imgs.petals[Math.floor(rand() * imgs.petals.length)],
                sx: it.x + dist * Math.cos(a0), sy: it.y + dist * Math.sin(a0),
                tx: it.x, ty: it.y, appear: it.appear,
                jx: (rand() - 0.5) * 140, jy: (rand() - 0.5) * 140
              });
            }
          });
        });
      }
      var suffixBox = suffix ? {
        text: suffix,
        x: startX + totalW + gap,
        y: H / 2,
        size: suffixSize
      } : null;
      return { items: items, stems: stems, flights: flights, suffix: suffixBox };
    }

    var scene = null, t0 = 0;
    var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function start() {
      loadingDone = true; // ローディング画面を止める
      scene = buildScene();
      t0 = performance.now();
      if (CONFIG.clickReplay) {
        cv.addEventListener('click', function () {
          t0 = performance.now();
          requestAnimationFrame(frame);
        });
      }
      if (reduceMotion) {
        draw(1); // 形成済みの状態で静止表示
      } else {
        requestAnimationFrame(frame);
      }
    }

    function frame(now) {
      var t = Math.min(1, (now - t0) / CONFIG.duration);
      draw(t);
      if (t < 1) requestAnimationFrame(frame); // 終わったら静止（繰り返しなし）
    }

    function draw(t) {
      ctx.clearRect(0, 0, W, H);

      // 飛来する花びら
      scene.flights.forEach(function (f) {
        var startT = Math.max(0, f.appear - 0.30);
        if (t < startT || t > f.appear + 0.03) return;
        var s = Math.min(1, (t - startT) / 0.30);
        var mx = (f.sx + f.tx) / 2 + f.jx, my = (f.sy + f.ty) / 2 + f.jy;
        var px = (1 - s) * (1 - s) * f.sx + 2 * (1 - s) * s * mx + s * s * f.tx;
        var py = (1 - s) * (1 - s) * f.sy + 2 * (1 - s) * s * my + s * s * f.ty;
        var dx = 2 * (1 - s) * (mx - f.sx) + 2 * s * (f.tx - mx);
        var dy = 2 * (1 - s) * (my - f.sy) + 2 * s * (f.ty - my);
        var size = 36 + 64 * s;
        ctx.save();
        ctx.globalAlpha = t <= f.appear ? 0.35 + 0.65 * s : 1 - (t - f.appear) / 0.03;
        ctx.translate(px, py);
        ctx.rotate(Math.atan2(dy, dx));
        ctx.drawImage(f.img, -size / 2, -size / 2, size, size);
        ctx.restore();
      });

      // 茎（進捗に応じて伸びる）
      var stemProg = Math.max(0, Math.min(1, (t - 0.12) / 0.60));
      ctx.strokeStyle = '#468c4b';
      ctx.lineWidth = 13;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      scene.stems.forEach(function (pts) {
        if (stemProg <= 0) return;
        var m = Math.max(2, Math.floor(pts.length * stemProg));
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (var i = 1; i < m; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.stroke();
      });

      // 葉と花（ポップイン）
      scene.items.forEach(function (it) {
        if (t < it.appear) return;
        var size = it.size * easeOutBack((t - it.appear) / 0.14);
        if (size < 2) return;
        ctx.save();
        ctx.translate(it.x, it.y);
        ctx.rotate(it.ang);
        ctx.drawImage(it.img, -size / 2, -size / 2, size, size);
        ctx.restore();
      });

      // 数字の右に添える文字（例: 日）
      if (scene.suffix) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, (t - 0.45) / 0.35));
        ctx.fillStyle = '#14532d';
        ctx.font = '900 ' + Math.round(scene.suffix.size) + 'px "Hiragino Sans","Noto Sans JP",sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(scene.suffix.text, scene.suffix.x, scene.suffix.y);
        ctx.restore();
      }
    }
  }

  // <head>に置かれても動くよう、DOMができてから初期化する
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
