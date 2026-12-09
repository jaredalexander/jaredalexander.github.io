/* NBA Jam (2010 / On Fire Edition) adaptive full-bleed HD hero intro.
 * Adapts to any screen size (desktop widescreen, tablet, portrait mobile):
 *   - World coordinate space is 1280x720 (matching jam-arena-hd.jpg)
 *   - Canvas fills 100% of the hero section with zero dead space
 *   - On portrait/narrow screens, a real NBA Jam-style side-scrolling
 *     broadcast camera tracks Jared from the 3-point arc takeoff across
 *     the court to the rim slam and settles centered on him pointing down
 *     at the "Browse Basketball Eras" CTA button.
 *   - Strictly zero NBA or team logos anywhere.
 */
(function () {
  var section = document.getElementById('era-intro');
  var canvas = document.getElementById('jam-canvas');
  var ctaEl = document.getElementById('jam-cta');
  var replayBtn = document.getElementById('jam-replay');
  if (!section || !canvas) return;

  var ctx = canvas.getContext('2d');
  var W = 1280;
  var H = 720;

  // Dynamic viewport dimensions (CSS pixels)
  var viewW = 1280;
  var viewH = 720;
  var dpr = 1;
  var headerH = 80;

  function measureHeader() {
    var hdr = document.querySelector('.birdseye-header');
    return hdr ? Math.max(48, Math.round(hdr.getBoundingClientRect().height)) : 64;
  }

  function resizeCanvas() {
    var rect = section.getBoundingClientRect();
    viewW = Math.max(320, Math.round(rect.width || window.innerWidth));
    viewH = Math.max(320, Math.round(rect.height || window.innerHeight));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    headerH = measureHeader();
    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
  }

  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);
  if ('ResizeObserver' in window) {
    new ResizeObserver(resizeCanvas).observe(section);
  }

  // Exact court coordinates in 1280x720 world space
  var TAKEOFF_X = 252;    // Right behind the white 3-point arc on the left
  var TAKEOFF_Y = 588;    // Hardwood floor Y at 3-point takeoff
  var RIM_X = 942;        // Exact center of the orange rim
  var RIM_Y = 230;        // Exact height of the orange rim
  var LAND_X = 816;       // Floor landing spot in front of the hoop
  var LAND_Y = 598;

  // Timeline (seconds)
  var T_COIL_END    = 0.34;
  var T_FLIGHT_END  = 1.92;
  var T_HITSTOP_END = 2.01;
  var T_HANG_END    = 2.18;
  var T_LAND_END    = 2.72;
  var T_CTA_SHOW    = 2.82;
  var T_NET_FADE_START = 4.6;
  var T_NET_FADE_END   = 6.1;

  // Load HD assets
  function loadImg(src) {
    var img = new Image();
    img._ready = false;
    img.onload = function () { img._ready = true; };
    img.src = src;
    return img;
  }

  var ASSET_V = '?v=5';
  var arenaImg = loadImg('personal/basketball/jam-arena-hd.jpg' + ASSET_V);
  var launchImg = loadImg('personal/basketball/jam-jared-dribble.png' + ASSET_V);
  var dunkImg = loadImg('personal/basketball/jam-jared-dunk.png' + ASSET_V);
  var spinImg = loadImg('personal/basketball/jam-jared-spin.png' + ASSET_V);
  var ballImg = loadImg('personal/basketball/jam-basketball-hd.png' + ASSET_V);

  // Particle systems
  var flames = [];
  var sparks = [];
  var flashes = [];
  var shockwaves = [];

  var reducedMotion = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var elapsed = reducedMotion ? T_NET_FADE_END + 0.5 : 0;
  var running = false;
  var rafId = null;
  var lastTs = null;
  var ctaShown = false;
  var slamTriggered = false;
  var takeoffBurstDone = false;

  // Smooth side-scrolling camera state in world X
  var smoothCamX = TAKEOFF_X + 70;

  function resetAnimation() {
    elapsed = 0;
    flames = [];
    sparks = [];
    flashes = [];
    shockwaves = [];
    ctaShown = false;
    slamTriggered = false;
    takeoffBurstDone = false;
    smoothCamX = TAKEOFF_X + 70;
    if (ctaEl) ctaEl.classList.remove('visible');
    if (replayBtn) replayBtn.classList.remove('visible');
  }

  function spawnFlame(x, y, vx, vy, count, radiusBase) {
    for (var i = 0; i < count; i++) {
      flames.push({
        x: x + (Math.random() - 0.5) * 22,
        y: y + (Math.random() - 0.5) * 22,
        vx: vx + (Math.random() - 0.5) * 60,
        vy: vy - 30 - Math.random() * 68,
        life: 0,
        maxLife: 0.26 + Math.random() * 0.32,
        radius: (radiusBase || 22) + Math.random() * 14
      });
    }
  }

  function spawnSparks(x, y, vx, vy, count, speed) {
    for (var i = 0; i < count; i++) {
      var ang = Math.random() * Math.PI * 2;
      var spd = (speed || 120) * (0.4 + Math.random() * 0.9);
      sparks.push({
        x: x + (Math.random() - 0.5) * 16,
        y: y + (Math.random() - 0.5) * 16,
        vx: vx + Math.cos(ang) * spd,
        vy: vy + Math.sin(ang) * spd - 40,
        life: 0,
        maxLife: 0.35 + Math.random() * 0.5,
        size: 2 + Math.random() * 3.2
      });
    }
  }

  function spawnCameraFlashes(count) {
    for (var i = 0; i < count; i++) {
      flashes.push({
        x: 40 + Math.random() * (W - 80),
        y: 65 + Math.random() * 240,
        life: 0,
        maxLife: 0.14 + Math.random() * 0.14,
        radius: 14 + Math.random() * 18
      });
    }
  }

  function triggerTakeoffBurst() {
    spawnFlame(TAKEOFF_X, TAKEOFF_Y - 14, -40, -90, 28, 28);
    spawnSparks(TAKEOFF_X, TAKEOFF_Y - 10, 0, -60, 38, 230);
    shockwaves.push({
      x: TAKEOFF_X,
      y: TAKEOFF_Y - 4,
      r: 16,
      maxR: 135,
      scaleY: 0.34,
      life: 0,
      maxLife: 0.44,
      color: 'rgba(255, 195, 50, '
    });
    spawnCameraFlashes(6);
  }

  function triggerSlamExplosion() {
    spawnFlame(RIM_X, RIM_Y + 4, 0, -60, 40, 32);
    spawnSparks(RIM_X, RIM_Y, 0, -40, 80, 350);
    shockwaves.push({
      x: RIM_X,
      y: RIM_Y,
      r: 18,
      maxR: 220,
      scaleY: 1,
      life: 0,
      maxLife: 0.42,
      color: 'rgba(255, 220, 100, '
    });
    shockwaves.push({
      x: RIM_X,
      y: RIM_Y,
      r: 10,
      maxR: 150,
      scaleY: 1,
      life: 0,
      maxLife: 0.32,
      color: 'rgba(255, 110, 20, '
    });
    spawnCameraFlashes(12);
  }

  function spriteCenterFromHand(hx, hy, spriteW, spriteH, rot) {
    var lx = (0.355 - 0.5) * spriteW;
    var ly = (0.115 - 0.5) * spriteH - 4;
    var c = Math.cos(rot);
    var s = Math.sin(rot);
    var rx = lx * c - ly * s;
    var ry = lx * s + ly * c;
    return { x: hx - rx, y: hy - ry };
  }

  function drawBasketballHD(x, y, radius, onFire, t, spinMode) {
    ctx.save();

    if (onFire) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      var corona = ctx.createRadialGradient(x, y, radius * 0.4, x, y, radius * 2.5);
      corona.addColorStop(0, 'rgba(255, 252, 180, 0.92)');
      corona.addColorStop(0.35, 'rgba(255, 145, 20, 0.72)');
      corona.addColorStop(0.7, 'rgba(230, 45, 0, 0.32)');
      corona.addColorStop(1, 'rgba(200, 10, 0, 0)');
      ctx.fillStyle = corona;
      ctx.beginPath();
      ctx.arc(x, y, radius * 2.5, 0, Math.PI * 2);
      ctx.fill();

      for (var k = 0; k < 6; k++) {
        var ang = -Math.PI / 2 + (k - 2.5) * 0.34 + Math.sin(t * 22 + k * 2) * 0.12;
        var len = radius * (1.2 + Math.abs(Math.sin(t * 26 + k * 1.7)) * 0.85);
        var fx = x + Math.cos(ang) * len;
        var fy = y + Math.sin(ang) * len;
        var fg = ctx.createRadialGradient(x, y - radius * 0.4, 2, fx, fy, radius * 0.85);
        fg.addColorStop(0, 'rgba(255, 240, 120, 0.85)');
        fg.addColorStop(0.6, 'rgba(255, 90, 0, 0.45)');
        fg.addColorStop(1, 'rgba(255, 30, 0, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(fx * 0.65 + x * 0.35, fy * 0.65 + y * 0.35, radius * 0.82, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Subtle fingertip contact shadow underneath when spinning on finger
    if (spinMode) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.beginPath();
      ctx.ellipse(x, y + radius + 1, radius * 0.34, 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (ballImg._ready) {
      var d = radius * 2;
      if (spinMode) {
        // Photorealistic 3D horizontal finger-spin:
        // Scroll the real pebbled-leather basketball texture horizontally inside
        // a clipped sphere while keeping fixed 3D arena lighting & specular gloss!
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.clip();

        // Base pebbled-leather fill so edges never show seams during wrap
        ctx.drawImage(ballImg, x - radius, y - radius, d, d);

        // Scroll two zoomed texture tiles horizontally for realistic high-speed spin
        var tileW = d * 1.32;
        var tileH = d * 1.24;
        var scrollX = ((t * 175) % tileW);
        ctx.globalAlpha = 0.88;
        ctx.drawImage(ballImg, x - radius - scrollX, y - tileH / 2, tileW, tileH);
        ctx.drawImage(ballImg, x - radius - scrollX + tileW, y - tileH / 2, tileW, tileH);
        ctx.globalAlpha = 1;

        // Re-apply fixed 3D spherical arena shading & top-left spotlight sheen
        var sphereShade = ctx.createRadialGradient(
          x - radius * 0.32, y - radius * 0.34, radius * 0.12,
          x, y, radius * 1.05
        );
        sphereShade.addColorStop(0, 'rgba(255, 245, 220, 0.24)');
        sphereShade.addColorStop(0.42, 'rgba(255, 255, 255, 0)');
        sphereShade.addColorStop(0.76, 'rgba(15, 6, 2, 0.22)');
        sphereShade.addColorStop(1, 'rgba(8, 3, 1, 0.62)');
        ctx.fillStyle = sphereShade;
        ctx.fillRect(x - radius, y - radius, d, d);

        ctx.restore();
      } else {
        // Photorealistic 3D leather basketball rotating in flight / dunk / bounce
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(t * 7.5);
        ctx.drawImage(ballImg, -radius, -radius, d, d);
        if (onFire) {
          // Warm firelight glow over the leather surface while ON FIRE
          ctx.globalCompositeOperation = 'lighter';
          var hotGlow = ctx.createRadialGradient(-radius * 0.2, -radius * 0.2, 2, 0, 0, radius);
          hotGlow.addColorStop(0, 'rgba(255, 220, 110, 0.42)');
          hotGlow.addColorStop(0.65, 'rgba(255, 95, 10, 0.24)');
          hotGlow.addColorStop(1, 'rgba(255, 40, 0, 0)');
          ctx.fillStyle = hotGlow;
          ctx.beginPath();
          ctx.arc(0, 0, radius, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    } else {
      // Lightweight fallback while ballImg loads
      ctx.fillStyle = '#d95e16';
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawBurningNet(t, intensity) {
    if (intensity <= 0.01) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    var rimGlow = ctx.createRadialGradient(RIM_X, RIM_Y + 26, 8, RIM_X, RIM_Y + 26, 92);
    rimGlow.addColorStop(0, 'rgba(255, 240, 140, ' + (0.65 * intensity).toFixed(2) + ')');
    rimGlow.addColorStop(0.45, 'rgba(255, 100, 10, ' + (0.42 * intensity).toFixed(2) + ')');
    rimGlow.addColorStop(1, 'rgba(255, 20, 0, 0)');
    ctx.fillStyle = rimGlow;
    ctx.beginPath();
    ctx.arc(RIM_X, RIM_Y + 26, 92, 0, Math.PI * 2);
    ctx.fill();

    for (var i = 0; i < 11; i++) {
      var nx = RIM_X - 28 + i * 5.6 + Math.sin(t * 18 + i * 1.3) * 4;
      var ny = RIM_Y + 34 + Math.sin(t * 14 + i) * 5;
      var fh = (26 + Math.abs(Math.sin(t * 21 + i * 2.1)) * 34) * intensity;
      var grad = ctx.createRadialGradient(nx, ny, 2, nx, ny - fh * 0.45, fh * 0.65);
      grad.addColorStop(0, 'rgba(255, 255, 200, ' + (0.85 * intensity).toFixed(2) + ')');
      grad.addColorStop(0.4, 'rgba(255, 150, 20, ' + (0.65 * intensity).toFixed(2) + ')');
      grad.addColorStop(0.8, 'rgba(230, 40, 0, ' + (0.25 * intensity).toFixed(2) + ')');
      grad.addColorStop(1, 'rgba(200, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(nx, ny - fh * 0.35, 12, fh * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function updateParticles(dt) {
    for (var i = flames.length - 1; i >= 0; i--) {
      var f = flames[i];
      f.life += dt;
      if (f.life >= f.maxLife) { flames.splice(i, 1); continue; }
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vy -= 45 * dt;
      f.vx *= 0.96;
    }

    for (var j = sparks.length - 1; j >= 0; j--) {
      var s = sparks[j];
      s.life += dt;
      if (s.life >= s.maxLife) { sparks.splice(j, 1); continue; }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 320 * dt;
    }

    for (var k = flashes.length - 1; k >= 0; k--) {
      flashes[k].life += dt;
      if (flashes[k].life >= flashes[k].maxLife) flashes.splice(k, 1);
    }

    for (var m = shockwaves.length - 1; m >= 0; m--) {
      var sw = shockwaves[m];
      sw.life += dt;
      if (sw.life >= sw.maxLife) { shockwaves.splice(m, 1); continue; }
      sw.r = 16 + (sw.maxR - 16) * (1 - Math.pow(1 - sw.life / sw.maxLife, 2));
    }

    if (Math.random() < dt * 2.8) spawnCameraFlashes(1);
  }

  function drawParticles() {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (var i = 0; i < flames.length; i++) {
      var f = flames[i];
      var p = f.life / f.maxLife;
      var alpha = (1 - p) * 0.78;
      var rad = f.radius * (0.65 + p * 0.85);
      var grad = ctx.createRadialGradient(f.x, f.y, 1, f.x, f.y, rad);
      if (p < 0.35) {
        grad.addColorStop(0, 'rgba(255, 255, 210, ' + alpha.toFixed(2) + ')');
        grad.addColorStop(0.4, 'rgba(255, 175, 30, ' + (alpha * 0.85).toFixed(2) + ')');
        grad.addColorStop(0.75, 'rgba(240, 60, 0, ' + (alpha * 0.45).toFixed(2) + ')');
        grad.addColorStop(1, 'rgba(180, 10, 0, 0)');
      } else {
        grad.addColorStop(0, 'rgba(255, 165, 30, ' + alpha.toFixed(2) + ')');
        grad.addColorStop(0.55, 'rgba(220, 45, 0, ' + (alpha * 0.55).toFixed(2) + ')');
        grad.addColorStop(1, 'rgba(140, 0, 0, 0)');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(f.x, f.y, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    for (var j = 0; j < sparks.length; j++) {
      var s = sparks[j];
      var sp = s.life / s.maxLife;
      var sa = 1 - sp;
      ctx.fillStyle = sp < 0.4
        ? 'rgba(255, 250, 170, ' + sa.toFixed(2) + ')'
        : 'rgba(255, 115, 20, ' + sa.toFixed(2) + ')';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size * (1 - sp * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }

    for (var m = 0; m < shockwaves.length; m++) {
      var sw = shockwaves[m];
      var swa = (1 - sw.life / sw.maxLife) * 0.85;
      ctx.save();
      ctx.translate(sw.x, sw.y);
      ctx.scale(1, sw.scaleY);
      ctx.strokeStyle = sw.color + swa.toFixed(2) + ')';
      ctx.lineWidth = 5 * (1 - sw.life / sw.maxLife) + 1;
      ctx.beginPath();
      ctx.arc(0, 0, sw.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  function drawCameraFlashes() {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < flashes.length; i++) {
      var fl = flashes[i];
      var a = 1 - fl.life / fl.maxLife;
      var g = ctx.createRadialGradient(fl.x, fl.y, 1, fl.x, fl.y, fl.radius);
      g.addColorStop(0, 'rgba(255, 255, 255, ' + (a * 0.95).toFixed(2) + ')');
      g.addColorStop(0.35, 'rgba(220, 235, 255, ' + (a * 0.45).toFixed(2) + ')');
      g.addColorStop(1, 'rgba(200, 220, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(fl.x, fl.y, fl.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Adaptive screen-space broadcast HUD (positioned cleanly below site header)
  function drawBroadcastHUD(t, onFire, turboFill) {
    ctx.save();
    var topY = headerH + 10;
    var isCompact = viewW < 760;

    // Subtle top vignette behind HUD
    var topGrad = ctx.createLinearGradient(0, headerH, 0, topY + (isCompact ? 84 : 96));
    topGrad.addColorStop(0, 'rgba(4, 6, 14, 0.82)');
    topGrad.addColorStop(1, 'rgba(4, 6, 14, 0)');
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, headerH, viewW, isCompact ? 96 : 108);

    if (isCompact) {
      // Dedicated Mobile / Portrait HUD: clean top strip below site header
      var mPad = 12;
      var leftW = Math.min(185, viewW * 0.48);

      // Left: P1 + ALEXANDER + TURBO bar
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.font = 'italic 900 14px "Russo One", Impact, sans-serif';
      ctx.fillStyle = 'rgba(0,0,0,0.85)';
      ctx.fillText('ALEXANDER #50', mPad + 1, topY + 3);
      var mNameGrad = ctx.createLinearGradient(0, topY, 0, topY + 18);
      mNameGrad.addColorStop(0, '#ffffff');
      mNameGrad.addColorStop(0.55, '#ffe66d');
      mNameGrad.addColorStop(1, '#f59e0b');
      ctx.fillStyle = mNameGrad;
      ctx.fillText('ALEXANDER #50', mPad, topY + 2);

      var barX = mPad, barY = topY + 22, barW = leftW, barH = 10;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(barX + 4, barY);
      ctx.lineTo(barX + barW, barY);
      ctx.lineTo(barX + barW - 4, barY + barH);
      ctx.lineTo(barX, barY + barH);
      ctx.closePath();
      ctx.fillStyle = 'rgba(10, 14, 28, 0.9)';
      ctx.fill();
      ctx.save();
      ctx.clip();
      var fw = barW * Math.max(0, Math.min(1, turboFill));
      var fg = ctx.createLinearGradient(barX, barY, barX + barW, barY);
      if (onFire) {
        fg.addColorStop(0, '#ff2a00');
        fg.addColorStop(0.5, Math.sin(t * 18) > 0 ? '#ffaa00' : '#ff5500');
        fg.addColorStop(1, '#fff799');
      } else {
        fg.addColorStop(0, '#1e6bff');
        fg.addColorStop(1, '#7dd3fc');
      }
      ctx.fillStyle = fg;
      ctx.fillRect(barX, barY, fw, barH);
      ctx.restore();
      ctx.strokeStyle = onFire ? '#ffbe33' : '#94a3b8';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();

      ctx.font = 'italic 700 9px "Russo One", sans-serif';
      ctx.fillStyle = onFire ? '#ffe066' : '#cbd5e1';
      ctx.fillText(onFire ? 'TURBO ★ ON FIRE' : 'TURBO', barX + 2, barY + barH + 4);

      // Right: Compact metallic status badge
      var sbW = Math.min(168, viewW * 0.44);
      var sbX = viewW - sbW - mPad;
      var sbY = topY + 2;
      var sbH = 34;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(sbX + 10, sbY);
      ctx.lineTo(sbX + sbW, sbY);
      ctx.lineTo(sbX + sbW - 6, sbY + sbH);
      ctx.lineTo(sbX, sbY + sbH);
      ctx.closePath();

      var sbGrad = ctx.createLinearGradient(0, sbY, 0, sbY + sbH);
      if (onFire) {
        sbGrad.addColorStop(0, '#4a1208');
        sbGrad.addColorStop(1, '#160508');
      } else {
        sbGrad.addColorStop(0, '#1b2748');
        sbGrad.addColorStop(1, '#080c1a');
      }
      ctx.fillStyle = sbGrad;
      ctx.fill();
      ctx.strokeStyle = onFire ? '#ffaa22' : '#94a3b8';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'italic 900 12px "Russo One", Impact, sans-serif';
      var bText = onFire ? "HE'S ON FIRE!" : 'BASKETBALL ERAS';
      ctx.fillStyle = 'rgba(0,0,0,0.85)';
      ctx.fillText(bText, sbX + sbW / 2 + 1, sbY + sbH / 2 + 1);
      ctx.fillStyle = onFire
        ? (Math.floor(t * 10) % 2 === 0 ? '#fff59d' : '#ff9914')
        : '#f8fafc';
      ctx.fillText(bText, sbX + sbW / 2, sbY + sbH / 2);
      ctx.restore();

      ctx.restore();
      return;
    }

    // Full desktop/tablet 3-column NBA Jam HD broadcast HUD
    var padX = Math.max(24, Math.min(44, viewW * 0.03));

    // P1 cyan badge
    ctx.fillStyle = '#0e63d6';
    ctx.beginPath();
    ctx.moveTo(padX + 8, topY + 14);
    ctx.lineTo(padX + 48, topY + 14);
    ctx.lineTo(padX + 40, topY + 38);
    ctx.lineTo(padX, topY + 38);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#7ec8ff';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.font = 'italic 900 15px "Russo One", Impact, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('P1', padX + 24, topY + 27);

    // ALEXANDER
    ctx.textAlign = 'left';
    ctx.font = 'italic 900 21px "Russo One", Impact, sans-serif';
    ctx.fillStyle = 'rgba(0,0,0,0.85)';
    ctx.fillText('ALEXANDER', padX + 60, topY + 12);
    var nameGrad = ctx.createLinearGradient(0, topY, 0, topY + 22);
    nameGrad.addColorStop(0, '#ffffff');
    nameGrad.addColorStop(0.5, '#ffe66d');
    nameGrad.addColorStop(1, '#f59e0b');
    ctx.fillStyle = nameGrad;
    ctx.fillText('ALEXANDER', padX + 58, topY + 10);

    // Metallic TURBO bar
    var bx = padX + 56, by = topY + 24, bw = Math.min(220, viewW * 0.2), bh = 15;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(bx + 6, by);
    ctx.lineTo(bx + bw, by);
    ctx.lineTo(bx + bw - 6, by + bh);
    ctx.lineTo(bx, by + bh);
    ctx.closePath();
    ctx.fillStyle = 'rgba(10, 14, 28, 0.9)';
    ctx.fill();
    ctx.save();
    ctx.clip();

    var fwDesktop = bw * Math.max(0, Math.min(1, turboFill));
    var fillGrad = ctx.createLinearGradient(bx, by, bx + bw, by);
    if (onFire) {
      var pulse = 0.5 + 0.5 * Math.sin(t * 18);
      fillGrad.addColorStop(0, '#ff2a00');
      fillGrad.addColorStop(0.5, pulse > 0.5 ? '#ffaa00' : '#ff5500');
      fillGrad.addColorStop(1, '#fff799');
    } else {
      fillGrad.addColorStop(0, '#1e6bff');
      fillGrad.addColorStop(0.6, '#38bdf8');
      fillGrad.addColorStop(1, '#e0f2fe');
    }
    ctx.fillStyle = fillGrad;
    ctx.fillRect(bx, by, fwDesktop, bh);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.fillRect(bx, by, fwDesktop, bh * 0.45);
    ctx.restore();

    ctx.strokeStyle = onFire ? '#ffbe33' : '#94a3b8';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    ctx.font = 'italic 700 11px "Russo One", sans-serif';
    ctx.fillStyle = onFire ? '#ffe066' : '#cbd5e1';
    ctx.fillText(onFire ? 'TURBO  ★  ON FIRE' : 'TURBO', bx + 2, by + bh + 12);

    // Center unbranded metallic scoreboard pill
    var sw = Math.min(276, viewW * 0.3), sh = 46;
    var sx = viewW / 2 - sw / 2, sy = topY + 2;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(sx + 14, sy);
    ctx.lineTo(sx + sw - 14, sy);
    ctx.lineTo(sx + sw, sy + sh);
    ctx.lineTo(sx, sy + sh);
    ctx.closePath();

    var sbGradD = ctx.createLinearGradient(0, sy, 0, sy + sh);
    if (onFire) {
      sbGradD.addColorStop(0, '#4a1208');
      sbGradD.addColorStop(0.5, '#260808');
      sbGradD.addColorStop(1, '#120408');
    } else {
      sbGradD.addColorStop(0, '#1b2748');
      sbGradD.addColorStop(0.5, '#0c1224');
      sbGradD.addColorStop(1, '#060914');
    }
    ctx.fillStyle = sbGradD;
    ctx.fill();
    ctx.strokeStyle = onFire ? '#ffaa22' : '#94a3b8';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sx + 18, sy + 2);
    ctx.lineTo(sx + sw - 18, sy + 2);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'italic 900 19px "Russo One", Impact, sans-serif';
    var badgeText = onFire ? "HE'S ON FIRE!" : 'BASKETBALL ERAS';
    ctx.fillStyle = 'rgba(0,0,0,0.85)';
    ctx.fillText(badgeText, viewW / 2 + 2, sy + sh / 2 + 2);
    ctx.fillStyle = onFire
      ? (Math.floor(t * 10) % 2 === 0 ? '#fff59d' : '#ff9914')
      : '#f8fafc';
    ctx.fillText(badgeText, viewW / 2, sy + sh / 2);
    ctx.restore();

    // Top-right label
    ctx.textAlign = 'right';
    ctx.font = 'italic 900 18px "Russo One", Impact, sans-serif';
    ctx.fillStyle = 'rgba(0,0,0,0.8)';
    ctx.fillText('BASKETBALL', viewW - padX + 2, topY + 14);
    ctx.fillStyle = '#ffe66d';
    ctx.fillText('BASKETBALL', viewW - padX, topY + 12);

    ctx.font = 'italic 700 12px "Russo One", sans-serif';
    ctx.fillStyle = '#93c5fd';
    ctx.fillText('CAREER HIGHLIGHTS', viewW - padX, topY + 34);

    ctx.restore();
  }

  function renderFrame(dt) {
    var t = elapsed;

    // Net fire intensity: ignites at dunk, burns ~2.7s, then smoothly extinguishes
    var netFireIntensity = 0;
    if (t >= T_FLIGHT_END) {
      if (t < T_NET_FADE_START) {
        netFireIntensity = 1.0;
      } else if (t < T_NET_FADE_END) {
        netFireIntensity = 1 - (t - T_NET_FADE_START) / (T_NET_FADE_END - T_NET_FADE_START);
      } else {
        netFireIntensity = 0;
      }
    }

    var onFire = t < T_NET_FADE_END;
    var turboFill = t < T_NET_FADE_START ? 1 : Math.max(0.45, netFireIntensity);
    var shakeX = 0, shakeY = 0;
    var camZoom = 1;

    var activeSprite = launchImg;
    var spriteW = 260, spriteH = 260;
    var px = TAKEOFF_X;
    var py = TAKEOFF_Y;
    var pRot = 0;
    var scaleX = 1, scaleY = 1;
    var isAirborne = false;
    var floorY = TAKEOFF_Y;
    var ballX = TAKEOFF_X + 42;
    var ballY = TAKEOFF_Y - 56;
    var ballR = 19;
    var showBall = true;
    var ballSpinningOnFinger = false;
    var desiredCamX = TAKEOFF_X + 70;

    if (t < T_COIL_END) {
      activeSprite = launchImg;
      spriteW = 258; spriteH = 258;
      var cp = t / T_COIL_END;
      px = TAKEOFF_X;
      py = TAKEOFF_Y + cp * 10;
      scaleY = 1 - cp * 0.14;
      scaleX = 1 + cp * 0.10;
      ballX = px + 44;
      ballY = py - 58 + cp * 12;
      desiredCamX = TAKEOFF_X + 70;
      spawnFlame(px, TAKEOFF_Y - 12, -15, -55, 2, 22);
      spawnFlame(ballX, ballY, -10, -40, 1, 18);
    } else if (t < T_FLIGHT_END) {
      if (!takeoffBurstDone) {
        takeoffBurstDone = true;
        triggerTakeoffBurst();
      }
      isAirborne = true;
      activeSprite = dunkImg;
      spriteW = 276; spriteH = 276;

      var fp = (t - T_COIL_END) / (T_FLIGHT_END - T_COIL_END);
      var startHandX = TAKEOFF_X + 12;
      var startHandY = TAKEOFF_Y - 220;
      var endHandX = RIM_X - 4;
      var endHandY = RIM_Y - 6;

      var hx = startHandX + (endHandX - startHandX) * Math.pow(fp, 0.92);
      var linearY = startHandY + (endHandY - startHandY) * fp;
      var hy = linearY - Math.sin(fp * Math.PI) * 145;

      if (fp < 0.72) {
        pRot = -0.14 + (fp / 0.72) * 0.24;
      } else {
        var slamP = (fp - 0.72) / 0.28;
        pRot = 0.10 + slamP * slamP * 0.36;
      }

      var center = spriteCenterFromHand(hx, hy, spriteW, spriteH, pRot);
      px = Math.min(center.x, RIM_X - 24);
      py = center.y;
      floorY = TAKEOFF_Y + (LAND_Y - TAKEOFF_Y) * fp;
      ballX = hx;
      ballY = hy;

      desiredCamX = px + 65;
      camZoom = 1 + Math.sin(fp * Math.PI) * 0.055;

      spawnFlame(ballX, ballY, -95, 14, 3, 22);
      spawnFlame(px - 24, py + 12, -110, 18, 2, 24);
      if (Math.random() < 0.85) spawnSparks(ballX, ballY, -100, 10, 3, 110);
    } else if (t < T_LAND_END) {
      if (!slamTriggered) {
        slamTriggered = true;
        triggerSlamExplosion();
      }
      var st = t - T_FLIGHT_END;

      if (st < 0.44) {
        var mag = (1 - st / 0.44) * 16;
        shakeX = (Math.random() - 0.5) * mag * 2;
        shakeY = (Math.random() - 0.5) * mag * 2;
      }

      if (st < 0.36) {
        ballX = RIM_X + st * 14;
        ballY = RIM_Y + 6 + st * st * 2550;
        if (ballY > LAND_Y - ballR) ballY = LAND_Y - ballR;
      } else {
        var bt = st - 0.36;
        ballX = RIM_X + 5 + bt * 175;
        ballY = LAND_Y - ballR - Math.abs(Math.sin(bt * 8.2)) * 90 * Math.exp(-bt * 1.6);
      }

      var rimCenter = spriteCenterFromHand(RIM_X - 4, RIM_Y - 2, 276, 276, 0.46);
      var dropStartX = Math.min(rimCenter.x, RIM_X - 24);
      var dropStartY = rimCenter.y;

      if (t < T_HANG_END) {
        isAirborne = true;
        activeSprite = dunkImg;
        spriteW = 276; spriteH = 276;
        px = dropStartX;
        py = dropStartY + (t - T_FLIGHT_END) * 32;
        pRot = 0.46;
        desiredCamX = RIM_X - 40;
      } else {
        var dp = (t - T_HANG_END) / (T_LAND_END - T_HANG_END);
        isAirborne = dp < 0.88;
        if (isAirborne) {
          activeSprite = dunkImg;
          spriteW = 276; spriteH = 276;
          px = dropStartX + (LAND_X - dropStartX) * dp;
          py = dropStartY + (LAND_Y - 126 - dropStartY) * (dp * dp);
          pRot = 0.46 * (1 - dp);
        } else {
          activeSprite = spinImg;
          spriteW = 296; spriteH = 296;
          px = LAND_X;
          py = LAND_Y;
          var lb = Math.sin(((dp - 0.88) / 0.12) * Math.PI);
          scaleY = 1 - lb * 0.08;
          scaleX = 1 + lb * 0.06;
        }
        desiredCamX = LAND_X + 10;
      }
      floorY = LAND_Y;

      if (Math.random() < 0.7) spawnFlame(RIM_X, RIM_Y + 20, 0, -55, 2, 20);
      if (Math.random() < 0.55) spawnSparks(RIM_X, RIM_Y + 16, 0, -50, 2, 125);
    } else {
      // Phase 4: Landed — facing camera, smiling, spinning the basketball on his fingertip!
      var postT = t - T_LAND_END;
      activeSprite = spinImg;
      spriteW = 296; spriteH = 296;
      px = LAND_X;
      py = LAND_Y;
      floorY = LAND_Y;
      desiredCamX = LAND_X;
      var breathe = Math.sin(t * 4.2) * 0.012;
      scaleY = 1 + breathe;
      scaleX = 1 - breathe * 0.5;

      // Exact fingertip world position on jam-jared-spin.png:
      // Measured normalized fingertip = (0.2739, 0.1818), feet anchored at 0.9682
      var tipLocalX = (0.2739 - 0.5) * spriteW * scaleX;
      var tipLocalY = (0.1818 - 0.9682) * spriteH * scaleY;
      var targetBallX = px + tipLocalX;
      var targetBallY = py + tipLocalY - ballR + 2;

      // Smoothly bounce the dunked ball right up onto Jared's raised fingertip!
      var catchDur = 0.34;
      if (postT < catchDur) {
        var cp2 = postT / catchDur;
        var easeOut = 1 - Math.pow(1 - cp2, 2);
        var startBX = RIM_X + 5 + (T_LAND_END - T_FLIGHT_END - 0.36) * 175;
        var startBY = LAND_Y - ballR - 45;
        ballX = startBX + (targetBallX - startBX) * easeOut;
        ballY = startBY + (targetBallY - startBY) * easeOut - Math.sin(cp2 * Math.PI) * 90;
        ballSpinningOnFinger = cp2 > 0.65;
      } else {
        ballX = targetBallX;
        ballY = targetBallY + Math.sin(t * 12) * 0.8;
        ballSpinningOnFinger = true;
      }
      showBall = true;

      if (netFireIntensity > 0.08) {
        if (Math.random() < 0.45 * netFireIntensity) {
          spawnFlame(RIM_X, RIM_Y + 22, 0, -42, 1, 16 * netFireIntensity);
        }
        if (Math.random() < 0.35 * netFireIntensity) {
          spawnSparks(RIM_X, RIM_Y + 18, 0, -38, 1, 75);
        }
      }

      if (!ctaShown && t >= T_CTA_SHOW) {
        ctaShown = true;
        if (ctaEl) ctaEl.classList.add('visible');
        if (replayBtn) replayBtn.classList.add('visible');
      }
    }

    if (!(t >= T_FLIGHT_END && t < T_HITSTOP_END)) {
      updateParticles(dt);
    }

    // Smooth camera pan in world X (active on portrait/narrow viewports!)
    var lerpFactor = Math.min(1, dt * 6.5);
    smoothCamX += (desiredCamX - smoothCamX) * lerpFactor;

    // --- ADAPTIVE FULL-BLEED CAMERA TRANSFORM ---
    // Fill 100% of the visible area below the fixed white header with ZERO dead space!
    var usableH = Math.max(240, viewH - headerH);
    var coverScale = Math.max(viewW / W, usableH / H);
    var totalScale = coverScale * camZoom;

    var visWorldW = viewW / totalScale;
    var visWorldH = usableH / totalScale;

    var minCamX = visWorldW / 2;
    var maxCamX = W - visWorldW / 2;
    var camFocusX = minCamX < maxCamX
      ? Math.max(minCamX, Math.min(maxCamX, smoothCamX))
      : W / 2;

    var minCamY = visWorldH / 2;
    var maxCamY = H - visWorldH / 2;
    var camFocusY = minCamY < maxCamY
      ? Math.max(minCamY, Math.min(maxCamY, H * 0.5))
      : H / 2;

    // --- RENDER ADAPTIVE HD FRAME ---
    ctx.fillStyle = '#06070f';
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.save();
    ctx.translate(viewW / 2 + shakeX * coverScale, headerH + usableH / 2 + shakeY * coverScale);
    ctx.scale(totalScale, totalScale);
    ctx.translate(-camFocusX, -camFocusY);

    // 1. HD Arena Backdrop
    if (arenaImg._ready) {
      ctx.drawImage(arenaImg, 0, 0, W, H);
    } else {
      ctx.fillStyle = '#070914';
      ctx.fillRect(0, 0, W, H);
    }

    // 2. Camera flashbulbs in stands
    drawCameraFlashes();

    // 3. Fiery takeoff pulse ring on the 3-point arc
    if (t < T_FLIGHT_END) {
      var ringAlpha = t < T_COIL_END
        ? 0.65 + Math.sin(t * 16) * 0.2
        : Math.max(0, 0.8 - (t - T_COIL_END) * 1.5);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      var rg = ctx.createRadialGradient(TAKEOFF_X, TAKEOFF_Y, 8, TAKEOFF_X, TAKEOFF_Y, 72);
      rg.addColorStop(0, 'rgba(255, 220, 90, ' + (ringAlpha * 0.6).toFixed(2) + ')');
      rg.addColorStop(0.55, 'rgba(255, 100, 15, ' + (ringAlpha * 0.45).toFixed(2) + ')');
      rg.addColorStop(1, 'rgba(255, 30, 0, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.ellipse(TAKEOFF_X, TAKEOFF_Y, 72, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 4. Warm firelight cast onto glossy hardwood during the fiery leap
    if (t < T_LAND_END + 0.4) {
      var flAlpha = t < T_LAND_END ? 1 : Math.max(0, 1 - (t - T_LAND_END) / 0.4);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      var flGlow = ctx.createRadialGradient(px, floorY, 10, px, floorY, 150);
      flGlow.addColorStop(0, 'rgba(255, 155, 40, ' + (0.34 * flAlpha).toFixed(2) + ')');
      flGlow.addColorStop(0.5, 'rgba(255, 70, 10, ' + (0.15 * flAlpha).toFixed(2) + ')');
      flGlow.addColorStop(1, 'rgba(255, 30, 0, 0)');
      ctx.fillStyle = flGlow;
      ctx.beginPath();
      ctx.ellipse(px, floorY, 150, 44, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 5. Ground shadow under Jared
    var heightAboveFloor = isAirborne ? Math.max(0, floorY - (py + spriteH * 0.4)) : 0;
    var shadowScale = Math.max(0.38, 1 - heightAboveFloor / 460);
    ctx.fillStyle = 'rgba(4, 6, 16, ' + (0.58 * shadowScale).toFixed(2) + ')';
    ctx.beginPath();
    ctx.ellipse(px, floorY + 2, 60 * shadowScale, 16 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // 6. Subtle glossy hardwood floor reflection when standing
    if (!isAirborne && activeSprite._ready) {
      var feetAnchor = activeSprite === spinImg ? 0.9682 : 0.94;
      ctx.save();
      ctx.globalAlpha = 0.14;
      ctx.translate(px, floorY + 4);
      ctx.scale(scaleX, -scaleY * 0.38);
      ctx.drawImage(activeSprite, -spriteW / 2, -spriteH * feetAnchor, spriteW, spriteH);
      ctx.restore();
    }

    // 7. Volumetric fire & sparks trail
    drawParticles();

    // 8. HD Jared #50 Sprite
    if (activeSprite._ready) {
      var feetFrac = activeSprite === spinImg ? 0.9682 : 0.94;
      ctx.save();
      if (isAirborne) {
        ctx.translate(px, py);
        ctx.rotate(pRot);
        ctx.scale(scaleX, scaleY);
        ctx.shadowColor = 'rgba(255, 130, 15, 0.85)';
        ctx.shadowBlur = 26;
        ctx.drawImage(activeSprite, -spriteW / 2, -spriteH / 2, spriteW, spriteH);
      } else {
        ctx.translate(px, py);
        ctx.scale(scaleX, scaleY);
        if (t < T_LAND_END + 0.5) {
          ctx.shadowColor = 'rgba(255, 120, 15, 0.65)';
          ctx.shadowBlur = 20;
        }
        ctx.drawImage(activeSprite, -spriteW / 2, -spriteH * feetFrac, spriteW, spriteH);
      }
      ctx.restore();
    }

    // 9. HD Basketball (flaming during dunk, smoothly spinning on fingertip after!)
    if (showBall) {
      drawBasketballHD(ballX, ballY, ballR, t < T_LAND_END + 0.35, t, ballSpinningOnFinger);
    }

    // 10. Burning Net (fades out cleanly a few seconds after the dunk)
    drawBurningNet(t, netFireIntensity);

    // 11. Impact flash on dunk contact
    if (t >= T_FLIGHT_END && t < T_HITSTOP_END) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      var flashG = ctx.createRadialGradient(RIM_X, RIM_Y, 10, RIM_X, RIM_Y, 320);
      flashG.addColorStop(0, 'rgba(255, 255, 230, 0.85)');
      flashG.addColorStop(0.45, 'rgba(255, 175, 40, 0.35)');
      flashG.addColorStop(1, 'rgba(255, 80, 0, 0)');
      ctx.fillStyle = flashG;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    ctx.restore();

    // 12. Adaptive Screen-Space Broadcast HUD (always crisp & right below header!)
    drawBroadcastHUD(t, onFire, turboFill);
  }

  function loop(ts) {
    if (!running) return;
    if (lastTs == null) lastTs = ts;
    var dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    if (!reducedMotion) {
      elapsed += dt;
    }
    renderFrame(dt);
    rafId = requestAnimationFrame(loop);
  }

  function start() {
    if (running) return;
    resizeCanvas();
    running = true;
    lastTs = null;
    rafId = requestAnimationFrame(loop);
  }

  function pause() {
    running = false;
    if (rafId != null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  if (ctaEl) {
    ctaEl.addEventListener('click', function () {
      var firstEra = document.getElementById('era-old-man');
      if (firstEra) firstEra.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  if (replayBtn) {
    replayBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      reducedMotion = false;
      resetAnimation();
      start();
    });
  }

  var track = document.getElementById('track');
  if (track && 'IntersectionObserver' in window) {
    var hasLeftView = false;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting && entry.intersectionRatio >= 0.35) {
          if (hasLeftView && !reducedMotion) {
            hasLeftView = false;
            resetAnimation();
          }
          start();
        } else {
          if (elapsed > 0.25) hasLeftView = true;
          pause();
        }
      });
    }, { root: track, threshold: [0.35] });
    io.observe(section);
  } else {
    start();
  }

  if (reducedMotion) {
    ctaShown = true;
    smoothCamX = LAND_X + 18;
    if (ctaEl) ctaEl.classList.add('visible');
    if (replayBtn) replayBtn.classList.add('visible');
    renderFrame(0.016);
  }
})();
