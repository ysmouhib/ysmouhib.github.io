// Ramsey Forcing 3D Controller, Spatial Document Choreography & Fano Footer Miniature
(function () {
  const prefersReducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reducedMotion = prefersReducedQuery.matches;
  let userPaused = false;
  let worker = null;
  let mainEngine = null;

  const canvas = document.getElementById('ramsey-canvas');
  const pauseBtn = document.getElementById('forcing-pause');
  const footerCanvas = document.getElementById('footer-canvas');

  // Post message to worker OR call direct main-thread fallback engine
  function dispatch(msg) {
    if (worker) {
      worker.postMessage(msg);
    } else if (mainEngine) {
      if (msg.type === 'resize') mainEngine.resize(msg.width, msg.height, msg.dpr, msg.isMobile);
      else if (msg.type === 'scroll') mainEngine.scroll(msg.world, msg.lateralBias);
      else if (msg.type === 'pointer') mainEngine.pointer(msg.x, msg.y);
      else if (msg.type === 'seed') mainEngine.seed(msg.hint);
      else if (msg.type === 'pause') mainEngine.setPaused(msg.paused);
      else if (msg.type === 'visible') mainEngine.setVisible(msg.visible);
      else if (msg.type === 'reducedMotion') mainEngine.setReducedMotion(msg.reducedMotion);
    }
  }

  function markWebGLUnavailable() {
    document.documentElement.classList.add('webgl-unavailable');
    if (pauseBtn) pauseBtn.hidden = true;
  }

  // =====================================================================
  // 1. Zero-Reflow Section-to-Ramsey-World & Lateral Observatory Observer
  //    (Uses IntersectionObserver only -> zero offsetTop / layout reads!)
  // =====================================================================
  const worldSpecs = [
    { el: document.querySelector('.hero'), world: 0.0, bias: 1, prio: 1 },
    { el: document.getElementById('research'), world: 0.0, bias: 1, prio: 2 },
    { el: document.querySelector('#research .timeline'), world: 1.0, bias: 1, prio: 5 },
    { el: document.getElementById('background'), world: 2.0, bias: -1, prio: 3 },
    { el: document.getElementById('projects'), world: 2.0, bias: 1, prio: 3 },
    { el: document.getElementById('skills'), world: 2.0, bias: -1, prio: 3 },
    { el: document.getElementById('contact'), world: 0.0, bias: 1, prio: 4 },
  ].filter((s) => s.el);

  const activeWorlds = new Map();
  let currentWorldState = { world: 0.0, lateralBias: 1 };

  function syncObservedWorld() {
    let chosen = null;
    activeWorlds.forEach((spec) => {
      if (!chosen || spec.prio >= chosen.prio) chosen = spec;
    });
    if (chosen) {
      currentWorldState = { world: chosen.world, lateralBias: chosen.bias };
      dispatch({ type: 'scroll', world: chosen.world, lateralBias: chosen.bias });
    }
  }

  function initWorldObserver() {
    if (!('IntersectionObserver' in window)) return;
    const specByEl = new Map(worldSpecs.map((s) => [s.el, s]));
    const worldIO = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          const spec = specByEl.get(en.target);
          if (!spec) return;
          if (en.isIntersecting) activeWorlds.set(en.target, spec);
          else activeWorlds.delete(en.target);
        });
        syncObservedWorld();
      },
      { rootMargin: '-32% 0px -48% 0px', threshold: 0 }
    );
    worldSpecs.forEach((s) => worldIO.observe(s.el));
  }

  // =====================================================================
  // 2. Fallback 3D Spatial Scroll Planes (ONLY if native view-timeline unsupported)
  // =====================================================================
  const supportsViewTimeline =
    typeof CSS !== 'undefined' &&
    CSS.supports('(animation-timeline: view()) and (animation-range: entry)');

  if (!supportsViewTimeline && !reducedMotion && window.innerWidth >= 900) {
    const sections = Array.from(document.querySelectorAll('main > .section'));
    const activeSet = new Set();
    let fallbackRaf = 0;

    const updateFallbackPlanes = () => {
      fallbackRaf = 0;
      const vh = window.innerHeight || 800;
      activeSet.forEach((sec) => {
        const head = sec.querySelector('.section-head');
        if (!head) return;
        const rect = sec.getBoundingClientRect();
        const centerDist = (rect.top + rect.height * 0.5 - vh * 0.5) / (vh * 0.9);
        const clamped = Math.max(-1, Math.min(1, centerDist));
        const edge = Math.max(0, Math.abs(clamped) - 0.35) / 0.65;
        const sign = clamped >= 0 ? 1 : -1;
        const rotX = sign * edge * 8.5;
        const tz = -edge * 52;
        const ty = sign * edge * 24;
        head.style.transform = `perspective(1000px) translate3d(0, ${ty.toFixed(1)}px, ${tz.toFixed(1)}px) rotateX(${rotX.toFixed(2)}deg)`;
      });
    };

    const scheduleFallback = () => {
      if (!fallbackRaf && activeSet.size > 0) {
        fallbackRaf = requestAnimationFrame(updateFallbackPlanes);
      }
    };

    if ('IntersectionObserver' in window) {
      const planeIO = new IntersectionObserver(
        (entries) => {
          entries.forEach((en) => {
            if (en.isIntersecting) {
              activeSet.add(en.target);
            } else {
              activeSet.delete(en.target);
              const head = en.target.querySelector('.section-head');
              if (head) head.style.transform = '';
            }
          });
          scheduleFallback();
        },
        { rootMargin: '100px 0px' }
      );
      sections.forEach((s) => planeIO.observe(s));
      window.addEventListener('scroll', scheduleFallback, { passive: true });
    }
  }

  // =====================================================================
  // 3. Single-Element Interactive 3D Tactile Tilt & Forcing Seed Coupling
  //    (Event delegation -> 0 resting GPU layers, 0 startup reflows)
  // =====================================================================
  const mainEl = document.getElementById('top');
  let activePlane = null;
  let activePlaneRect = null;
  let lastSeedTime = 0;
  let seedHint = 1;

  function clearActivePlane() {
    if (activePlane) {
      activePlane.classList.remove('is-active-plane');
      activePlane.style.removeProperty('--rx');
      activePlane.style.removeProperty('--ry');
      activePlane = null;
      activePlaneRect = null;
    }
  }

  if (mainEl && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    mainEl.addEventListener(
      'pointerover',
      (e) => {
        if (reducedMotion) return;
        const btn = e.target.closest('.btn, .link-row a');
        if (btn) {
          const now = performance.now();
          if (now - lastSeedTime > 480) {
            lastSeedTime = now;
            dispatch({ type: 'seed', hint: seedHint++ * 3 });
          }
        }
        const plane = e.target.closest('.highlight-box, .timeline li, .card, .proj-card');
        if (plane === activePlane) return;
        clearActivePlane();
        if (plane) {
          activePlane = plane;
          activePlaneRect = plane.getBoundingClientRect();
          plane.classList.add('is-active-plane');
          const now = performance.now();
          if (now - lastSeedTime > 650) {
            lastSeedTime = now;
            dispatch({ type: 'seed', hint: seedHint++ * 5 });
          }
        }
      },
      { passive: true }
    );

    mainEl.addEventListener(
      'pointermove',
      (e) => {
        if (!activePlane || !activePlaneRect || reducedMotion) return;
        const rx = ((e.clientY - activePlaneRect.top) / Math.max(1, activePlaneRect.height) - 0.5) * -3.4;
        const ry = ((e.clientX - activePlaneRect.left) / Math.max(1, activePlaneRect.width) - 0.5) * 4.2;
        activePlane.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
        activePlane.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
      },
      { passive: true }
    );

    mainEl.addEventListener('pointerleave', clearActivePlane, { passive: true });
    window.addEventListener('scroll', clearActivePlane, { passive: true });
  }

  // Global pointer tracking for 3D WebGL hover highlight & click-to-seed empty space
  let pointerRaf = 0;
  let lastPtrX = 0;
  let lastPtrY = 0;
  window.addEventListener(
    'pointermove',
    (e) => {
      lastPtrX = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      lastPtrY = -((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
      if (!pointerRaf) {
        pointerRaf = requestAnimationFrame(() => {
          pointerRaf = 0;
          dispatch({ type: 'pointer', x: lastPtrX, y: lastPtrY });
        });
      }
    },
    { passive: true }
  );

  window.addEventListener('click', (e) => {
    if (e.target.closest('a, button')) {
      dispatch({ type: 'seed', hint: seedHint++ * 7 });
      return;
    }
    const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    const ny = -((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
    dispatch({ type: 'pointer', x: nx, y: ny });
    dispatch({ type: 'seed', hint: seedHint++ * 4 });
  });

  // =====================================================================
  // 4. WCAG 2.2.2 Pause / Resume Motion Control
  // =====================================================================
  function syncPauseControl() {
    if (!pauseBtn) return;
    const effectivePaused = userPaused || reducedMotion;
    pauseBtn.classList.toggle('is-paused', effectivePaused);
    pauseBtn.setAttribute(
      'aria-label',
      effectivePaused ? 'Resume 3D Ramsey forcing animation' : 'Pause 3D Ramsey forcing animation'
    );
  }

  if (pauseBtn) {
    syncPauseControl();
    pauseBtn.addEventListener('click', () => {
      userPaused = !userPaused;
      if (!userPaused && reducedMotion) {
        reducedMotion = false;
        dispatch({ type: 'reducedMotion', reducedMotion: false });
      }
      dispatch({ type: 'pause', paused: userPaused });
      syncPauseControl();
    });
  }

  prefersReducedQuery.addEventListener('change', (ev) => {
    reducedMotion = ev.matches;
    dispatch({ type: 'reducedMotion', reducedMotion });
    syncPauseControl();
  });

  // =====================================================================
  // 5. Footer Miniature: 3D-Projected Fano Plane PG(2,2) 7-Hyperedge Forcing
  //    (Pure 2D Canvas, zero extra WebGL context, paused off-screen)
  // =====================================================================
  function initFooterFano() {
    if (!footerCanvas) return;
    const ctx = footerCanvas.getContext('2d');
    if (!ctx) return;

    const size = 68;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    footerCanvas.width = size * dpr;
    footerCanvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    // 7 points of Fano Plane PG(2,2) lifted slightly in 3D
    const pts = [];
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 2;
      const rad = i % 2 === 0 ? 23 : 12.2;
      const z = i % 2 === 0 ? 6 : -7;
      pts.push([Math.cos(a) * rad, Math.sin(a) * rad, z]);
    }
    pts.push([0, 0, 12]); // Center point 6

    // 7 3-uniform Fano lines
    const lines = [
      [0, 1, 2], [2, 3, 4], [4, 5, 0],
      [0, 6, 3], [2, 6, 5], [4, 6, 1],
      [1, 3, 5], // inner circle hyperedge
    ];

    let fanoVisible = false;
    let fanoRaf = 0;
    let angle = 0.4;
    let activeLine = 0;

    function drawFano(t) {
      ctx.clearRect(0, 0, size, size);
      const ca = Math.cos(angle);
      const sa = Math.sin(angle);
      const tilt = 0.46;
      const ct = Math.cos(tilt);
      const st = Math.sin(tilt);

      const proj = pts.map(([x, y, z]) => {
        const rx = x * ca - z * sa;
        const rz = x * sa + z * ca;
        const ry = y * ct - rz * st;
        const pz = y * st + rz * ct;
        const s = 92 / (92 - pz);
        return [size * 0.5 + rx * s, size * 0.5 + ry * s];
      });

      // Draw all 7 Fano hyperedges
      for (let li = 0; li < lines.length; li++) {
        const [a, b, c] = lines[li];
        const isLit = li === activeLine;
        ctx.beginPath();
        ctx.moveTo(proj[a][0], proj[a][1]);
        ctx.lineTo(proj[b][0], proj[b][1]);
        ctx.lineTo(proj[c][0], proj[c][1]);
        if (li === 6) ctx.closePath();
        ctx.strokeStyle = isLit ? '#f05d43' : 'rgba(240, 234, 220, 0.28)';
        ctx.lineWidth = isLit ? 1.65 : 0.9;
        ctx.stroke();
      }

      // Draw 7 points with forced vertex highlighted in sulphur
      const forcedV = lines[activeLine][2];
      const srcA = lines[activeLine][0];
      const srcB = lines[activeLine][1];
      for (let i = 0; i < 7; i++) {
        ctx.beginPath();
        const r = i === forcedV ? 3.0 : i === srcA || i === srcB ? 2.5 : 1.9;
        ctx.arc(proj[i][0], proj[i][1], r, 0, Math.PI * 2);
        ctx.fillStyle =
          i === forcedV ? '#d7f25a' : i === srcA || i === srcB ? '#f05d43' : '#f0eadc';
        ctx.fill();
      }
      if (t !== undefined) {
        activeLine = Math.floor(t / 1400) % lines.length;
      }
    }

    function fanoTick(t) {
      fanoRaf = 0;
      if (!fanoVisible || document.hidden || userPaused || reducedMotion) return;
      angle += 0.011;
      drawFano(t);
      fanoRaf = requestAnimationFrame(fanoTick);
    }

    drawFano(0);

    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        fanoVisible = entries[0] && entries[0].isIntersecting;
        if (fanoVisible && !reducedMotion && !userPaused && !fanoRaf) {
          fanoRaf = requestAnimationFrame(fanoTick);
        } else if (!fanoVisible && fanoRaf) {
          cancelAnimationFrame(fanoRaf);
          fanoRaf = 0;
        }
      });
      io.observe(footerCanvas);
    }

    footerCanvas.addEventListener('click', () => {
      activeLine = (activeLine + 1) % lines.length;
      drawFano();
    });
  }

  // =====================================================================
  // 6. Post-First-Paint Deferred 3D WebGL Initialization
  // =====================================================================
  async function bootRamsey3D() {
    if (!canvas) return;
    initWorldObserver();
    const w = window.innerWidth;
    const h = window.innerHeight;
    const isMobile = w < 768;
    const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2.0);

    const canOffscreen =
      typeof canvas.transferControlToOffscreen === 'function' &&
      typeof Worker !== 'undefined';

    if (canOffscreen) {
      try {
        const offscreen = canvas.transferControlToOffscreen();
        const wkr = new Worker(new URL('./ramsey-worker.js', import.meta.url), {
          type: 'module',
        });
        worker = wkr;
        wkr.onmessage = (ev) => {
          if (ev.data && ev.data.type === 'error') {
            worker = null;
            wkr.terminate();
            markWebGLUnavailable();
          } else if (ev.data && ev.data.type === 'ready') {
            dispatch({
              type: 'scroll',
              world: currentWorldState.world,
              lateralBias: currentWorldState.lateralBias,
            });
          }
        };
        wkr.onerror = () => {
          worker = null;
          markWebGLUnavailable();
        };
        wkr.postMessage(
          {
            type: 'init',
            canvas: offscreen,
            width: w,
            height: h,
            dpr,
            isMobile,
            reducedMotion,
          },
          [offscreen]
        );
      } catch (_err) {
        worker = null;
        markWebGLUnavailable();
        return;
      }
    } else {
      try {
        const mod = await import('./ramsey-worker.js');
        mainEngine = mod.createRamseyEngine({
          canvas,
          width: w,
          height: h,
          dpr,
          isMobile,
          reducedMotion,
          onError: markWebGLUnavailable,
        });
        if (!mainEngine) return;
        mainEngine.scroll(currentWorldState.world, currentWorldState.lateralBias);
      } catch (_err) {
        markWebGLUnavailable();
        return;
      }
    }

    // Lifecycle & responsive observers
    let resizeTimer = 0;
    window.addEventListener(
      'resize',
      () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          const nw = window.innerWidth;
          const nh = window.innerHeight;
          const mob = nw < 768;
          dispatch({
            type: 'resize',
            width: nw,
            height: nh,
            dpr: Math.min(window.devicePixelRatio || 1, mob ? 1.5 : 2.0),
            isMobile: mob,
          });
          syncObservedWorld();
        }, 120);
      },
      { passive: true }
    );

    document.addEventListener('visibilitychange', () => {
      dispatch({ type: 'visible', visible: !document.hidden });
    });

    if ('IntersectionObserver' in window) {
      const canvasIO = new IntersectionObserver((entries) => {
        const isIn = entries[0] ? entries[0].isIntersecting : true;
        dispatch({ type: 'visible', visible: isIn && !document.hidden });
      });
      canvasIO.observe(canvas);
    }
  }

  // Defer 3D startup cleanly past first paint so text, headshot & CV links render instantly
  function scheduleBoot() {
    const startAll = () => {
      bootRamsey3D();
      initFooterFano();
    };
    const isNarrow = window.innerWidth < 768;
    if (isNarrow) {
      const launchMobile = () => {
        const waitFonts =
          document.fonts && document.fonts.ready
            ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 700))])
            : Promise.resolve();
        waitFonts.then(() => {
          setTimeout(() => {
            if ('requestIdleCallback' in window) {
              window.requestIdleCallback(startAll, { timeout: 600 });
            } else {
              startAll();
            }
          }, 280);
        });
      };
      if (document.readyState === 'complete') {
        launchMobile();
      } else {
        window.addEventListener('load', launchMobile, { once: true });
      }
    } else {
      requestAnimationFrame(() => {
        if ('requestIdleCallback' in window) {
          window.requestIdleCallback(startAll, { timeout: 420 });
        } else {
          setTimeout(startAll, 32);
        }
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', scheduleBoot, { once: true });
  } else {
    scheduleBoot();
  }
})();
