'use strict';

class ScenicRouteRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.offset = 0;
    this.speedKmh = 8;
    this.isPaused = false;
    this.theme = {
      skyTop: '#0b2436',
      skyBottom: '#1d4f63',
      mountainFar: '#123347',
      mountainNear: '#0d2638',
      ground: '#16302b',
      road: '#242c37',
      sceneryColor: '#2dd4bf'
    };
    this.rafId = null;
    this.lastTime = performance.now();
    // Deterministic starfield so fantasy skies never allocate per frame
    this.stars = Array.from({ length: 60 }, (_, i) => ({
      u: ((i * 73 + 19) % 97) / 97,
      v: ((i * 41 + 11) % 89) / 89,
      r: (i % 3) * 0.65 + 0.75,
      phase: i * 0.7
    }));
    window.addEventListener('resize', () => this.resize());
  }

  setTheme(theme) {
    if (theme) this.theme = theme;
  }

  setSpeed(kmh) {
    this.speedKmh = Math.max(0, kmh);
  }

  setPaused(paused) {
    this.isPaused = paused;
  }

  resize() {
    if (!this.canvas.parentElement) return;
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(1, rect.width);
    this.height = Math.max(1, rect.height);
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  start() {
    this.resize();
    this.lastTime = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;
      if (!this.isPaused) {
        // Advance scenic travel proportional to real-time speed
        this.offset += this.speedKmh * dt * 0.45;
      }
      this.draw();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  draw() {
    const { ctx, width, height, theme } = this;
    if (!width || !height) return;

    const horizonY = height * 0.48;
    const cx = width * 0.5;

    // Sky
    const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
    sky.addColorStop(0, theme.skyTop);
    sky.addColorStop(1, theme.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, horizonY);

    // Optional fantasy starfield
    if (theme.stars) {
      for (const st of this.stars) {
        const twinkle = 0.45 + 0.55 * Math.sin(this.offset * 1.4 + st.phase);
        ctx.fillStyle = `rgba(241, 245, 249, ${twinkle.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(st.u * width, st.v * horizonY * 0.92, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Celestial body: retro synth sun, twin moons, or soft Earth sun/moon glow
    if (theme.synthSun) {
      const sunR = Math.min(width, height) * 0.16;
      const sunY = horizonY * 0.62;
      const sunGrad = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
      sunGrad.addColorStop(0, '#fde047');
      sunGrad.addColorStop(0.55, '#fb7185');
      sunGrad.addColorStop(1, '#c026d3');
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, sunY, sunR, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = sunGrad;
      ctx.fillRect(cx - sunR, sunY - sunR, sunR * 2, sunR * 2);
      ctx.fillStyle = theme.skyBottom;
      for (let k = 0; k < 5; k++) {
        const stripeY = sunY + sunR * (0.05 + k * 0.18);
        ctx.fillRect(cx - sunR, stripeY, sunR * 2, 3 + k * 1.6);
      }
      ctx.restore();
    } else if (theme.twinMoons) {
      ctx.beginPath();
      ctx.arc(width * 0.72, horizonY * 0.38, Math.min(width, height) * 0.09, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(253, 186, 116, 0.35)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(width * 0.58, horizonY * 0.28, Math.min(width, height) * 0.035, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(226, 232, 240, 0.45)';
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(width * 0.75, horizonY * 0.42, Math.min(width, height) * 0.08, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 224, 166, 0.28)';
      ctx.fill();
    }

    // Optional floating sky islands
    if (theme.floatingIslands) {
      const islands = [
        [width * 0.18, horizonY * 0.42, 74, 34],
        [width * 0.48, horizonY * 0.26, 56, 26],
        [width * 0.82, horizonY * 0.48, 86, 38]
      ];
      for (const [ix, iy, iw, ih] of islands) {
        const bob = Math.sin(this.offset * 0.4 + ix) * 4;
        ctx.fillStyle = '#1e3a5f';
        ctx.beginPath();
        ctx.moveTo(ix - iw, iy + bob);
        ctx.lineTo(ix + iw, iy + bob);
        ctx.lineTo(ix + iw * 0.2, iy + ih + bob);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#34d399';
        ctx.fillRect(ix - iw, iy - 5 + bob, iw * 2, 6);
      }
    }

    // Far mountains (subtle parallax)
    ctx.fillStyle = theme.mountainFar;
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    for (let x = 0; x <= width + 40; x += 40) {
      const h = Math.sin(x * 0.008 + 1.2) * 38 + Math.cos(x * 0.017) * 18 + 55;
      ctx.lineTo(x, horizonY - h);
    }
    ctx.lineTo(width, horizonY);
    ctx.closePath();
    ctx.fill();

    // Near hills
    ctx.fillStyle = theme.mountainNear;
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    for (let x = 0; x <= width + 30; x += 30) {
      const h = Math.sin(x * 0.012 + 3.4) * 24 + 32;
      ctx.lineTo(x, horizonY - h);
    }
    ctx.lineTo(width, horizonY);
    ctx.closePath();
    ctx.fill();

    // Ground
    ctx.fillStyle = theme.ground;
    ctx.fillRect(0, horizonY, width, height - horizonY);

    // Optional perspective neon grid on the ground plane
    const numSegments = 14;
    if (theme.neonGrid) {
      ctx.save();
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.22)';
      ctx.lineWidth = 1;
      for (let g = -6; g <= 6; g++) {
        ctx.beginPath();
        ctx.moveTo(cx + g * (width * 0.025), horizonY);
        ctx.lineTo(cx + g * (width * 0.16), height);
        ctx.stroke();
      }
      for (let i = 0; i < numSegments; i++) {
        const z = ((i - (this.offset % 1) + numSegments) % numSegments) / numSegments;
        const p1 = Math.pow(z, 2.2);
        const y1 = horizonY + p1 * (height - horizonY);
        ctx.beginPath();
        ctx.moveTo(0, y1);
        ctx.lineTo(width, y1);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Perspective Road
    const roadTopW = width * 0.05;
    const roadBotW = width * 0.62;

    ctx.fillStyle = theme.road;
    ctx.beginPath();
    ctx.moveTo(cx - roadTopW / 2, horizonY);
    ctx.lineTo(cx + roadTopW / 2, horizonY);
    ctx.lineTo(cx + roadBotW / 2, height);
    ctx.lineTo(cx - roadBotW / 2, height);
    ctx.closePath();
    ctx.fill();

    // Road edge & center dashed lines (perspective Z-projection)
    for (let i = 0; i < numSegments; i++) {
      const z = ((i - (this.offset % 1) + numSegments) % numSegments) / numSegments;
      const nextZ = z + 0.04;
      if (nextZ > 1) continue;

      const p1 = Math.pow(z, 2.2);
      const p2 = Math.pow(nextZ, 2.2);
      const y1 = horizonY + p1 * (height - horizonY);
      const y2 = horizonY + p2 * (height - horizonY);

      if (theme.rainbowRoad) {
        const zFull = Math.min(1, z + 1 / numSegments);
        const pFull = Math.pow(zFull, 2.2);
        const yFull = horizonY + pFull * (height - horizonY);
        const w1 = roadTopW + p1 * (roadBotW - roadTopW);
        const w2 = roadTopW + pFull * (roadBotW - roadTopW);
        const hue = (i * 30) % 360;
        ctx.fillStyle = `hsla(${hue}, 85%, 56%, 0.72)`;
        ctx.beginPath();
        ctx.moveTo(cx - w1 / 2, y1);
        ctx.lineTo(cx + w1 / 2, y1);
        ctx.lineTo(cx + w2 / 2, yFull);
        ctx.lineTo(cx - w2 / 2, yFull);
        ctx.closePath();
        ctx.fill();
      }

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = Math.max(1.5, p1 * 7);
      ctx.beginPath();
      ctx.moveTo(cx, y1);
      ctx.lineTo(cx, y2);
      ctx.stroke();

      // Roadside landmarks moving past
      const spread1 = roadTopW * 0.7 + p1 * (roadBotW * 0.72);
      const treeH = 12 + p1 * 110;
      const treeW = 4 + p1 * 28;
      this.drawRoadsideLandmark(ctx, cx, y1, spread1, treeW, treeH, p1, theme);
    }

    if (theme.neonRails) {
      ctx.strokeStyle = theme.railColor || theme.sceneryColor;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx - roadTopW / 2, horizonY);
      ctx.lineTo(cx - roadBotW / 2, height);
      ctx.moveTo(cx + roadTopW / 2, horizonY);
      ctx.lineTo(cx + roadBotW / 2, height);
      ctx.stroke();
    }
  }

  drawRoadsideLandmark(ctx, cx, y1, spread1, treeW, treeH, p1, theme) {
    if (theme.landmark === 'ring') {
      const archR = Math.max(16, spread1 * 0.85);
      ctx.strokeStyle = theme.sceneryColor;
      ctx.lineWidth = Math.max(1.5, p1 * 5);
      ctx.beginPath();
      ctx.arc(cx, y1 - archR * 0.2, archR, Math.PI, 0);
      ctx.stroke();
      return;
    }

    if (theme.landmark === 'skyscraper') {
      const bw = Math.max(6, treeW * 1.15);
      const bh = treeH * 1.45;
      for (const dir of [-1, 1]) {
        const bx = cx + dir * spread1 - bw / 2;
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(bx, y1 - bh, bw, bh);
        ctx.strokeStyle = theme.sceneryColor;
        ctx.lineWidth = Math.max(1, p1 * 2.5);
        ctx.strokeRect(bx, y1 - bh, bw, bh);
        ctx.fillStyle = theme.sceneryColor;
        ctx.fillRect(bx + bw * 0.25, y1 - bh + bh * 0.15, bw * 0.5, Math.max(2, p1 * 6));
      }
      return;
    }

    if (theme.landmark === 'crystal') {
      for (const dir of [-1, 1]) {
        const sx = cx + dir * spread1;
        ctx.fillStyle = theme.sceneryColor;
        ctx.beginPath();
        ctx.moveTo(sx, y1 - treeH * 1.15);
        ctx.lineTo(sx - treeW * 0.75, y1 - treeH * 0.35);
        ctx.lineTo(sx, y1);
        ctx.lineTo(sx + treeW * 0.75, y1 - treeH * 0.35);
        ctx.closePath();
        ctx.fill();
      }
      return;
    }

    if (theme.landmark === 'dome') {
      const domeR = Math.max(6, treeW * 0.95);
      for (const dir of [-1, 1]) {
        const dx = cx + dir * spread1;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
        ctx.strokeStyle = theme.sceneryColor;
        ctx.lineWidth = Math.max(1.2, p1 * 2.5);
        ctx.beginPath();
        ctx.arc(dx, y1, domeR, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      return;
    }

    if (theme.landmark === 'lava_spire') {
      for (const dir of [-1, 1]) {
        const sx = cx + dir * spread1;
        ctx.fillStyle = '#1c1917';
        ctx.beginPath();
        ctx.moveTo(sx, y1 - treeH * 1.15);
        ctx.lineTo(sx - treeW, y1);
        ctx.lineTo(sx + treeW, y1);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = theme.sceneryColor;
        ctx.lineWidth = Math.max(1, p1 * 2.5);
        ctx.beginPath();
        ctx.moveTo(sx, y1 - treeH * 0.95);
        ctx.lineTo(sx, y1);
        ctx.stroke();
      }
      return;
    }

    // Default Earth triangular trees / landmarks
    ctx.fillStyle = theme.sceneryColor;
    ctx.beginPath();
    ctx.moveTo(cx - spread1, y1 - treeH);
    ctx.lineTo(cx - spread1 - treeW, y1);
    ctx.lineTo(cx - spread1 + treeW, y1);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx + spread1, y1 - treeH);
    ctx.lineTo(cx + spread1 - treeW, y1);
    ctx.lineTo(cx + spread1 + treeW, y1);
    ctx.closePath();
    ctx.fill();
  }
}

function generateTCX(record) {
  const startIso = new Date(record.timestamp).toISOString();
  return `<?xml version="1.0" encoding="UTF-8"?>
<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2">
  <Activities>
    <Activity Sport="Running">
      <Id>${startIso}</Id>
      <Lap StartTime="${startIso}">
        <TotalTimeSeconds>${record.seconds}</TotalTimeSeconds>
        <DistanceMeters>${Math.round(record.distanceKm * 1000)}</DistanceMeters>
        <Calories>${Math.round(record.calories)}</Calories>
        <AverageHeartRateBpm><Value>${record.avgHr}</Value></AverageHeartRateBpm>
        <Intensity>Active</Intensity>
        <TriggerMethod>Manual</TriggerMethod>
      </Lap>
      <Notes>Explore the World Web — ${record.routeName}</Notes>
    </Activity>
  </Activities>
</TrainingCenterDatabase>`;
}

window.ScenicRouteRenderer = ScenicRouteRenderer;
window.generateTCX = generateTCX;
