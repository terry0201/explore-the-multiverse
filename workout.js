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

    // Sky
    const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
    sky.addColorStop(0, theme.skyTop);
    sky.addColorStop(1, theme.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, horizonY);

    // Sun / Moon glow
    ctx.beginPath();
    ctx.arc(width * 0.75, horizonY * 0.42, Math.min(width, height) * 0.08, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 224, 166, 0.28)';
    ctx.fill();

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

    // Perspective Road
    const roadTopW = width * 0.05;
    const roadBotW = width * 0.62;
    const cx = width * 0.5;

    ctx.fillStyle = theme.road;
    ctx.beginPath();
    ctx.moveTo(cx - roadTopW / 2, horizonY);
    ctx.lineTo(cx + roadTopW / 2, horizonY);
    ctx.lineTo(cx + roadBotW / 2, height);
    ctx.lineTo(cx - roadBotW / 2, height);
    ctx.closePath();
    ctx.fill();

    // Road edge & center dashed lines (perspective Z-projection)
    const numSegments = 14;
    for (let i = 0; i < numSegments; i++) {
      const z = ((i - (this.offset % 1) + numSegments) % numSegments) / numSegments;
      const nextZ = z + 0.04;
      if (nextZ > 1) continue;

      const p1 = Math.pow(z, 2.2);
      const p2 = Math.pow(nextZ, 2.2);
      const y1 = horizonY + p1 * (height - horizonY);
      const y2 = horizonY + p2 * (height - horizonY);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = Math.max(1.5, p1 * 7);
      ctx.beginPath();
      ctx.moveTo(cx, y1);
      ctx.lineTo(cx, y2);
      ctx.stroke();

      // Roadside trees / landmarks moving past
      const spread1 = roadTopW * 0.7 + p1 * (roadBotW * 0.72);
      const treeH = 12 + p1 * 110;
      const treeW = 4 + p1 * 28;

      ctx.fillStyle = theme.sceneryColor;
      // Left object
      ctx.beginPath();
      ctx.moveTo(cx - spread1, y1 - treeH);
      ctx.lineTo(cx - spread1 - treeW, y1);
      ctx.lineTo(cx - spread1 + treeW, y1);
      ctx.closePath();
      ctx.fill();

      // Right object
      ctx.beginPath();
      ctx.moveTo(cx + spread1, y1 - treeH);
      ctx.lineTo(cx + spread1 - treeW, y1);
      ctx.lineTo(cx + spread1 + treeW, y1);
      ctx.closePath();
      ctx.fill();
    }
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
