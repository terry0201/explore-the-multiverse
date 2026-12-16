'use strict';

class InteractiveGlobe {
  constructor(canvas, locations, onSelect, completedIds = new Set(), regions = [], multiverseLocations = []) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.locations = locations;
    this.multiverseLocations = multiverseLocations;
    this.onSelect = onSelect;
    this.completedIds = completedIds;
    this.regions = regions;

    // Realm ('earth' | 'multiverse')
    this.realm = 'earth';
    this.vortexYaw = 0;
    this.vortexPitch = 0.25;
    this.targetVortexYaw = null;
    this.portalTransition = 1;
    this.stars = Array.from({ length: 70 }, (_, i) => ({
      u: ((i * 71 + 13) % 97) / 97,
      v: ((i * 37 + 23) % 89) / 89,
      r: (i % 3) * 0.6 + 0.7,
      phase: i * 0.65
    }));
    // Deterministic cosmic star cluster & nebula dust particles matching reference wormhole
    this.iconCanvas = document.getElementById('wormhole-icon-canvas');
    this.iconCtx = this.iconCanvas ? this.iconCanvas.getContext('2d') : null;
    const starColors = ['#ffffff', '#fde047', '#bae6fd', '#fda4af'];
    this.wormholeStars = Array.from({ length: 95 }, (_, i) => {
      const inUpperLeftCluster = i < 38;
      const u = inUpperLeftCluster
        ? 0.06 + ((i * 31 + 7) % 37) / 115
        : 0.08 + ((i * 67 + 19) % 83) / 95;
      const v = inUpperLeftCluster
        ? 0.08 + ((i * 43 + 11) % 39) / 100
        : 0.08 + ((i * 53 + 29) % 83) / 95;
      return {
        u,
        v,
        r: inUpperLeftCluster ? (i % 4 === 0 ? 1.7 : 0.9) : ((i % 3) * 0.55 + 0.65),
        color: starColors[i % starColors.length],
        phase: i * 0.52,
        flare: i % 9 === 0
      };
    });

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
    this.downX = 0;
    this.downY = 0;
    this.lastX = 0;
    this.lastY = 0;
    this.velX = 0;
    this.velY = 0;

    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.projectedPins = [];
    this.projectedRegions = [];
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

  setRealm(realm) {
    if (this.realm === realm) return;
    this.realm = realm;
    this.isDragging = false;
    this.activePointers.clear();
    this.velX = 0;
    this.velY = 0;
    this.targetYaw = null;
    this.targetPitch = null;
    this.targetVortexYaw = null;
    this.targetZoom = null;
    this.zoom = 1.0;
    this.portalTransition = this.reducedMotion ? 1 : 0.08;
    this.canvas.setAttribute(
      'aria-label',
      realm === 'multiverse'
        ? '多元宇宙蟲洞，可拖曳旋轉並點擊標記選擇虛擬與幻想運動賽道'
        : '可拖曳旋轉的 3D 地球儀，點擊標記選擇運動路線'
    );
    this.resize();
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
      this.targetVortexYaw = null;

      if (this.activePointers.size === 1) {
        this.isDragging = true;
        this.dragMoved = false;
        this.downX = e.clientX;
        this.downY = e.clientY;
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
      if (Math.hypot(e.clientX - this.downX, e.clientY - this.downY) > 7) {
        this.dragMoved = true;
      }

      const sens = 0.006 / Math.sqrt(this.zoom);
      if (this.realm === 'multiverse') {
        this.targetVortexYaw = null;
        this.vortexYaw += dx * sens;
        this.vortexPitch = Math.max(-0.45, Math.min(0.75, this.vortexPitch + dy * sens * 0.65));
        this.velX = dx * sens * 0.65;
        this.velY = dy * sens * 0.45;
      } else {
        this.yaw += dx * sens;
        this.pitch = Math.max(-1.25, Math.min(1.25, this.pitch + dy * sens));
        this.velX = dx * sens * 0.65;
        this.velY = dy * sens * 0.65;
      }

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
      this.radius = Math.min(this.width, this.height) * 0.33;
      if (this.realm === 'earth' && this.width > 640) {
        this.cx = this.width * 0.39;
        this.cy = this.height * 0.53;
      } else {
        this.cx = this.width * 0.48;
        this.cy = this.height * 0.51;
      }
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
    this.targetVortexYaw = null;
    this.targetZoom = null;
    this.selectedId = loc.id;

    this.resize();
    const initRadius = baseRadius || this.radius;
    const initCx = this.cx;
    const initCy = this.cy;
    this.radius = initRadius;
    this.cx = initCx;
    this.cy = initCy;

    if (loc.isMultiverse || this.realm === 'multiverse') {
      const targetVortexYaw = Math.PI * 0.5 - ((loc.vortexAngle || 0) * Math.PI) / 180;
      let yawDelta = targetVortexYaw - this.vortexYaw;
      while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
      while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;

      this.diveState = {
        loc,
        isMultiverseDive: true,
        startTime: null,
        duration,
        progress: 0,
        startVortexYaw: this.vortexYaw,
        vortexYawDelta: yawDelta,
        startZoom: this.zoom,
        targetZoom: 10.5,
        startCx: initCx,
        startCy: initCy,
        baseRadius: initRadius,
        fadeStarted: false,
        onFadeStart,
        onComplete
      };
      return;
    }

    const targetYaw = (-loc.lon * Math.PI) / 180;
    let yawDelta = targetYaw - this.yaw;
    while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
    while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;

    const targetPitch = (loc.lat * Math.PI) / 180;
    const targetZoom = Math.max(12, (Math.hypot(this.width, this.height) * 1.4) / Math.max(1, initRadius));

    this.diveState = {
      loc,
      isMultiverseDive: false,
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
    this.targetVortexYaw = null;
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
    if (loc.isMultiverse) {
      this.targetVortexYaw = Math.PI * 0.5 - ((loc.vortexAngle || 0) * Math.PI) / 180;
      if (zoomLevel !== null) {
        this.targetZoom = this.clampZoom(zoomLevel);
      }
      return;
    }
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

    if (this.realm === 'earth' && this.projectedRegions.length) {
      for (const rBox of this.projectedRegions) {
        if (mx >= rBox.x && mx <= rBox.x + rBox.w && my >= rBox.y && my <= rBox.y + rBox.h) {
          this.onSelect({ isRegion: true, region: rBox.region });
          return;
        }
      }
    }

    let closest = null;
    let minDist = this.realm === 'multiverse' ? 32 : 26;
    for (const pin of this.projectedPins) {
      const b = pin.labelBox;
      if (b && mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) {
        closest = pin.loc;
        break;
      }
      const d = Math.hypot(mx - pin.x, my - pin.y);
      if (d < minDist) {
        minDist = d;
        closest = pin.loc;
      }
    }

    if (closest) {
      const targetZoom = this.realm === 'multiverse' ? Math.max(this.zoom, 1.15) : Math.max(this.zoom, 2.0);
      this.focusLocation(closest, targetZoom);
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

  drawFantasyDot(ctx, x, y, isSelected, pulse, color = '#c084fc') {
    if (isSelected) {
      ctx.beginPath();
      ctx.arc(x, y, 10 + pulse * 6, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(232, 121, 249, 0.34)';
      ctx.fill();
    }

    ctx.beginPath();
    ctx.arc(x, y, isSelected ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fillStyle = isSelected ? '#ff6b4a' : color;
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = isSelected ? 1.8 : 1.2;
    ctx.stroke();
  }

  draw(now) {
    this.projectedRegions = [];
    if (this.realm === 'multiverse') {
      this.drawMultiverse(now);
      return;
    }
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
        const boxW = textW + 14;
        const boxH = 20;
        this.projectedRegions.push({ region: reg, x: bx, y: by, w: boxW, h: boxH });
        ctx.fillStyle = 'rgba(11, 25, 41, 0.84)';
        ctx.strokeStyle = 'rgba(45, 212, 191, 0.55)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(bx, by, boxW, boxH, 10);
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
        pin.labelBox = { x: box.x - 3, y: box.y, w: box.w, h: box.h };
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

  drawMultiverse(now) {
    const { ctx, width, height, cx, cy } = this;
    ctx.clearRect(0, 0, width, height);
    if (!width || !height || this.radius <= 0) return;

    // Deep-space twinkling stars
    for (const st of this.stars) {
      const alpha = this.reducedMotion ? 0.65 : 0.35 + 0.55 * ((Math.sin(now * 0.002 + st.phase) + 1) * 0.5);
      ctx.fillStyle = `rgba(226, 232, 240, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(st.u * width, st.v * height, st.r, 0, Math.PI * 2);
      ctx.fill();
    }

    const scaleAnim = 0.72 + 0.28 * this.portalTransition;
    const R = this.radius * 1.15 * this.zoom * scaleAnim;
    const tilt = 0.76 + 0.14 * Math.sin(this.vortexPitch);

    const isDiving = Boolean(this.diveState);
    const diveP = isDiving ? this.diveState.progress : 0;
    const rotPhase = Math.min(1, diveP / 0.52);
    const rotEase = 1 - Math.pow(1 - rotPhase, 3);
    const otherAlpha = isDiving ? Math.max(0, 1 - diveP * 2.5) : 1;

    // Shift vortex center smoothly during dive so the target portal locks dead-center
    let vcx = cx;
    let vcy = cy;
    let diveTargetOffset = { x: 0, y: 0 };
    if (isDiving && this.diveState.loc) {
      const dLoc = this.diveState.loc;
      const dAng = ((dLoc.vortexAngle || 0) * Math.PI) / 180 + this.vortexYaw;
      const dDist = R * (dLoc.vortexRing || 0.5);
      const offX = Math.cos(dAng) * dDist;
      const offY = Math.sin(dAng) * dDist * tilt;
      diveTargetOffset = { x: offX, y: offY };
      vcx = cx - offX * rotEase;
      vcy = cy - offY * rotEase;
    }

    // Cosmic nebula & 3D curved reference-style wormhole tunnel
    const spin = this.vortexYaw + (this.reducedMotion ? 0 : now * 0.0009);
    const coreOffset = this.drawReferenceWormhole(ctx, vcx, vcy, R, tilt, spin, now, false);

    // Project & draw virtual/fantasy track nodes around the wormhole
    this.projectedPins = [];
    const pulse = (Math.sin(now * 0.005) + 1) * 0.5;

    for (const loc of this.multiverseLocations) {
      const ang = ((loc.vortexAngle || 0) * Math.PI) / 180 + this.vortexYaw;
      const dist = R * (loc.vortexRing || 0.5);
      const px = vcx + Math.cos(ang) * dist;
      const py = vcy + Math.sin(ang) * dist * tilt;

      const isSelected = loc.id === this.selectedId;
      const isCompleted = this.completedIds.has(loc.id);
      this.projectedPins.push({ x: px, y: py, loc, isSelected, isCompleted });

      if (!isSelected && otherAlpha <= 0.02) continue;

      if (!isSelected && isDiving) {
        ctx.save();
        ctx.globalAlpha = otherAlpha;
      }

      // Outer dimensional portal ring around each track node
      const portalColor = loc.theme?.sceneryColor || '#c084fc';
      ctx.strokeStyle = isSelected ? '#ff6b4a' : portalColor;
      ctx.lineWidth = isSelected ? 2 : 1.2;
      ctx.beginPath();
      ctx.ellipse(px, py, isSelected ? 16 : 11, (isSelected ? 16 : 11) * 0.65, 0, 0, Math.PI * 2);
      ctx.stroke();

      if (isCompleted) {
        this.drawFlag(ctx, px, py, isSelected);
      } else {
        this.drawFantasyDot(ctx, px, py, isSelected, pulse, portalColor);
      }

      if (!isSelected && isDiving) {
        ctx.restore();
      }
    }

    // Track labels with overlap prevention (selected track always prioritized)
    const drawnBoxes = [];
    if (!isDiving) {
      const sortedPins = [...this.projectedPins].sort((a, b) => Number(b.isSelected) - Number(a.isSelected));

      for (const pin of sortedPins) {
        const label = pin.loc.shortName;
        ctx.font = pin.isSelected ? '700 12px "Noto Sans TC", sans-serif' : '600 11px "Noto Sans TC", sans-serif';
        const textW = ctx.measureText(label).width;
        const boxW = textW + 12;
        const boxH = 18;
        const bx = pin.x - boxW / 2;
        const by = pin.y + 10;
        const box = { x: bx, y: by, w: boxW, h: boxH };

        const overlaps = drawnBoxes.some(
          (b) => !(box.x + box.w < b.x || box.x > b.x + b.w || box.y + box.h < b.y || box.y > b.y + b.h)
        );
        if (overlaps && !pin.isSelected) continue;

        drawnBoxes.push(box);
        pin.labelBox = box;
        ctx.fillStyle = pin.isSelected ? 'rgba(255, 107, 74, 0.92)' : 'rgba(15, 8, 36, 0.86)';
        ctx.strokeStyle = pin.isSelected ? '#ffd7ce' : 'rgba(168, 85, 247, 0.65)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(box.x, box.y, box.w, box.h, 9);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.fillText(label, box.x + 6, box.y + 13);
      }
    }

    // Place Multiverse Core pill without colliding with any track label
    if (!isDiving && this.zoom < 1.8) {
      ctx.font = '700 11px "Noto Sans TC", sans-serif';
      const coreLabel = '多元宇宙核心';
      const cw = ctx.measureText(coreLabel).width;
      const pillW = cw + 16;
      const pillH = 22;
      const lx = coreOffset.x - pillW / 2;
      const candidateYs = [
        coreOffset.y - pillH / 2,
        coreOffset.y - pillH / 2 - R * 0.16,
        coreOffset.y - pillH / 2 + R * 0.16
      ];
      const clearY = candidateYs.find((ly) => {
        const cBox = { x: lx, y: ly, w: pillW, h: pillH };
        return !drawnBoxes.some(
          (b) => !(cBox.x + cBox.w < b.x || cBox.x > b.x + b.w || cBox.y + cBox.h < b.y || cBox.y > b.y + b.h)
        );
      });
      if (typeof clearY === 'number') {
        ctx.fillStyle = 'rgba(15, 8, 36, 0.84)';
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.85)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(lx, clearY, pillW, pillH, 11);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#f8fafc';
        ctx.fillText(coreLabel, lx + 8, clearY + 15);
      }
    }

    // Hyperspace dive transition overlay
    if (isDiving) {
      const tx = vcx + diveTargetOffset.x;
      const ty = vcy + diveTargetOffset.y;

      // Radial hyperspace warp streaks
      ctx.save();
      for (let s = 0; s < 24; s++) {
        const ang = (s * Math.PI * 2) / 24 + diveP * 0.6;
        const innerR = 16 + diveP * 40;
        const outerR = innerR + 40 + Math.pow(diveP, 1.5) * Math.max(width, height) * 0.55;
        ctx.strokeStyle = s % 2 === 0
          ? `rgba(56, 189, 248, ${Math.min(0.75, diveP * 1.1)})`
          : `rgba(232, 121, 249, ${Math.min(0.75, diveP * 1.1)})`;
        ctx.lineWidth = 1.4 + diveP * 2;
        ctx.beginPath();
        ctx.moveTo(tx + Math.cos(ang) * innerR, ty + Math.sin(ang) * innerR);
        ctx.lineTo(tx + Math.cos(ang) * outerR, ty + Math.sin(ang) * outerR);
        ctx.stroke();
      }
      ctx.restore();

      ctx.strokeStyle = `rgba(168, 85, 247, ${Math.max(0, (1 - diveP) * 0.9)})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(tx, ty, 16 + diveP * 145, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(56, 189, 248, ${Math.max(0, (1 - diveP * 0.6) * 0.95)})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(tx, ty, 10 + Math.pow(diveP, 1.6) * 80, 0, Math.PI * 2);
      ctx.stroke();

      if (diveP < 0.82 && this.diveState.loc) {
        const pillAlpha = Math.min(1, (0.82 - diveP) * 3.5);
        const pillText = `正在穿越 · ${this.diveState.loc.shortName}`;
        ctx.save();
        ctx.globalAlpha = pillAlpha;
        ctx.font = '700 13px "Noto Sans TC", sans-serif';
        const textW = ctx.measureText(pillText).width;
        const px = tx - textW / 2 - 12;
        const py = ty + 24;
        ctx.fillStyle = 'rgba(15, 8, 36, 0.9)';
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.8)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(px, py, textW + 24, 26, 13);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.fillText(pillText, px + 12, py + 17);
        ctx.restore();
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
        veilGrad.addColorStop(0, `rgba(11, 7, 32, ${veilAlpha * 0.9})`);
        veilGrad.addColorStop(1, `rgba(4, 6, 18, ${veilAlpha})`);
        ctx.fillStyle = veilGrad;
        ctx.fillRect(0, 0, width, height);
      }
    }
  }

  drawReferenceWormhole(ctx, cx, cy, R, tilt, spin, now, isIcon = false) {
    // 1. Upper-left & lower-left cosmic nebula clouds
    const nebMain = ctx.createRadialGradient(cx, cy, R * 0.14, cx, cy, R * 1.32);
    nebMain.addColorStop(0, 'rgba(147, 51, 234, 0.36)');
    nebMain.addColorStop(0.52, 'rgba(236, 72, 153, 0.20)');
    nebMain.addColorStop(0.8, 'rgba(14, 165, 233, 0.10)');
    nebMain.addColorStop(1, 'rgba(5, 8, 22, 0)');
    ctx.fillStyle = nebMain;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 1.32, 0, Math.PI * 2);
    ctx.fill();

    const nebUpperLeft = ctx.createRadialGradient(
      cx - R * 0.56,
      cy - R * 0.28,
      2,
      cx - R * 0.52,
      cy - R * 0.24,
      R * 0.72
    );
    nebUpperLeft.addColorStop(0, 'rgba(244, 114, 182, 0.36)');
    nebUpperLeft.addColorStop(0.45, 'rgba(217, 119, 6, 0.22)');
    nebUpperLeft.addColorStop(0.78, 'rgba(109, 40, 217, 0.14)');
    nebUpperLeft.addColorStop(1, 'rgba(5, 8, 22, 0)');
    ctx.fillStyle = nebUpperLeft;
    ctx.beginPath();
    ctx.arc(cx - R * 0.52, cy - R * 0.24, R * 0.72, 0, Math.PI * 2);
    ctx.fill();

    const nebLowerLeft = ctx.createRadialGradient(
      cx - R * 0.45,
      cy + R * 0.44,
      2,
      cx - R * 0.45,
      cy + R * 0.44,
      R * 0.58
    );
    nebLowerLeft.addColorStop(0, 'rgba(251, 113, 133, 0.28)');
    nebLowerLeft.addColorStop(0.55, 'rgba(147, 51, 234, 0.12)');
    nebLowerLeft.addColorStop(1, 'rgba(5, 8, 22, 0)');
    ctx.fillStyle = nebLowerLeft;
    ctx.beginPath();
    ctx.arc(cx - R * 0.45, cy + R * 0.44, R * 0.58, 0, Math.PI * 2);
    ctx.fill();

    // 2. 3D curved perspective funnel throat shifting progressively right-inward
    const mouthRot = -0.22;
    const throatOffX = R * 0.26;
    const throatOffY = R * 0.04;
    const coreX = cx + throatOffX;
    const coreY = cy + throatOffY;

    const funnelSteps = 18;
    for (let i = 0; i < funnelSteps; i++) {
      const t = i / (funnelSteps - 1);
      const easeT = Math.pow(t, 1.22);
      const ringX = cx + throatOffX * easeT;
      const ringY = cy + throatOffY * easeT;
      const rx = R * (1 - t * 0.74);
      const ry = R * tilt * (1 - t * 0.72);

      // Funnel wall depth fill
      if (i % 2 === 0 || i > funnelSteps - 5) {
        const wallAlpha = 0.09 + t * 0.12;
        ctx.fillStyle =
          t < 0.45
            ? `rgba(42, 16, 68, ${wallAlpha.toFixed(2)})`
            : t < 0.78
              ? `rgba(88, 66, 152, ${wallAlpha.toFixed(2)})`
              : `rgba(147, 217, 252, ${(wallAlpha + 0.06).toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(ringX, ringY, rx, ry, mouthRot, 0, Math.PI * 2);
        ctx.fill();
      }

      // Luminous concentric throat rings (amber/magenta outer -> rose-violet mid -> ice-blue/white inner)
      ctx.lineWidth = isIcon ? 1.1 + t * 0.9 : 1.4 + t * 1.4;
      if (t < 0.38) {
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(217, 119, 6, 0.36)' : 'rgba(244, 114, 182, 0.44)';
      } else if (t < 0.72) {
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(192, 132, 252, 0.48)' : 'rgba(232, 121, 249, 0.42)';
      } else {
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(186, 230, 253, 0.78)' : 'rgba(255, 255, 255, 0.75)';
      }
      ctx.beginPath();
      ctx.ellipse(ringX, ringY, rx, ry, mouthRot, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 3. Warped inner tunnel light streaks curving into the bright core
    const streakCount = isIcon ? 18 : 24;
    const cosRot = Math.cos(mouthRot);
    const sinRot = Math.sin(mouthRot);
    for (let a = 0; a < streakCount; a++) {
      const baseAngle = spin + (a * Math.PI * 2) / streakCount;
      ctx.strokeStyle =
        a % 3 === 0
          ? 'rgba(186, 230, 253, 0.52)'
          : a % 3 === 1
            ? 'rgba(244, 114, 182, 0.44)'
            : 'rgba(253, 224, 71, 0.32)';
      ctx.lineWidth = isIcon ? 1.05 : 1.75;
      ctx.beginPath();
      for (let step = 0; step <= 10; step++) {
        const u = step / 10;
        const easeU = Math.pow(u, 1.22);
        const rx = R * (1 - u * 0.76);
        const ry = R * tilt * (1 - u * 0.74);
        const cxU = cx + throatOffX * easeU;
        const cyU = cy + throatOffY * easeU;
        const ang = baseAngle + u * 0.85;
        const lx = Math.cos(ang) * rx;
        const ly = Math.sin(ang) * ry;
        const px = cxU + lx * cosRot - ly * sinRot;
        const py = cyU + lx * sinRot + ly * cosRot;
        if (step === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // 4. Warm dark-amber & rust cosmic dust clouds framing the outer rim
    const dustPatches = [
      [-0.78, -0.18, 0.34],
      [-0.64, -0.52, 0.28],
      [-0.30, -0.68, 0.26],
      [-0.68, 0.26, 0.30],
      [-0.28, 0.64, 0.27],
      [0.32, 0.58, 0.24]
    ];
    for (let p = 0; p < dustPatches.length; p++) {
      const [dx, dy, dr] = dustPatches[p];
      const px = cx + R * dx;
      const py = cy + R * dy;
      const dRad = R * dr;
      const dustGrad = ctx.createRadialGradient(px, py, 1, px, py, dRad);
      dustGrad.addColorStop(0, p % 2 === 0 ? 'rgba(180, 83, 9, 0.30)' : 'rgba(88, 28, 135, 0.28)');
      dustGrad.addColorStop(1, 'rgba(67, 20, 7, 0)');
      ctx.fillStyle = dustGrad;
      ctx.beginPath();
      ctx.arc(px, py, dRad, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. Incandescent white / ice-blue exit portal core
    const coreGlow = ctx.createRadialGradient(coreX, coreY, 0, coreX, coreY, R * 0.42);
    coreGlow.addColorStop(0, '#ffffff');
    coreGlow.addColorStop(0.36, 'rgba(240, 249, 255, 0.98)');
    coreGlow.addColorStop(0.66, 'rgba(125, 211, 252, 0.78)');
    coreGlow.addColorStop(0.88, 'rgba(232, 121, 249, 0.28)');
    coreGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = coreGlow;
    ctx.beginPath();
    ctx.arc(coreX, coreY, R * 0.42, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(coreX, coreY, R * 0.23, R * tilt * 0.25, mouthRot, 0, Math.PI * 2);
    ctx.fill();

    // 6. Upper-left glowing star cluster & sparkling nebula stars with cross flares
    const boxLeft = cx - R * 1.25;
    const boxTop = cy - R * 1.05;
    const boxW = R * 2.35;
    const boxH = R * 2.1;
    const scaleFactor = isIcon ? 0.85 : 1.15;
    for (const st of this.wormholeStars) {
      const sx = boxLeft + st.u * boxW;
      const sy = boxTop + st.v * boxH;
      const twinkle = this.reducedMotion ? 0.82 : 0.48 + 0.52 * ((Math.sin(now * 0.003 + st.phase) + 1) * 0.5);
      ctx.save();
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = st.color;
      ctx.beginPath();
      ctx.arc(sx, sy, st.r * scaleFactor, 0, Math.PI * 2);
      ctx.fill();

      if (st.flare) {
        const fl = st.r * (isIcon ? 3.2 : 4.2);
        ctx.strokeStyle = st.color;
        ctx.lineWidth = isIcon ? 0.85 : 1.1;
        ctx.beginPath();
        ctx.moveTo(sx - fl, sy);
        ctx.lineTo(sx + fl, sy);
        ctx.moveTo(sx, sy - fl);
        ctx.lineTo(sx, sy + fl);
        ctx.stroke();
      }
      ctx.restore();
    }

    return { x: coreX, y: coreY };
  }

  drawPortalIcon(now) {
    if (!this.iconCtx || !this.iconCanvas) return;
    const ctx = this.iconCtx;
    const w = this.iconCanvas.width;
    const h = this.iconCanvas.height;
    ctx.clearRect(0, 0, w, h);

    if (this.realm === 'earth') {
      const spin = this.reducedMotion ? 0.2 : now * 0.00075;
      this.drawReferenceWormhole(ctx, 236, 192, 162, 0.80, spin, now, true);
      return;
    }

    // In Multiverse mode, draw a crisp miniature 3D Earth return-portal orb
    const cx = w / 2;
    const cy = h / 2;
    const r = 112;

    const halo = ctx.createRadialGradient(cx, cy, r * 0.78, cx, cy, r * 1.32);
    halo.addColorStop(0, 'rgba(45, 212, 191, 0.34)');
    halo.addColorStop(1, 'rgba(5, 13, 23, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.32, 0, Math.PI * 2);
    ctx.fill();

    const sphere = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.08, cx, cy, r);
    sphere.addColorStop(0, '#2dd4bf');
    sphere.addColorStop(0.45, '#0e7490');
    sphere.addColorStop(0.85, '#0a2540');
    sphere.addColorStop(1, '#051120');
    ctx.fillStyle = sphere;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    // Stylized continents
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = 'rgba(167, 243, 208, 0.38)';
    ctx.beginPath();
    ctx.ellipse(cx - 28, cy - 18, 34, 23, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx + 34, cy + 22, 28, 36, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = 'rgba(94, 234, 212, 0.82)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  loop(now = 0) {
    if (!this.diveState && this.canvas.closest('[hidden]')) {
      requestAnimationFrame((t) => this.loop(t));
      return;
    }

    if (this.portalTransition < 1) {
      this.portalTransition = Math.min(1, this.portalTransition + (1 - this.portalTransition) * 0.16 + 0.02);
    }

    if (this.diveState) {
      const dive = this.diveState;
      if (dive.startTime === null) dive.startTime = now;
      const rawT = Math.min(1, Math.max(0, (now - dive.startTime) / dive.duration));
      dive.progress = rawT;

      // Lock target to center smoothly in the first 52% of the dive
      const rotPhase = Math.min(1, rawT / 0.52);
      const rotEase = 1 - Math.pow(1 - rotPhase, 3);
      if (dive.isMultiverseDive) {
        this.vortexYaw = dive.startVortexYaw + dive.vortexYawDelta * rotEase;
      } else {
        this.yaw = dive.startYaw + dive.yawDelta * rotEase;
        this.pitch = dive.startPitch + (dive.targetPitch - dive.startPitch) * rotEase;
      }
      this.cx = dive.startCx + (this.width / 2 - dive.startCx) * rotEase;
      this.cy = dive.startCy + (this.height / 2 - dive.startCy) * rotEase;

      // Accelerating descent / hyperspace warp zoom
      const zoomEase = 0.15 * rawT + 0.85 * Math.pow(rawT, 2.7);
      this.zoom = dive.startZoom + (dive.targetZoom - dive.startZoom) * zoomEase;

      if (!dive.fadeStarted && rawT >= 0.66) {
        dive.fadeStarted = true;
        dive.onFadeStart?.();
      }

      this.draw(now);
      this.drawPortalIcon(now);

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
      if (this.realm === 'multiverse') {
        if (this.targetVortexYaw !== null) {
          let diff = this.targetVortexYaw - this.vortexYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;

          this.vortexYaw += diff * 0.12;
          if (Math.abs(diff) < 0.004) {
            this.vortexYaw = this.targetVortexYaw;
            this.targetVortexYaw = null;
          }
        } else {
          this.vortexYaw += this.velX;
          this.vortexPitch = Math.max(-0.45, Math.min(0.75, this.vortexPitch + this.velY));
          this.velX *= 0.94;
          this.velY *= 0.94;

          if (!this.reducedMotion && Math.abs(this.velX) < 0.0005) {
            this.vortexYaw += 0.0014;
          }
        }
      } else if (this.targetYaw !== null && this.targetPitch !== null) {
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
    this.drawPortalIcon(now);
    requestAnimationFrame((t) => this.loop(t));
  }
}

window.InteractiveGlobe = InteractiveGlobe;
