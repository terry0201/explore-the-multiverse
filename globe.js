'use strict';

class InteractiveGlobe {
  constructor(canvas, locations, onSelect, completedIds = new Set(), regions = []) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.locations = locations;
    this.onSelect = onSelect;
    this.completedIds = completedIds;
    this.regions = regions;

    // Rotation in radians (yaw = lon, pitch = lat)
    this.yaw = (-120 * Math.PI) / 180;
    this.pitch = (22 * Math.PI) / 180;
    this.targetYaw = null;
    this.targetPitch = null;

    // Zoom state
    this.zoom = 1.0;
    this.targetZoom = null;
    this.minZoom = 0.85;
    this.maxZoom = 3.2;

    this.selectedId = locations[0]?.id || null;
    this.activePointers = new Map();
    this.lastPinchDist = null;
    this.isDragging = false;
    this.dragMoved = false;
    this.lastX = 0;
    this.lastY = 0;
    this.velX = 0;
    this.velY = 0;

    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.projectedPins = [];
    this.diveState = null;

    // Simplified continent polygons [lat, lon]
    this.continents = [
      [[70,-165],[71,-140],[62,-130],[58,-135],[49,-125],[37,-122],[25,-110],[16,-94],[10,-84],[18,-88],[25,-80],[30,-81],[41,-70],[47,-53],[58,-64],[65,-85],[70,-120]],
      [[11,-75],[10,-62],[4,-51],[-5,-35],[-15,-39],[-23,-43],[-35,-57],[-52,-68],[-54,-73],[-42,-74],[-18,-71],[-5,-81],[5,-77]],
      [[36,-9],[43,-9],[48,-4],[51,2],[55,8],[60,5],[70,20],[68,38],[56,38],[46,32],[42,28],[38,24],[41,16],[44,12],[43,3],[38,-1]],
      [[35,-6],[37,10],[32,20],[31,32],[20,38],[11,51],[2,45],[-12,40],[-26,33],[-34,20],[-22,14],[-6,12],[5,2],[5,-10],[15,-17],[26,-14]],
      [[42,28],[46,42],[56,60],[68,75],[73,105],[68,145],[65,175],[55,160],[44,135],[35,129],[31,121],[22,114],[12,109],[10,104],[1,104],[10,98],[20,93],[22,88],[8,77],[23,68],[25,56],[30,48],[35,36]],
      [[45,142],[42,141],[38,141],[35,140],[34,135],[33,130],[36,136],[40,140]],
      [[-12,131],[-12,137],[-16,146],[-26,153],[-37,150],[-38,141],[-32,131],[-34,115],[-22,114],[-15,124]],
      [[58,-5],[57,-2],[51,1],[50,-5],[54,-4]],
      [[66,-24],[66,-15],[64,-14],[64,-22]],
      [[-34,173],[-41,175],[-46,167],[-42,171]]
    ];

    this.bindEvents();
    this.resize();
    this.loop();
  }

  setCompletedIds(set) {
    this.completedIds = set;
  }

  clampZoom(z) {
    return Math.max(this.minZoom, Math.min(this.maxZoom, z));
  }

  getPinchDistance() {
    const pts = Array.from(this.activePointers.values());
    if (pts.length < 2) return null;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }

  bindEvents() {
    window.addEventListener('resize', () => this.resize());

    // Mouse wheel zoom
    this.canvas.addEventListener(
      'wheel',
      (e) => {
        if (this.diveState) return;
        e.preventDefault();
        this.targetZoom = null;
        const factor = Math.exp(-e.deltaY * 0.0015);
        this.zoom = this.clampZoom(this.zoom * factor);
      },
      { passive: false }
    );

    // Pointer drag & 2-finger pinch zoom
    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.diveState) return;
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.canvas.setPointerCapture(e.pointerId);

      this.targetYaw = null;
      this.targetPitch = null;

      if (this.activePointers.size === 1) {
        this.isDragging = true;
        this.dragMoved = false;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
        this.velX = 0;
        this.velY = 0;
      } else if (this.activePointers.size === 2) {
        this.isDragging = false;
        this.dragMoved = true;
        this.targetZoom = null;
        this.lastPinchDist = this.getPinchDistance();
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.activePointers.has(e.pointerId)) return;
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this.activePointers.size === 2) {
        const dist = this.getPinchDistance();
        if (this.lastPinchDist && dist) {
          this.zoom = this.clampZoom(this.zoom * (dist / this.lastPinchDist));
        }
        this.lastPinchDist = dist;
        return;
      }

      if (!this.isDragging || this.activePointers.size !== 1) return;
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) this.dragMoved = true;

      const sens = 0.006 / Math.sqrt(this.zoom);
      this.yaw += dx * sens;
      this.pitch = Math.max(-1.25, Math.min(1.25, this.pitch + dy * sens));
      this.velX = dx * sens * 0.65;
      this.velY = dy * sens * 0.65;

      this.lastX = e.clientX;
      this.lastY = e.clientY;
    });

    const handlePointerEnd = (e) => {
      const wasSingle = this.activePointers.size === 1;
      this.activePointers.delete(e.pointerId);
      this.lastPinchDist = null;

      if (this.activePointers.size === 1) {
        const remaining = Array.from(this.activePointers.values())[0];
        this.lastX = remaining.x;
        this.lastY = remaining.y;
        this.isDragging = true;
        return;
      }

      if (this.isDragging && wasSingle && !this.dragMoved && e.type === 'pointerup') {
        this.handleClick(e);
      }
      this.isDragging = false;
    };

    this.canvas.addEventListener('pointerup', handlePointerEnd);
    this.canvas.addEventListener('pointercancel', handlePointerEnd);
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = rect.width;
    this.height = rect.height;
    this.canvas.width = Math.max(1, Math.floor(this.width * dpr));
    this.canvas.height = Math.max(1, Math.floor(this.height * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.diveState) {
      this.radius = this.diveState.baseRadius;
    } else {
      this.radius = Math.min(this.width, this.height) * 0.35;
      this.cx = this.width / 2;
      this.cy = this.height / 2;
    }
  }

  startDive(loc, { startCx, startCy, baseRadius, duration = 1300, onFadeStart, onComplete } = {}) {
    if (!loc) {
      onComplete?.();
      return;
    }
    this.isDragging = false;
    this.activePointers.clear();
    this.velX = 0;
    this.velY = 0;
    this.targetYaw = null;
    this.targetPitch = null;
    this.targetZoom = null;
    this.selectedId = loc.id;

    this.resize();
    const initRadius = baseRadius || this.radius;
    const initCx = typeof startCx === 'number' ? startCx : this.cx;
    const initCy = typeof startCy === 'number' ? startCy : this.cy;
    this.radius = initRadius;
    this.cx = initCx;
    this.cy = initCy;

    const targetYaw = (-loc.lon * Math.PI) / 180;
    let yawDelta = targetYaw - this.yaw;
    while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
    while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;

    const targetPitch = (loc.lat * Math.PI) / 180;
    const targetZoom = Math.max(12, (Math.hypot(this.width, this.height) * 1.4) / Math.max(1, initRadius));

    this.diveState = {
      loc,
      startTime: null,
      duration,
      progress: 0,
      startYaw: this.yaw,
      yawDelta,
      startPitch: this.pitch,
      targetPitch,
      startZoom: this.zoom,
      targetZoom,
      startCx: initCx,
      startCy: initCy,
      baseRadius: initRadius,
      fadeStarted: false,
      onFadeStart,
      onComplete
    };
  }

  resetAfterDive(savedZoom = 1.0) {
    this.diveState = null;
    this.zoom = this.clampZoom(savedZoom);
    this.targetZoom = null;
    this.targetYaw = null;
    this.targetPitch = null;
    this.velX = 0;
    this.velY = 0;
    this.resize();
  }

  focusCoordinates(lat, lon, zoomLevel = null) {
    this.targetYaw = (-lon * Math.PI) / 180;
    this.targetPitch = (lat * Math.PI) / 180;
    if (zoomLevel !== null) {
      this.targetZoom = this.clampZoom(zoomLevel);
    }
  }

  focusLocation(loc, zoomLevel = null) {
    if (!loc) return;
    this.selectedId = loc.id;
    this.focusCoordinates(loc.lat, loc.lon, zoomLevel);
  }

  setZoom(zoomLevel) {
    this.targetZoom = this.clampZoom(zoomLevel);
  }

  project(latDeg, lonDeg, activeRadius) {
    const lat = (latDeg * Math.PI) / 180;
    const lon = (lonDeg * Math.PI) / 180 + this.yaw;

    const x0 = Math.cos(lat) * Math.sin(lon);
    const y0 = Math.sin(lat);
    const z0 = Math.cos(lat) * Math.cos(lon);

    const cosP = Math.cos(this.pitch);
    const sinP = Math.sin(this.pitch);
    const y1 = y0 * cosP - z0 * sinP;
    const z1 = y0 * sinP + z0 * cosP;

    return {
      x: this.cx + x0 * activeRadius,
      y: this.cy - y1 * activeRadius,
      z: z1
    };
  }

  handleClick(e) {
    const rect = this.canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    let closest = null;
    let minDist = 24;
    for (const pin of this.projectedPins) {
      const d = Math.hypot(mx - pin.x, my - pin.y);
      if (d < minDist) {
        minDist = d;
        closest = pin.loc;
      }
    }

    if (closest) {
      this.focusLocation(closest, Math.max(this.zoom, 2.0));
      this.onSelect(closest);
    }
  }

  drawFlag(ctx, x, y, isSelected) {
    // Selected halo
    if (isSelected) {
      ctx.beginPath();
      ctx.arc(x, y - 6, 13, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(251, 191, 36, 0.25)';
      ctx.fill();
    }

    // Flag pole
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x, y + 2);
    ctx.lineTo(x, y - 14);
    ctx.stroke();

    // Flag pennant
    ctx.fillStyle = isSelected ? '#ff6b4a' : '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(x, y - 14);
    ctx.lineTo(x + 11, y - 10);
    ctx.lineTo(x, y - 6);
    ctx.closePath();
    ctx.fill();
  }

  drawDot(ctx, x, y, isSelected, pulse) {
    if (isSelected) {
      ctx.beginPath();
      ctx.arc(x, y, 9 + pulse * 6, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 107, 74, 0.28)';
      ctx.fill();
    }

    ctx.beginPath();
    ctx.arc(x, y, isSelected ? 5.5 : 3.8, 0, Math.PI * 2);
    ctx.fillStyle = isSelected ? '#ff6b4a' : '#2dd4bf';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = isSelected ? 1.5 : 1;
    ctx.stroke();
  }

  draw(now) {
    const { ctx, width, height, cx, cy } = this;
    const r = this.radius * this.zoom;
    ctx.clearRect(0, 0, width, height);

    if (r <= 0) return;

    // Atmospheric outer glow
    const glow = ctx.createRadialGradient(cx, cy, r * 0.85, cx, cy, r * 1.26);
    glow.addColorStop(0, 'rgba(45, 212, 191, 0.16)');
    glow.addColorStop(1, 'rgba(5, 13, 23, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.26, 0, Math.PI * 2);
    ctx.fill();

    // Ocean sphere
    const ocean = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
    ocean.addColorStop(0, '#133a59');
    ocean.addColorStop(0.65, '#0a2035');
    ocean.addColorStop(1, '#061321');
    ctx.fillStyle = ocean;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    // Clip to sphere
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();

    // Graticule lines
    ctx.strokeStyle = 'rgba(148, 198, 232, 0.1)';
    ctx.lineWidth = 1;
    for (let lat = -60; lat <= 60; lat += 30) {
      ctx.beginPath();
      let started = false;
      for (let lon = -180; lon <= 180; lon += 10) {
        const p = this.project(lat, lon, r);
        if (p.z > 0) {
          if (!started) {
            ctx.moveTo(p.x, p.y);
            started = true;
          } else {
            ctx.lineTo(p.x, p.y);
          }
        } else {
          started = false;
        }
      }
      ctx.stroke();
    }

    for (let lon = -180; lon < 180; lon += 30) {
      ctx.beginPath();
      let started = false;
      for (let lat = -85; lat <= 85; lat += 10) {
        const p = this.project(lat, lon, r);
        if (p.z > 0) {
          if (!started) {
            ctx.moveTo(p.x, p.y);
            started = true;
          } else {
            ctx.lineTo(p.x, p.y);
          }
        } else {
          started = false;
        }
      }
      ctx.stroke();
    }

    // Continents
    ctx.fillStyle = 'rgba(45, 212, 191, 0.22)';
    ctx.strokeStyle = 'rgba(45, 212, 191, 0.55)';
    ctx.lineWidth = 1.2;

    for (const poly of this.continents) {
      const pts = poly.map(([lat, lon]) => this.project(lat, lon, r));
      if (!pts.some((p) => p.z > -0.15)) continue;
      ctx.beginPath();
      pts.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();

    // Rim highlight
    ctx.strokeStyle = 'rgba(45, 212, 191, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    // Project & draw 100 destination markers (flags for completed, dots for uncompleted)
    this.projectedPins = [];
    const pulse = (Math.sin(now * 0.005) + 1) * 0.5;
    const isDiving = Boolean(this.diveState);
    const diveP = isDiving ? this.diveState.progress : 0;
    const otherAlpha = isDiving ? Math.max(0, 1 - diveP * 2.5) : 1;
    const showLabels = this.zoom >= 1.55;

    for (const loc of this.locations) {
      const p = this.project(loc.lat, loc.lon, r);
      if (p.z <= 0.08) continue;

      const isSelected = loc.id === this.selectedId;
      const isCompleted = this.completedIds.has(loc.id);
      this.projectedPins.push({ x: p.x, y: p.y, loc, isSelected, isCompleted });

      if (!isSelected && otherAlpha <= 0.02) continue;

      if (!isSelected && isDiving) {
        ctx.save();
        ctx.globalAlpha = otherAlpha;
      }

      if (isCompleted) {
        this.drawFlag(ctx, p.x, p.y, isSelected);
      } else {
        this.drawDot(ctx, p.x, p.y, isSelected, pulse);
      }

      if (!isSelected && isDiving) {
        ctx.restore();
      }
    }

    // Draw region names on the globe ONLY when zoomed out; disappear when zoomed in or diving
    if (!isDiving && !showLabels && this.regions.length) {
      ctx.font = '700 12px "Noto Sans TC", sans-serif';
      for (const reg of this.regions) {
        const p = this.project(reg.lat, reg.lon, r);
        if (p.z <= 0.15) continue;
        const label = reg.name;
        const textW = ctx.measureText(label).width;
        const bx = p.x - textW / 2 - 7;
        const by = p.y - 10;
        ctx.fillStyle = 'rgba(11, 25, 41, 0.84)';
        ctx.strokeStyle = 'rgba(45, 212, 191, 0.55)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(bx, by, textW + 14, 20, 10);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#e2f8f5';
        ctx.fillText(label, bx + 7, by + 14);
      }
    }

    // Draw detailed location names ONLY when zoomed in (with simple overlap prevention)
    if (!isDiving && showLabels) {
      const drawnBoxes = [];
      // Draw selected pin label first so it always gets priority
      const sortedPins = [...this.projectedPins].sort((a, b) => Number(b.isSelected) - Number(a.isSelected));

      for (const pin of sortedPins) {
        const label = pin.loc.shortName;
        ctx.font = pin.isSelected ? '700 12px "Noto Sans TC", sans-serif' : '500 11px "Noto Sans TC", sans-serif';
        const textW = ctx.measureText(label).width;
        const lx = pin.x + 12;
        const ly = pin.y - 10;
        const box = { x: lx, y: ly, w: textW + 8, h: 16 };

        const overlaps = drawnBoxes.some(
          (b) => !(box.x + box.w < b.x || box.x > b.x + b.w || box.y + box.h < b.y || box.y > b.y + b.h)
        );
        if (overlaps && !pin.isSelected) continue;

        drawnBoxes.push(box);
        ctx.fillStyle = pin.isSelected ? 'rgba(255, 107, 74, 0.9)' : 'rgba(5, 13, 23, 0.72)';
        ctx.beginPath();
        ctx.roundRect(box.x - 3, box.y, box.w, box.h, 4);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.fillText(label, lx + 1, pin.y + 2);
      }
    }

    // Draw dive target reticle & atmospheric entry veil during dive
    if (isDiving) {
      const tp = this.project(this.diveState.loc.lat, this.diveState.loc.lon, r);
      if (tp.z > 0) {
        // Outer expanding teal ring
        ctx.strokeStyle = `rgba(45, 212, 191, ${Math.max(0, (1 - diveP) * 0.8)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(tp.x, tp.y, 14 + diveP * 130, 0, Math.PI * 2);
        ctx.stroke();

        // Inner expanding coral ring
        ctx.strokeStyle = `rgba(255, 107, 74, ${Math.max(0, (1 - diveP * 0.65) * 0.95)})`;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(tp.x, tp.y, 8 + Math.pow(diveP, 1.7) * 70, 0, Math.PI * 2);
        ctx.stroke();

        // Target arrival pill
        if (diveP < 0.82) {
          const pillAlpha = Math.min(1, (0.82 - diveP) * 3.5);
          const pillText = `正在進入 · ${this.diveState.loc.shortName}`;
          ctx.save();
          ctx.globalAlpha = pillAlpha;
          ctx.font = '700 13px "Noto Sans TC", sans-serif';
          const textW = ctx.measureText(pillText).width;
          const px = tp.x - textW / 2 - 12;
          const py = tp.y + 24;
          ctx.fillStyle = 'rgba(5, 13, 23, 0.88)';
          ctx.strokeStyle = 'rgba(255, 107, 74, 0.75)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.roundRect(px, py, textW + 24, 26, 13);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          ctx.fillText(pillText, px + 12, py + 17);
          ctx.restore();
        }
      }

      if (diveP > 0.55) {
        const veilAlpha = Math.pow((diveP - 0.55) / 0.45, 1.5) * 0.94;
        const veilGrad = ctx.createRadialGradient(
          width / 2,
          height / 2,
          10,
          width / 2,
          height / 2,
          Math.max(width, height) * 0.7
        );
        veilGrad.addColorStop(0, `rgba(8, 21, 35, ${veilAlpha * 0.9})`);
        veilGrad.addColorStop(1, `rgba(8, 21, 35, ${veilAlpha})`);
        ctx.fillStyle = veilGrad;
        ctx.fillRect(0, 0, width, height);
      }
    }
  }

  loop(now = 0) {
    if (!this.diveState && this.canvas.closest('[hidden]')) {
      requestAnimationFrame((t) => this.loop(t));
      return;
    }

    if (this.diveState) {
      const dive = this.diveState;
      if (dive.startTime === null) dive.startTime = now;
      const rawT = Math.min(1, Math.max(0, (now - dive.startTime) / dive.duration));
      dive.progress = rawT;

      // Lock target to center smoothly in the first 52% of the dive
      const rotPhase = Math.min(1, rawT / 0.52);
      const rotEase = 1 - Math.pow(1 - rotPhase, 3);
      this.yaw = dive.startYaw + dive.yawDelta * rotEase;
      this.pitch = dive.startPitch + (dive.targetPitch - dive.startPitch) * rotEase;
      this.cx = dive.startCx + (this.width / 2 - dive.startCx) * rotEase;
      this.cy = dive.startCy + (this.height / 2 - dive.startCy) * rotEase;

      // Accelerating orbital descent zoom
      const zoomEase = 0.15 * rawT + 0.85 * Math.pow(rawT, 2.7);
      this.zoom = dive.startZoom + (dive.targetZoom - dive.startZoom) * zoomEase;

      if (!dive.fadeStarted && rawT >= 0.66) {
        dive.fadeStarted = true;
        dive.onFadeStart?.();
      }

      this.draw(now);

      if (rawT >= 1) {
        const done = dive.onComplete;
        this.diveState = null;
        done?.();
      }
      requestAnimationFrame((t) => this.loop(t));
      return;
    }

    if (this.targetZoom !== null) {
      this.zoom += (this.targetZoom - this.zoom) * 0.12;
      if (Math.abs(this.targetZoom - this.zoom) < 0.004) {
        this.zoom = this.targetZoom;
        this.targetZoom = null;
      }
    }

    if (!this.isDragging && this.activePointers.size === 0) {
      if (this.targetYaw !== null && this.targetPitch !== null) {
        let diff = this.targetYaw - this.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;

        this.yaw += diff * 0.12;
        this.pitch += (this.targetPitch - this.pitch) * 0.12;

        if (Math.abs(diff) < 0.003 && Math.abs(this.targetPitch - this.pitch) < 0.003) {
          this.targetYaw = null;
          this.targetPitch = null;
        }
      } else {
        this.yaw += this.velX;
        this.pitch = Math.max(-1.25, Math.min(1.25, this.pitch + this.velY));
        this.velX *= 0.94;
        this.velY *= 0.94;

        if (!this.reducedMotion && Math.abs(this.velX) < 0.0005 && this.zoom <= 1.25) {
          this.yaw += 0.001;
        }
      }
    }

    this.draw(now);
    requestAnimationFrame((t) => this.loop(t));
  }
}

window.InteractiveGlobe = InteractiveGlobe;
