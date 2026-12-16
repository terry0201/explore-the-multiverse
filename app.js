'use strict';

(() => {
  const REGIONS = window.REGIONS;
  const EARTH_ROUTES = window.EARTH_ROUTES;
  const MULTIVERSE_ROUTES = window.MULTIVERSE_ROUTES;
  const ROUTES = window.ROUTES;
  const STORAGE_KEY = 'etw_web_history_v3';

  // State
  let currentRealm = 'earth';
  let activeRegionId = null;
  let selectedRoute = EARTH_ROUTES[0];
  let lastEarthRoute = EARTH_ROUTES[0];
  let lastMultiverseRoute = MULTIVERSE_ROUTES[0];
  let ytPlayer = null;
  let ytPlayerReady = false;
  let ytCurrentVideoId = null;
  let ytRevealTimer = null;
  let ytPlayingSince = 0;

  let workoutState = {
    active: false,
    transitioning: false,
    paused: false,
    seconds: 0,
    distanceKm: 0,
    speedKmh: 8.0,
    calories: 0,
    hr: 118,
    hrSum: 0,
    hrSamples: 0,
    timerId: null,
    lastRecord: null,
    btConnected: false,
    btDeviceName: ''
  };

  // Elements
  const globeView = document.getElementById('globe-view');
  const workoutView = document.getElementById('workout-view');
  const quickLocationsEl = document.querySelector('.quick-locations');
  const scenicCanvas = document.getElementById('scenic-canvas');
  const ytPlayerWrap = document.getElementById('yt-player-wrap');
  const ytPoster = document.getElementById('yt-poster');
  const ytPosterText = document.getElementById('yt-poster-text');

  const selectedTitle = document.getElementById('selected-title');
  const selectedSourceBadge = document.getElementById('selected-source-badge');
  const selectedDesc = document.getElementById('selected-desc');
  const selectedDistance = document.getElementById('selected-distance');
  const selectedElevation = document.getElementById('selected-elevation');
  const selectedMode = document.getElementById('selected-mode');
  const selectedPr = document.getElementById('selected-pr');

  const globeHintEl = document.getElementById('globe-hint');
  const wormholePortalBtn = document.getElementById('btn-wormhole-portal');
  const wormholeTitleEl = document.getElementById('wormhole-title');
  const wormholeSubtitleEl = document.getElementById('wormhole-subtitle');
  const panelKickerTextEl = document.getElementById('panel-kicker-text');
  const summaryCloseBtn = document.getElementById('btn-summary-close');

  const speedSlider = document.getElementById('speed-slider');
  const simSpeedReadout = document.getElementById('sim-speed-readout');
  const hudTime = document.getElementById('hud-time');
  const hudSpeed = document.getElementById('hud-speed');
  const hudPace = document.getElementById('hud-pace');
  const hudCalories = document.getElementById('hud-calories');
  const hudHr = document.getElementById('hud-hr');
  const progressFill = document.getElementById('route-progress-fill');
  const progressDistText = document.getElementById('progress-distance-text');
  const progressPctText = document.getElementById('progress-percent-text');

  const btDot = document.getElementById('bt-dot');
  const btStatusText = document.getElementById('bt-status-text');
  const btDialogStatus = document.getElementById('bt-dialog-status');
  const historyCountEl = document.getElementById('history-count');

  const btDialog = document.getElementById('bt-dialog');
  const summaryDialog = document.getElementById('summary-dialog');
  const historyDialog = document.getElementById('history-dialog');

  // Helpers
  function loadHistory() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    } catch {
      return [];
    }
  }

  function getCompletedIds() {
    return new Set(ROUTES.filter((r) => Boolean(r.youtubeId)).map((r) => r.id));
  }

  function saveHistory(list) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    updateHistoryCount();
    globe.setCompletedIds(getCompletedIds());
  }

  function updateHistoryCount() {
    if (historyCountEl) {
      historyCountEl.textContent = String(loadHistory().length);
    }
  }

  function formatTime(totalSec) {
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    if (hrs > 0) {
      return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function formatPace(speedKmh) {
    if (speedKmh <= 0.5) return '--\'--"';
    const minPerKm = 60 / speedKmh;
    const mins = Math.floor(minPerKm);
    const secs = Math.round((minPerKm - mins) * 60);
    return `${mins}'${String(secs).padStart(2, '0')}"`;
  }

  function getBestRecordForRoute(routeId) {
    const records = loadHistory().filter((r) => r.routeId === routeId && r.distanceKm >= 0.1);
    if (!records.length) return null;
    return records.reduce((best, cur) => (cur.distanceKm > best.distanceKm ? cur : best), records[0]);
  }

  // YouTube IFrame API setup & playback rate mapping
  const YT_ALLOWED_RATES = [0.5, 1, 1.5, 2];

  function loadYouTubeAPI() {
    if (document.querySelector('script[src*="youtube.com/iframe_api"]')) return;
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(tag);
  }

  function updateYtPoster(videoId) {
    if (!ytPoster) return;
    ytPoster.style.backgroundImage = videoId
      ? `url("https://i.ytimg.com/vi/${videoId}/mqdefault.jpg")`
      : '';
  }

  let ytPauseMaskTimer = null;
  let ytMaskPlayingSince = 0;
  const YT_MASK_HOLD_MS = 4500;
  function schedulePauseMaskRelease(delayMs) {
    if (!ytPlayerWrap.classList.contains('is-paused') || ytPauseMaskTimer) return;
    ytPauseMaskTimer = setTimeout(() => {
      ytPauseMaskTimer = null;
      if (workoutState.paused || workoutState.speedKmh < 0.5) return;
      const st = ytPlayer && typeof ytPlayer.getPlayerState === 'function' ? ytPlayer.getPlayerState() : -1;
      if (st === window.YT?.PlayerState?.PLAYING) {
        if (!ytMaskPlayingSince) ytMaskPlayingSince = performance.now();
        const held = performance.now() - ytMaskPlayingSince;
        if (held >= YT_MASK_HOLD_MS) {
          ytMaskPlayingSince = 0;
          ytPlayerWrap.classList.remove('is-paused');
          return;
        }
      } else {
        ytMaskPlayingSince = 0;
      }
      schedulePauseMaskRelease(300);
    }, delayMs);
  }

  function hideYouTubeStage(statusText = '正在載入實景畫面…') {
    clearTimeout(ytRevealTimer);
    ytRevealTimer = null;
    ytPlayingSince = 0;
    clearTimeout(ytPauseMaskTimer);
    ytPauseMaskTimer = null;
    ytPlayerWrap?.classList.remove('is-playing', 'is-paused');
    if (ytPosterText) {
      ytPosterText.textContent = statusText;
    }
  }

  function scheduleRevealYouTubeStage(delayMs = 300) {
    clearTimeout(ytRevealTimer);
    ytRevealTimer = setTimeout(() => {
      ytRevealTimer = null;
      if (!workoutState.active || !selectedRoute.youtubeId) return;
      if (workoutState.paused || workoutState.speedKmh < 0.5) return;
      if (workoutState.transitioning) {
        scheduleRevealYouTubeStage(250);
        return;
      }
      const state =
        ytPlayerReady && ytPlayer && typeof ytPlayer.getPlayerState === 'function'
          ? ytPlayer.getPlayerState()
          : -1;
      if (state === window.YT?.PlayerState?.PLAYING) {
        if (!ytPlayingSince) {
          ytPlayingSince = performance.now();
        }
        const playElapsed = performance.now() - ytPlayingSince;
        const curTime =
          typeof ytPlayer.getCurrentTime === 'function' ? ytPlayer.getCurrentTime() : 0;
        const minPlayTime = (selectedRoute.youtubeStart || 0) + 0.4;
        if (playElapsed >= 1100 && curTime >= minPlayTime) {
          ytPlayerWrap?.classList.add('is-playing');
        } else {
          scheduleRevealYouTubeStage(220);
        }
      } else if (state === window.YT?.PlayerState?.BUFFERING) {
        scheduleRevealYouTubeStage(250);
      }
    }, delayMs);
  }

  function getYouTubeRate(speedKmh, availableRates) {
    let target;
    if (speedKmh < 6.5) target = 0.5;
    else if (speedKmh < 12.5) target = 1;
    else if (speedKmh < 19.5) target = 1.5;
    else target = 2;

    if (Array.isArray(availableRates) && availableRates.length) {
      const supported = YT_ALLOWED_RATES.filter((r) => availableRates.includes(r));
      if (supported.length) {
        return supported.reduce((prev, curr) =>
          Math.abs(curr - target) < Math.abs(prev - target) ? curr : prev
        );
      }
    }
    return target;
  }

  function syncYouTubeSpeedAndPlay() {
    const rates = ytPlayerReady && ytPlayer && typeof ytPlayer.getAvailablePlaybackRates === 'function'
      ? ytPlayer.getAvailablePlaybackRates()
      : YT_ALLOWED_RATES;
    const rate = getYouTubeRate(workoutState.speedKmh, rates);

    const modeLabel = document.getElementById('workout-mode-label');
    if (modeLabel && selectedRoute.youtubeId) {
      const btPrefix = workoutState.btConnected ? `藍牙 ${workoutState.btDeviceName} · ` : '';
      modeLabel.textContent = `${btPrefix}YouTube 實景 (${rate}x)`;
    }

    if (!ytPlayerReady || !ytPlayer) return;
    ytPlayer.mute();
    ytPlayer.setPlaybackRate(rate);

    if (workoutState.paused || workoutState.speedKmh < 0.5) {
      clearTimeout(ytRevealTimer);
      ytRevealTimer = null;
      clearTimeout(ytPauseMaskTimer);
      ytPauseMaskTimer = null;
      ytMaskPlayingSince = 0;
      ytPlayerWrap.classList.add('is-paused');
      ytPlayer.pauseVideo();
    } else {
      schedulePauseMaskRelease(300);
      const state = typeof ytPlayer.getPlayerState === 'function' ? ytPlayer.getPlayerState() : -1;
      if (state === window.YT.PlayerState.PLAYING) {
        if (!ytPlayerWrap.classList.contains('is-playing') && !ytRevealTimer) {
          scheduleRevealYouTubeStage(300);
        }
      } else if (state !== window.YT.PlayerState.BUFFERING) {
        ytPlayer.playVideo();
      }
    }
  }

  function fallbackToSimulatedScenery() {
    if (!workoutState.active) return;
    hideYouTubeStage('正在載入實景畫面…');
    ytPlayerWrap.hidden = true;
    scenicCanvas.hidden = false;
    const modeLabel = document.getElementById('workout-mode-label');
    if (modeLabel) {
      modeLabel.textContent = '模擬景色模式（影片無法載入）';
    }
    scenic.setTheme(selectedRoute.theme);
    scenic.setPaused(workoutState.paused);
    scenic.setSpeed(workoutState.speedKmh);
    scenic.start();
  }

  function initYouTubePlayer() {
    if (ytPlayer || !window.YT || !window.YT.Player) return;
    const initialRoute = selectedRoute.youtubeId ? selectedRoute : ROUTES.find((r) => r.youtubeId);
    if (!initialRoute) return;

    ytCurrentVideoId = initialRoute.youtubeId;
    updateYtPoster(initialRoute.youtubeId);
    ytPlayer = new window.YT.Player('yt-player', {
      videoId: initialRoute.youtubeId,
      playerVars: {
        autoplay: 0,
        mute: 1,
        controls: 0,
        modestbranding: 1,
        rel: 0,
        playsinline: 1,
        iv_load_policy: 3,
        disablekb: 1,
        fs: 0,
        start: initialRoute.youtubeStart || 0
      },
      events: {
        onReady: () => {
          ytPlayerReady = true;
          ytPlayer.mute();
          if (workoutState.active && selectedRoute.youtubeId) {
            if (ytCurrentVideoId !== selectedRoute.youtubeId) {
              ytCurrentVideoId = selectedRoute.youtubeId;
              ytPlayer.loadVideoById({
                videoId: selectedRoute.youtubeId,
                startSeconds: selectedRoute.youtubeStart || 0
              });
            }
            syncYouTubeSpeedAndPlay();
          } else if (!workoutState.active && selectedRoute.youtubeId && ytCurrentVideoId !== selectedRoute.youtubeId) {
            ytCurrentVideoId = selectedRoute.youtubeId;
            ytPlayer.cueVideoById({
              videoId: selectedRoute.youtubeId,
              startSeconds: selectedRoute.youtubeStart || 0
            });
          }
        },
        onStateChange: (ev) => {
          if (!workoutState.active || !selectedRoute.youtubeId) return;
          if (ev.data === window.YT.PlayerState.PLAYING) {
            if (!ytPlayingSince) {
              ytPlayingSince = performance.now();
            }
            syncYouTubeSpeedAndPlay();
            if (!ytPlayerWrap.classList.contains('is-playing')) {
              scheduleRevealYouTubeStage(300);
            }
          } else if (ev.data === window.YT.PlayerState.ENDED) {
            hideYouTubeStage('正在循環載入實景路線…');
            ytPlayer.seekTo(selectedRoute.youtubeStart || 0, true);
            ytPlayer.playVideo();
          }
        },
        onError: () => {
          if (workoutState.active && selectedRoute.youtubeId) {
            fallbackToSimulatedScenery();
          }
        }
      }
    });
  }

  function preCueYouTubeRoute(route) {
    if (!route || !route.youtubeId) return;
    updateYtPoster(route.youtubeId);
    if (!workoutState.active && ytPlayerReady && ytPlayer && ytCurrentVideoId !== route.youtubeId) {
      hideYouTubeStage('正在載入實景畫面…');
      ytCurrentVideoId = route.youtubeId;
      ytPlayer.cueVideoById({ videoId: route.youtubeId, startSeconds: route.youtubeStart || 0 });
    }
  }

  window.onYouTubeIframeAPIReady = () => {
    initYouTubePlayer();
  };

  // Preload YT API and pre-warm player in background
  loadYouTubeAPI();
  if (window.YT && window.YT.Player) {
    initYouTubePlayer();
  }

  function setRealm(targetRealm) {
    if (workoutState.active || workoutState.transitioning || currentRealm === targetRealm) return;

    if (targetRealm === 'multiverse') {
      if (!selectedRoute.isMultiverse) {
        lastEarthRoute = selectedRoute;
      }
      currentRealm = 'multiverse';
      globeView.classList.add('is-multiverse');
      globe.setRealm('multiverse');

      if (wormholePortalBtn) {
        wormholePortalBtn.dataset.realm = 'multiverse';
        wormholePortalBtn.setAttribute('aria-label', '返回 3D 地球儀，瀏覽全球實景賽道');
      }
      if (wormholeTitleEl) wormholeTitleEl.textContent = '返回地球';
      if (wormholeSubtitleEl) wormholeSubtitleEl.textContent = '3D 全球賽道';
      if (globeHintEl) {
        globeHintEl.textContent = '多元宇宙蟲洞 · 拖曳旋轉漩渦 · 點擊節點選擇虛擬／幻想賽道';
      }
      if (panelKickerTextEl) panelKickerTextEl.textContent = '🌀 已選取多元宇宙賽道';

      selectRoute(lastMultiverseRoute, true);
      renderBottomBar();
      return;
    }

    if (selectedRoute.isMultiverse) {
      lastMultiverseRoute = selectedRoute;
    }
    currentRealm = 'earth';
    globeView.classList.remove('is-multiverse');
    globe.setRealm('earth');

    if (wormholePortalBtn) {
      wormholePortalBtn.dataset.realm = 'earth';
      wormholePortalBtn.setAttribute('aria-label', '進入多元宇宙蟲洞，探索虛擬與幻想賽道');
    }
    if (wormholeTitleEl) wormholeTitleEl.textContent = '多元宇宙';
    if (wormholeSubtitleEl) wormholeSubtitleEl.textContent = '點擊進入蟲洞';
    if (globeHintEl) {
      globeHintEl.textContent = '拖曳旋轉 · 滾輪／雙指縮放（拉近顯示地名） · 🚩 已完成 / ● 未完成';
    }
    if (panelKickerTextEl) panelKickerTextEl.textContent = '已選取全球賽道';

    selectRoute(lastEarthRoute, false);
    renderBottomBar();
  }

  // Two-level Bottom Bar: Regions (+ Multiverse portal) -> Actual Locations
  function renderBottomBar() {
    quickLocationsEl.innerHTML = '';
    const completedIds = getCompletedIds();

    if (currentRealm === 'multiverse') {
      const earthBtn = document.createElement('button');
      earthBtn.type = 'button';
      earthBtn.className = 'loc-chip loc-chip-back';
      earthBtn.textContent = '🌍 ← 返回地球';
      earthBtn.addEventListener('click', () => setRealm('earth'));
      quickLocationsEl.appendChild(earthBtn);

      MULTIVERSE_ROUTES.forEach((loc) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `loc-chip${loc.id === selectedRoute.id ? ' is-active' : ''}`;
        btn.textContent = `${completedIds.has(loc.id) ? '🚩 ' : ''}${loc.shortName}`;
        btn.addEventListener('click', () => {
          selectRoute(loc, true);
        });
        quickLocationsEl.appendChild(btn);
      });
      return;
    }

    if (activeRegionId === null) {
      REGIONS.forEach((region) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'loc-chip';
        btn.textContent = region.name;
        btn.addEventListener('click', () => {
          activeRegionId = region.id;
          globe.focusCoordinates(region.lat, region.lon, region.zoom);
          const firstInRegion = EARTH_ROUTES.find((r) => r.region === region.id);
          if (firstInRegion) {
            selectRoute(firstInRegion, false);
          }
          renderBottomBar();
        });
        quickLocationsEl.appendChild(btn);
      });

      const mvBtn = document.createElement('button');
      mvBtn.type = 'button';
      mvBtn.className = 'loc-chip loc-chip-multiverse';
      mvBtn.textContent = '🌀 多元宇宙';
      mvBtn.addEventListener('click', () => setRealm('multiverse'));
      quickLocationsEl.appendChild(mvBtn);
      return;
    }

    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'loc-chip loc-chip-back';
    backBtn.textContent = '← 返回區域';
    backBtn.addEventListener('click', () => {
      activeRegionId = null;
      globe.setZoom(1.0);
      renderBottomBar();
    });
    quickLocationsEl.appendChild(backBtn);

    EARTH_ROUTES.filter((r) => r.region === activeRegionId).forEach((loc) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `loc-chip${loc.id === selectedRoute.id ? ' is-active' : ''}`;
      btn.textContent = `${completedIds.has(loc.id) ? '🚩 ' : ''}${loc.shortName}`;
      btn.addEventListener('click', () => {
        selectRoute(loc, true);
      });
      quickLocationsEl.appendChild(btn);
    });
  }

  function selectRoute(loc, shouldFocusGlobe = true) {
    selectedRoute = loc;
    if (loc.isMultiverse) {
      lastMultiverseRoute = loc;
    } else {
      lastEarthRoute = loc;
    }

    globe.selectedId = loc.id;
    if (shouldFocusGlobe) {
      if (loc.isMultiverse) {
        globe.focusLocation(loc, Math.max(globe.zoom, 1.12));
      } else {
        globe.focusLocation(loc, Math.max(globe.zoom, 2.05));
      }
    }

    selectedTitle.textContent = loc.name;
    if (selectedSourceBadge) {
      if (loc.youtubeId) {
        selectedSourceBadge.textContent = loc.isMultiverse ? '🎬 YouTube 虛擬實景' : '🎬 YouTube 實景';
        selectedSourceBadge.classList.remove('is-sim');
        preCueYouTubeRoute(loc);
      } else {
        selectedSourceBadge.textContent = loc.isMultiverse ? '✨ 幻想模擬景色' : '🎨 模擬景色';
        selectedSourceBadge.classList.add('is-sim');
      }
    }
    selectedDesc.textContent = loc.desc;
    selectedDistance.textContent = `${loc.distanceKm.toFixed(1)} km`;
    selectedElevation.textContent = `${loc.elevationM} m`;
    selectedMode.textContent = loc.mode;

    const pr = getBestRecordForRoute(loc.id);
    selectedPr.textContent = pr ? `${pr.distanceKm.toFixed(2)} km (${formatTime(pr.seconds)})` : '尚無紀錄';

    if (currentRealm === 'multiverse' || activeRegionId !== null) {
      renderBottomBar();
    }
  }

  // Initialize 3D Globe & Scenic Renderer
  const globe = new window.InteractiveGlobe(
    document.getElementById('globe-canvas'),
    EARTH_ROUTES,
    (loc) => {
      if (loc.isRegion) {
        activeRegionId = loc.region.id;
        globe.focusCoordinates(loc.region.lat, loc.region.lon, loc.region.zoom);
        const firstInRegion = EARTH_ROUTES.find((r) => r.region === loc.region.id);
        if (firstInRegion) {
          selectRoute(firstInRegion, false);
        }
        renderBottomBar();
        return;
      }
      if (loc.isMultiverse) {
        selectRoute(loc, true);
      } else {
        activeRegionId = loc.region;
        selectRoute(loc, true);
      }
    },
    getCompletedIds(),
    REGIONS,
    MULTIVERSE_ROUTES
  );

  const scenic = new window.ScenicRouteRenderer(scenicCanvas);

  // Hide the portal button while zoomed in (Earth <-> Wormhole)
  (function watchPortalVisibility() {
    if (wormholePortalBtn) {
      wormholePortalBtn.classList.toggle('is-zoomed-away', globe.zoom > 1.3);
    }
    requestAnimationFrame(watchPortalVisibility);
  })();

  renderBottomBar();
  selectRoute(EARTH_ROUTES[0], false);
  updateHistoryCount();

  // Workout Lifecycle
  function updateWorkoutHUD() {
    hudTime.textContent = formatTime(workoutState.seconds);
    hudSpeed.innerHTML = `${workoutState.speedKmh.toFixed(1)} <small>km/h</small>`;
    hudPace.innerHTML = `${formatPace(workoutState.speedKmh)} <small>/km</small>`;
    hudCalories.innerHTML = `${Math.round(workoutState.calories)} <small>kcal</small>`;
    hudHr.innerHTML = `${Math.round(workoutState.hr)} <small>BPM</small>`;

    const pct = Math.min(100, (workoutState.distanceKm / selectedRoute.distanceKm) * 100);
    progressFill.style.width = `${pct.toFixed(1)}%`;
    progressDistText.textContent = `${workoutState.distanceKm.toFixed(2)} / ${selectedRoute.distanceKm.toFixed(2)} km`;
    progressPctText.textContent = `${Math.round(pct)}%`;
  }

  function setSpeed(kmh) {
    workoutState.speedKmh = Number(kmh);
    speedSlider.value = String(workoutState.speedKmh);
    simSpeedReadout.textContent = `${workoutState.speedKmh.toFixed(1)} km/h`;

    if (selectedRoute.youtubeId) {
      syncYouTubeSpeedAndPlay();
    } else {
      scenic.setSpeed(workoutState.speedKmh);
    }
    updateWorkoutHUD();
  }

  function startWorkout() {
    if (workoutState.active || workoutState.transitioning) return;

    workoutState.active = true;
    workoutState.paused = false;
    workoutState.seconds = 0;
    workoutState.distanceKm = 0;
    workoutState.calories = 0;
    workoutState.hr = 115;
    workoutState.hrSum = 0;
    workoutState.hrSamples = 0;

    document.getElementById('workout-route-name').textContent = selectedRoute.name;
    document.getElementById('btn-pause-workout').textContent = '暫停';

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const savedZoom = Math.min(Math.max(globe.zoom, 1.0), 2.1);
    const canvasRect = globe.canvas.getBoundingClientRect();
    const viewRect = globeView.getBoundingClientRect();
    const startCx = canvasRect.left - viewRect.left + canvasRect.width / 2;
    const startCy = canvasRect.top - viewRect.top + canvasRect.height / 2;
    const baseRadius = globe.radius;

    if (selectedRoute.youtubeId) {
      scenic.stop();
      scenicCanvas.hidden = true;
      ytPlayerWrap.hidden = false;
      updateYtPoster(selectedRoute.youtubeId);
      hideYouTubeStage('正在載入實景畫面…');
      ytMaskPlayingSince = 0;
      ytPlayerWrap.classList.add('is-paused');
      if (ytPlayerReady && ytPlayer) {
        if (ytCurrentVideoId !== selectedRoute.youtubeId) {
          ytCurrentVideoId = selectedRoute.youtubeId;
          ytPlayer.loadVideoById({
            videoId: selectedRoute.youtubeId,
            startSeconds: selectedRoute.youtubeStart || 0
          });
        } else {
          ytPlayer.seekTo(selectedRoute.youtubeStart || 0, true);
          ytPlayer.playVideo();
        }
      } else {
        initYouTubePlayer();
      }
      setSpeed(8.0);
    } else {
      if (ytPlayerReady && ytPlayer) {
        ytPlayer.pauseVideo();
      }
      ytPlayerWrap.hidden = true;
      scenicCanvas.hidden = false;
      document.getElementById('workout-mode-label').textContent = workoutState.btConnected
        ? `藍牙：${workoutState.btDeviceName}`
        : '模擬景色模式';
      scenic.setTheme(selectedRoute.theme);
      scenic.setPaused(false);
      setSpeed(8.0);
      scenic.start();
    }

    if (reduceMotion) {
      workoutView.classList.remove('is-inactive');
      workoutView.removeAttribute('inert');
      if (!selectedRoute.youtubeId) {
        scenic.resize();
      }
      workoutState.transitioning = false;
      globeView.hidden = true;
    } else {
      workoutState.transitioning = true;
      globeView.classList.add('is-diving');
      let diveCompleted = false;
      const finishDiveTransition = () => {
        if (diveCompleted || !workoutState.active) return;
        diveCompleted = true;
        clearTimeout(diveFallbackTimer);
        workoutView.classList.remove('is-inactive');
        workoutView.removeAttribute('inert');
        if (!selectedRoute.youtubeId) {
          scenic.resize();
        }
        globeView.hidden = true;
        globeView.classList.remove('is-diving', 'is-fading-out');
        globe.resetAfterDive(savedZoom);
        workoutState.transitioning = false;
        if (selectedRoute.youtubeId && !ytPlayerWrap.classList.contains('is-playing')) {
          scheduleRevealYouTubeStage(300);
        }
      };
      const diveFallbackTimer = setTimeout(finishDiveTransition, 1600);
      globe.startDive(selectedRoute, {
        startCx,
        startCy,
        baseRadius,
        duration: 1300,
        onComplete: finishDiveTransition
      });
    }

    clearInterval(workoutState.timerId);
    workoutState.timerId = setInterval(() => {
      if (!workoutState.active || workoutState.paused || workoutState.transitioning) return;
      workoutState.seconds += 1;
      const kmPerSec = workoutState.speedKmh / 3600;
      workoutState.distanceKm += kmPerSec;
      workoutState.calories += workoutState.speedKmh * 0.018 + 0.03;

      const targetHr = Math.min(185, 92 + workoutState.speedKmh * 3.8);
      workoutState.hr += (targetHr - workoutState.hr) * 0.12;
      workoutState.hrSum += workoutState.hr;
      workoutState.hrSamples += 1;

      if (
        selectedRoute.youtubeId &&
        ytPlayerReady &&
        ytPlayer &&
        typeof ytPlayer.getDuration === 'function' &&
        typeof ytPlayer.getCurrentTime === 'function'
      ) {
        const dur = ytPlayer.getDuration();
        const cur = ytPlayer.getCurrentTime();
        if (dur > 90 && cur >= dur - 25) {
          ytPlayer.seekTo(selectedRoute.youtubeStart || 0, true);
        }
      }

      updateWorkoutHUD();
    }, 1000);
  }

  function finishWorkout() {
    clearInterval(workoutState.timerId);
    scenic.stop();
    hideYouTubeStage('正在載入實景畫面…');
    if (ytPlayerReady && ytPlayer && typeof ytPlayer.pauseVideo === 'function') {
      if (selectedRoute.youtubeId && typeof ytPlayer.seekTo === 'function') {
        ytPlayer.seekTo(selectedRoute.youtubeStart || 0, true);
      }
      ytPlayer.pauseVideo();
    }
    workoutView.classList.add('is-inactive');
    workoutView.setAttribute('inert', '');
    workoutState.active = false;
    workoutState.transitioning = false;

    const avgHr = workoutState.hrSamples > 0 ? Math.round(workoutState.hrSum / workoutState.hrSamples) : 120;
    const record = {
      id: Date.now(),
      timestamp: Date.now(),
      routeId: selectedRoute.id,
      routeName: selectedRoute.name,
      seconds: workoutState.seconds,
      distanceKm: Number(workoutState.distanceKm.toFixed(2)),
      calories: Math.round(workoutState.calories),
      avgHr
    };

    workoutState.lastRecord = record;
    const history = loadHistory();
    history.unshift(record);
    saveHistory(history);

    globeView.classList.remove('is-diving', 'is-fading-out');
    globeView.hidden = false;
    if (globe.diveState) {
      globe.resetAfterDive(selectedRoute.isMultiverse ? 1.0 : 1.85);
    }
    selectRoute(selectedRoute, false);
    globe.resize();

    document.getElementById('summary-subtitle').textContent = `已完成「${record.routeName}」${selectedRoute.isMultiverse ? '多元宇宙' : '實景'}運動`;
    if (summaryCloseBtn) {
      summaryCloseBtn.textContent = selectedRoute.isMultiverse ? '回到多元宇宙' : '回到 3D 地球';
    }
    document.getElementById('summary-stats').innerHTML = `
      <div><dt>運動時間</dt><dd>${formatTime(record.seconds)}</dd></div>
      <div><dt>累積距離</dt><dd>${record.distanceKm.toFixed(2)} km</dd></div>
      <div><dt>消耗熱量</dt><dd>${record.calories} kcal</dd></div>
      <div><dt>平均心率</dt><dd>${record.avgHr} BPM</dd></div>
    `;
    summaryDialog?.showModal();
  }

  // Event Listeners
  wormholePortalBtn?.addEventListener('click', () => {
    setRealm(currentRealm === 'earth' ? 'multiverse' : 'earth');
  });

  document.getElementById('btn-start-workout')?.addEventListener('click', startWorkout);

  document.getElementById('btn-pause-workout')?.addEventListener('click', (e) => {
    workoutState.paused = !workoutState.paused;
    if (selectedRoute.youtubeId) {
      syncYouTubeSpeedAndPlay();
    } else {
      scenic.setPaused(workoutState.paused);
    }
    e.currentTarget.textContent = workoutState.paused ? '繼續運動' : '暫停';
  });

  document.getElementById('btn-finish-workout')?.addEventListener('click', finishWorkout);

  speedSlider?.addEventListener('input', (e) => {
    setSpeed(e.target.value);
  });

  document.querySelectorAll('.preset-btn').forEach((btn) => {
    btn.addEventListener('click', () => setSpeed(btn.dataset.speed));
  });

  // Web Bluetooth Integration (FTMS / Heart Rate)
  document.getElementById('btn-bluetooth')?.addEventListener('click', () => {
    btDialog?.showModal();
  });

  document.getElementById('btn-scan-bt')?.addEventListener('click', async () => {
    if (!navigator.bluetooth) {
      btDialogStatus.textContent = '此瀏覽器不支援 Web Bluetooth（建議使用桌面版 Chrome 或 Edge），你仍可使用內建速度模擬器！';
      return;
    }

    try {
      btDialogStatus.textContent = '正在搜尋支援 FTMS (0x1826) 或心率感測器 (0x180D) 的藍牙器材…';
      const device = await navigator.bluetooth.requestDevice({
        filters: [{ services: [0x1826] }, { services: [0x180d] }],
        optionalServices: [0x1826, 0x180d]
      });

      const server = await device.gatt.connect();
      workoutState.btConnected = true;
      workoutState.btDeviceName = device.name || '藍牙健身器材';
      btDot.classList.add('is-connected');
      btStatusText.textContent = workoutState.btDeviceName;
      btDialogStatus.textContent = `已連線至：${workoutState.btDeviceName}`;

      try {
        const hrService = await server.getPrimaryService(0x180d);
        const hrChar = await hrService.getCharacteristic(0x2a37);
        await hrChar.startNotifications();
        hrChar.addEventListener('characteristicvaluechanged', (ev) => {
          const val = ev.target.value;
          const flags = val.getUint8(0);
          const hr = flags & 0x01 ? val.getUint16(1, true) : val.getUint8(1);
          workoutState.hr = hr;
        });
      } catch {
        // Optional service
      }
    } catch (err) {
      btDialogStatus.textContent = `未完成連線（${err.message || '已取消'}）。你可隨時使用速度模擬器。`;
    }
  });

  // Export TCX
  document.getElementById('btn-export-tcx')?.addEventListener('click', () => {
    if (!workoutState.lastRecord) return;
    const xml = window.generateTCX(workoutState.lastRecord);
    const blob = new Blob([xml], { type: 'application/vnd.garmin.tcx+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `explore-the-world-${workoutState.lastRecord.routeId}.tcx`;
    a.click();
    URL.revokeObjectURL(url);
  });

  // History Modal
  function renderHistoryList() {
    const listEl = document.getElementById('history-list');
    const history = loadHistory();
    if (!history.length) {
      listEl.innerHTML = '<p class="dialog-desc">目前尚無運動紀錄，快從 3D 地球選一條賽道開始運動吧！</p>';
      return;
    }
    listEl.innerHTML = history
      .map(
        (item) => `
        <div class="history-item">
          <div>
            <strong>${item.routeName}</strong>
            <small>${new Date(item.timestamp).toLocaleString('zh-Hant')} · ${formatTime(item.seconds)}</small>
          </div>
          <div>
            <strong>${item.distanceKm.toFixed(2)} km</strong>
            <small>${item.calories} kcal</small>
          </div>
        </div>`
      )
      .join('');
  }

  document.getElementById('btn-history')?.addEventListener('click', () => {
    renderHistoryList();
    historyDialog?.showModal();
  });

  document.getElementById('btn-clear-history')?.addEventListener('click', () => {
    saveHistory([]);
    renderHistoryList();
    selectRoute(selectedRoute, false);
    renderBottomBar();
  });

  // Dialog returnValue reset & closedby="any" fallback
  [btDialog, summaryDialog, historyDialog].forEach((dlg) => {
    dlg?.addEventListener('close', () => {
      dlg.returnValue = '';
    });
  });

  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const outside = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', (e) => {
        pressedOutside = outside(e, dialog);
      });
      dialog.addEventListener('pointerup', (e) => {
        if (pressedOutside && outside(e, dialog)) dialog.close();
      });
    }
  }
})();
