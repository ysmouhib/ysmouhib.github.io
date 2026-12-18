import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const MAX_NODES = 48;
const MAX_FACES = 36;
const MAX_SEGMENTS = 280;

// Palette: Natural mineral slate ground (#111716), warm chalk, cinnabar, sulphur, ochre
const COL_CHALK = [0.84, 0.80, 0.73];
const COL_SLATE_WIRE = [0.46, 0.49, 0.46];
const COL_CINNABAR = [0.94, 0.365, 0.263];
const COL_SULPHUR = [0.843, 0.949, 0.353];
const COL_OCHRE = [0.91, 0.675, 0.31];
const COL_DIM = [0.33, 0.36, 0.34];

function buildWorld1Data() {
  // 21 simplex cells of T_5^(3): (c0, c1, c2) with sum = 5
  const cells = [];
  const cellIndex = new Map();
  for (let c0 = 0; c0 <= 5; c0++) {
    for (let c1 = 0; c1 <= 5 - c0; c1++) {
      const c2 = 5 - c0 - c1;
      cellIndex.set(`${c0},${c1},${c2}`, cells.length);
      cells.push([c0, c1, c2]);
    }
  }

  // 35 3-uniform corner hyperedges C_{k,v} = {v + k e0, v + k e1, v + k e2}
  const hyperedges = [];
  for (let k = 1; k <= 5; k++) {
    for (let v0 = 0; v0 <= 5 - k; v0++) {
      for (let v1 = 0; v1 <= 5 - k - v0; v1++) {
        const v2 = 5 - k - v0 - v1;
        const a = cellIndex.get(`${v0 + k},${v1},${v2}`);
        const b = cellIndex.get(`${v0},${v1 + k},${v2}`);
        const c = cellIndex.get(`${v0},${v1},${v2 + k}`);
        hyperedges.push({ nodes: [a, b, c], k });
      }
    }
  }

  // 3D positions for 48 nodes:
  // 0..20 = vaulted geodesic dome for T_5^(3)
  // 21..47 = coaxially recessed [3]^3 hypercube lattice
  const positions = new Array(MAX_NODES);
  const scales = new Float32Array(MAX_NODES);

  for (let i = 0; i < 21; i++) {
    const [c0, c1, c2] = cells[i];
    const u0 = c0 / 5;
    const u1 = c1 / 5;
    const u2 = c2 / 5;
    const x = (u1 - u0) * 0.8660254 * 2.52;
    const y = (u2 - 0.5 * (u0 + u1)) * 2.52 + 0.14;
    const d2 = (u0 - 1 / 3) ** 2 + (u1 - 1 / 3) ** 2 + (u2 - 1 / 3) ** 2;
    const z = 0.92 * (1.0 - 2.65 * d2) + 0.52;
    positions[i] = [x, y, z];
    scales[i] = 0.088;
  }

  // 27 words of [3]^3 + exact homomorphism pi(w) = (n0 + 1, n1, n2 + 1) in T_5^(3)
  const words = [];
  const wordToCell = new Int32Array(27);
  const cellToWords = Array.from({ length: 21 }, () => []);
  const cubeEdges = [];

  for (let x = 0; x < 3; x++) {
    for (let y = 0; y < 3; y++) {
      for (let z = 0; z < 3; z++) {
        const wi = words.length;
        words.push([x, y, z]);
        const counts = [0, 0, 0];
        counts[x]++;
        counts[y]++;
        counts[z]++;
        const ci = cellIndex.get(`${counts[0] + 1},${counts[1]},${counts[2] + 1}`);
        wordToCell[wi] = ci;
        cellToWords[ci].push(21 + wi);

        positions[21 + wi] = [
          (x - 1) * 0.72,
          (y - 1) * 0.72 - 0.18,
          (z - 1) * 0.72 - 1.32,
        ];
        scales[21 + wi] = 0.056;
      }
    }
  }

  // Orthogonal edges of [3]^3 (54 edges)
  for (let x = 0; x < 3; x++) {
    for (let y = 0; y < 3; y++) {
      for (let z = 0; z < 3; z++) {
        const u = 21 + x * 9 + y * 3 + z;
        if (x < 2) cubeEdges.push([u, 21 + (x + 1) * 9 + y * 3 + z]);
        if (y < 2) cubeEdges.push([u, 21 + x * 9 + (y + 1) * 3 + z]);
        if (z < 2) cubeEdges.push([u, 21 + x * 9 + y * 3 + (z + 1)]);
      }
    }
  }

  // Unique k=1 simplicial edges on T_5^(3) for clean wireframe dome structure
  const domeEdgeSet = new Set();
  const domeEdges = [];
  for (const e of hyperedges) {
    if (e.k !== 1) continue;
    const [a, b, c] = e.nodes;
    const pairs = [[a, b], [b, c], [c, a]];
    for (const [p, q] of pairs) {
      const key = p < q ? `${p}-${q}` : `${q}-${p}`;
      if (!domeEdgeSet.has(key)) {
        domeEdgeSet.add(key);
        domeEdges.push([p, q]);
      }
    }
  }

  // Incident hyperedges per simplex cell
  const cellEdges = Array.from({ length: 21 }, () => []);
  hyperedges.forEach((e, ei) => {
    for (const v of e.nodes) cellEdges[v].push(ei);
  });

  return {
    cells,
    hyperedges,
    positions,
    scales,
    wordToCell,
    cellToWords,
    cubeEdges,
    domeEdges,
    cellEdges,
  };
}

function buildWorld2Data() {
  // 37 combinatorial lines of [3]^3: {0,1,2,3}^3 \ {0,1,2}^3 (3 = wildcard *)
  const lines = [];
  for (let a = 0; a < 4; a++) {
    for (let b = 0; b < 4; b++) {
      for (let c = 0; c < 4; c++) {
        if (a < 3 && b < 3 && c < 3) continue;
        const wc = (a === 3 ? 1 : 0) + (b === 3 ? 1 : 0) + (c === 3 ? 1 : 0);
        const wordSet = [];
        for (let t = 0; t < 3; t++) {
          const wa = a === 3 ? t : a;
          const wb = b === 3 ? t : b;
          const wcCoord = c === 3 ? t : c;
          wordSet.push(wa * 9 + wb * 3 + wcCoord);
        }
        lines.push({ pattern: [a, b, c], wc, words: wordSet });
      }
    }
  }

  // 3D concentric architectural embedding by wildcard weight
  const positions = new Array(MAX_NODES);
  const scales = new Float32Array(MAX_NODES);

  for (let i = 0; i < lines.length; i++) {
    const { pattern, wc } = lines[i];
    if (wc === 3) {
      positions[i] = [0, 0, 0];
      scales[i] = 0.115;
    } else if (wc === 2) {
      // Midpoint direction of line in [-1, 1]^3
      const dx = pattern[0] === 3 ? 0 : pattern[0] - 1;
      const dy = pattern[1] === 3 ? 0 : pattern[1] - 1;
      const dz = pattern[2] === 3 ? 0 : pattern[2] - 1;
      // Offset along wildcard plane normal so all 9 diagonal lines stay cleanly separated
      const angle = (i * 2.399963) % (Math.PI * 2);
      let vx = dx * 0.95 + Math.cos(angle) * 0.42;
      let vy = dy * 0.95 + Math.sin(angle) * 0.42;
      let vz = dz * 0.95 + (pattern[0] === 3 && pattern[1] === 3 ? 0.35 : -0.35);
      const len = Math.hypot(vx, vy, vz) || 1;
      const r = 1.18;
      positions[i] = [(vx / len) * r, (vy / len) * r, (vz / len) * r];
      scales[i] = 0.088;
    } else {
      // 27 1-wildcard axis lines on outer cubic-spherical shell
      const freeAxis = pattern[0] === 3 ? 0 : pattern[1] === 3 ? 1 : 2;
      const mx = pattern[0] === 3 ? 0 : pattern[0] - 1;
      const my = pattern[1] === 3 ? 0 : pattern[1] - 1;
      const mz = pattern[2] === 3 ? 0 : pattern[2] - 1;
      // Add slight displacement along freeAxis so orthogonal lines at (0,0) separate cleanly
      const jitter = freeAxis === 0 ? [0.24, 0, 0] : freeAxis === 1 ? [0, 0.24, 0] : [0, 0, 0.24];
      const vx = mx + jitter[0];
      const vy = my + jitter[1];
      const vz = mz + jitter[2];
      const len = Math.hypot(vx, vy, vz) || 1;
      const r = 2.15 + 0.18 * (freeAxis - 1);
      positions[i] = [(vx / len) * r, (vy / len) * r, (vz / len) * r];
      scales[i] = 0.070;
    }
  }
  for (let i = lines.length; i < MAX_NODES; i++) {
    positions[i] = [0, 0, 0];
    scales[i] = 0.0;
  }

  // Word-Pencil Cliques P(w): all lines passing through word w in [3]^3
  const wordPencils = Array.from({ length: 27 }, () => []);
  lines.forEach((ln, li) => {
    for (const w of ln.words) wordPencils[w].push(li);
  });

  // Pairwise intersection map in G([3]^3)
  const adj = Array.from({ length: 37 }, () => new Map());
  const graphEdges = [];
  for (let w = 0; w < 27; w++) {
    const pencil = wordPencils[w];
    for (let a = 0; a < pencil.length; a++) {
      for (let b = a + 1; b < pencil.length; b++) {
        const u = pencil[a];
        const v = pencil[b];
        if (!adj[u].has(v)) {
          adj[u].set(v, w);
          adj[v].set(u, w);
          graphEdges.push([u, v, w]);
        }
      }
    }
  }

  // Non-Pencil 2-Parameter Plane Triangles: {i, j, k} pairwise intersecting in 3 distinct words
  const nonPencilTriangles = [];
  for (let i = 0; i < 37; i++) {
    for (const [j, wij] of adj[i].entries()) {
      if (j <= i) continue;
      for (const [k, wik] of adj[i].entries()) {
        if (k <= j) continue;
        const wjk = adj[j].get(k);
        if (wjk !== undefined && wij !== wik && wij !== wjk && wik !== wjk) {
          nonPencilTriangles.push([i, j, k]);
        }
      }
    }
  }

  // Select richest word pencils (size >= 4)
  const richPencils = [];
  for (let w = 0; w < 27; w++) {
    if (wordPencils[w].length >= 4) {
      richPencils.push({ word: w, lines: wordPencils[w] });
    }
  }

  return {
    lines,
    positions,
    scales,
    wordPencils,
    richPencils,
    graphEdges,
    nonPencilTriangles,
    adj,
  };
}

function buildWorld3Data() {
  // Paley Graph P(17) on 3D twisted Villarceau-torus + 18th Ramsey apex node v_18
  const positions = new Array(MAX_NODES);
  const scales = new Float32Array(MAX_NODES);
  const R = 1.56;
  const r = 0.44;

  for (let j = 0; j < 17; j++) {
    const theta = (Math.PI * 2 * j) / 17;
    const twist = 4 * theta;
    const rad = R + r * Math.cos(twist);
    positions[j] = [
      rad * Math.cos(theta),
      rad * Math.sin(theta) * 0.88 - 0.1,
      r * Math.sin(twist) * 1.12 - 0.22,
    ];
    scales[j] = 0.082;
  }
  // Node 17: suspended 18th Ramsey apex vertex v_18
  positions[17] = [0, 0.18, 1.24];
  scales[17] = 0.11;

  for (let j = 18; j < MAX_NODES; j++) {
    positions[j] = [0, 0, 0];
    scales[j] = 0.0;
  }

  const qr = new Set([1, 2, 4, 8, 9, 13, 15, 16]);
  const paleyAdj = Array.from({ length: 17 }, () => new Uint8Array(17));
  const residueEdges = [];
  const nonResidueEdges = [];
  for (let i = 0; i < 17; i++) {
    for (let j = i + 1; j < 17; j++) {
      const diff = (j - i + 17) % 17;
      if (qr.has(diff)) {
        paleyAdj[i][j] = 1;
        paleyAdj[j][i] = 1;
        residueEdges.push([i, j]);
      } else {
        nonResidueEdges.push([i, j]);
      }
    }
  }

  // Precompute valid monochromatic K_4 forcing configurations for each base shift s in 0..16:
  // Color 9+ edges from v_18 in Color 1 (e.g., anchor s + its 8 QR neighbors => 9 vertices).
  // Inside those 9 vertices in P(17), find an exact Color-1 triangle {a, b, c} forming K_4 with v_18!
  const forcingK4s = [];
  for (let s = 0; s < 17; s++) {
    const redSet = [s];
    for (let v = 0; v < 17; v++) {
      if (paleyAdj[s][v]) redSet.push(v);
    }
    // Find an exact triangle inside redSet in P(17)
    let found = null;
    for (let a = 0; a < redSet.length && !found; a++) {
      for (let b = a + 1; b < redSet.length && !found; b++) {
        if (!paleyAdj[redSet[a]][redSet[b]]) continue;
        for (let c = b + 1; c < redSet.length && !found; c++) {
          if (paleyAdj[redSet[a]][redSet[c]] && paleyAdj[redSet[b]][redSet[c]]) {
            found = [redSet[a], redSet[b], redSet[c]];
          }
        }
      }
    }
    forcingK4s.push({
      anchor: s,
      redNeighbors: redSet,
      triangle: found || [s, (s + 1) % 17, (s + 2) % 17],
    });
  }

  return {
    positions,
    scales,
    paleyAdj,
    residueEdges,
    nonResidueEdges,
    forcingK4s,
  };
}

class World1ForcingSolver {
  constructor(w1) {
    this.w1 = w1;
    this.color = new Int8Array(21);
    this.reason = new Int16Array(21);
    this.forcedAt = new Float32Array(21);
    this.edgeState = new Uint8Array(w1.hyperedges.length); // 0=idle,1=armed,2=forcing,3=core,4=conflict
    this.edgeFlash = new Float32Array(w1.hyperedges.length);
    this.coreNodes = new Uint8Array(21);
    this.coreEdges = new Uint8Array(w1.hyperedges.length);
    this.pulses = [];
    this.phase = 'PROPAGATE'; // PROPAGATE | CONFLICT_HOLD
    this.phaseUntil = 0;
    this.nextStepAt = 0;
    this.seedCursor = 0;
    // Interesting starting cells anchored in Cell-Rainbow K_4 interior
    this.seedOrder = [7, 10, 4, 13, 8, 12, 5, 11, 2, 14, 9, 6];
    this.reset(0, this.seedOrder[0], 1);
  }

  reset(now, seedCell = -1, seedColor = 1) {
    this.color.fill(0);
    this.reason.fill(-1);
    this.forcedAt.fill(-10);
    this.edgeState.fill(0);
    this.edgeFlash.fill(0);
    this.coreNodes.fill(0);
    this.coreEdges.fill(0);
    this.pulses.length = 0;
    this.phase = 'PROPAGATE';

    const start = seedCell >= 0 && seedCell < 21
      ? seedCell
      : this.seedOrder[this.seedCursor++ % this.seedOrder.length];
    const col = seedColor === 2 ? 2 : 1;
    this.color[start] = col;
    this.forcedAt[start] = now;
    this.updateArmedStates();
    this.nextStepAt = now + 0.42;
  }

  userSeed(cellIdx, now) {
    const idx = ((cellIdx % 21) + 21) % 21;
    const nextCol = this.color[idx] === 1 ? 2 : 1;
    this.reset(now, idx, nextCol);
    // Immediately advance one decision + watch so user sees instantaneous forcing reaction
    this.step(now);
  }

  updateArmedStates() {
    const { hyperedges } = this.w1;
    for (let i = 0; i < hyperedges.length; i++) {
      if (this.coreEdges[i]) continue;
      const [a, b, c] = hyperedges[i].nodes;
      const ca = this.color[a];
      const cb = this.color[b];
      const cc = this.color[c];
      const count = (ca ? 1 : 0) + (cb ? 1 : 0) + (cc ? 1 : 0);
      if (count === 3 && ca === cb && cb === cc) {
        this.edgeState[i] = 4;
      } else if (
        (ca && ca === cb && !cc) ||
        (ca && ca === cc && !cb) ||
        (cb && cb === cc && !ca)
      ) {
        this.edgeState[i] = 2; // Imminent unit propagation
      } else if (count >= 1) {
        this.edgeState[i] = 1; // Watched/armed
      } else {
        this.edgeState[i] = 0;
      }
    }
  }

  extractConflictCore(conflictEdgeIdx) {
    this.coreNodes.fill(0);
    this.coreEdges.fill(0);
    const { hyperedges } = this.w1;
    const queue = [];
    this.coreEdges[conflictEdgeIdx] = 2; // Terminal conflict hyperedge
    for (const v of hyperedges[conflictEdgeIdx].nodes) {
      if (!this.coreNodes[v]) {
        this.coreNodes[v] = 1;
        queue.push(v);
      }
    }
    while (queue.length > 0) {
      const v = queue.shift();
      const rEdge = this.reason[v];
      if (rEdge >= 0) {
        if (!this.coreEdges[rEdge]) this.coreEdges[rEdge] = 1;
        for (const u of hyperedges[rEdge].nodes) {
          if (!this.coreNodes[u]) {
            this.coreNodes[u] = 1;
            queue.push(u);
          }
        }
      }
    }
    for (let i = 0; i < hyperedges.length; i++) {
      if (this.coreEdges[i] === 2) this.edgeState[i] = 4;
      else if (this.coreEdges[i] === 1) this.edgeState[i] = 3;
    }
  }

  step(now) {
    const { hyperedges, cellToWords } = this.w1;
    if (this.phase === 'CONFLICT_HOLD') {
      if (now >= this.phaseUntil) {
        const nextSeed = this.seedOrder[this.seedCursor++ % this.seedOrder.length];
        this.reset(now, nextSeed, (this.seedCursor & 1) ? 1 : 2);
      }
      return;
    }

    // 1. Check for monochromatic conflict
    for (let i = 0; i < hyperedges.length; i++) {
      const [a, b, c] = hyperedges[i].nodes;
      const ca = this.color[a];
      if (ca > 0 && ca === this.color[b] && ca === this.color[c]) {
        this.extractConflictCore(i);
        this.edgeFlash[i] = now;
        this.phase = 'CONFLICT_HOLD';
        this.phaseUntil = now + 2.05;
        return;
      }
    }

    // 2. Unit propagation wave (fire up to 2 clauses per beat so causality is visually legible)
    let propagated = 0;
    const maxPerWave = 2;
    for (let i = 0; i < hyperedges.length && propagated < maxPerWave; i++) {
      const [a, b, c] = hyperedges[i].nodes;
      const ca = this.color[a];
      const cb = this.color[b];
      const cc = this.color[c];
      let target = -1;
      let src1 = -1;
      let src2 = -1;
      let forcedCol = 0;
      if (ca > 0 && ca === cb && cc === 0) {
        target = c; src1 = a; src2 = b; forcedCol = 3 - ca;
      } else if (ca > 0 && ca === cc && cb === 0) {
        target = b; src1 = a; src2 = c; forcedCol = 3 - ca;
      } else if (cb > 0 && cb === cc && ca === 0) {
        target = a; src1 = b; src2 = c; forcedCol = 3 - cb;
      }
      if (target !== -1) {
        this.color[target] = forcedCol;
        this.reason[target] = i;
        this.forcedAt[target] = now;
        this.edgeFlash[i] = now;
        this.pulses.push(
          { from: src1, to: target, col: forcedCol, start: now, dur: 0.62 },
          { from: src2, to: target, col: forcedCol, start: now, dur: 0.62 }
        );
        // Mirror forcing wave down quotient fibers into [3]^3 words!
        const words = cellToWords[target];
        for (let k = 0; k < Math.min(words.length, 3); k++) {
          this.pulses.push({
            from: target,
            to: words[k],
            col: forcedCol,
            start: now + 0.08,
            dur: 0.68,
          });
        }
        propagated++;
      }
    }

    if (propagated > 0) {
      this.updateArmedStates();
      // Immediately check if this propagation closed an UNSAT conflict!
      for (let i = 0; i < hyperedges.length; i++) {
        const [a, b, c] = hyperedges[i].nodes;
        const ca = this.color[a];
        if (ca > 0 && ca === this.color[b] && ca === this.color[c]) {
          this.extractConflictCore(i);
          this.edgeFlash[i] = now;
          this.phase = 'CONFLICT_HOLD';
          this.phaseUntil = now + 2.15;
          return;
        }
      }
      this.nextStepAt = now + 0.54;
      return;
    }

    // 3. No unit clause ready yet -> pick highest-pressure unassigned cell (VSIDS-style)
    let bestCell = -1;
    let bestScore = -1;
    let bestCol = 1;
    for (let v = 0; v < 21; v++) {
      if (this.color[v] !== 0) continue;
      let score1 = 0;
      let score2 = 0;
      for (const ei of this.w1.cellEdges[v]) {
        for (const u of hyperedges[ei].nodes) {
          if (this.color[u] === 1) score1++;
          else if (this.color[u] === 2) score2++;
        }
      }
      const total = score1 + score2;
      if (total > bestScore) {
        bestScore = total;
        bestCell = v;
        // Prefer matching an armed neighbor so unit propagation triggers immediately next beat!
        bestCol = score1 >= score2 ? 1 : 2;
      }
    }

    if (bestCell !== -1) {
      this.color[bestCell] = bestCol;
      this.reason[bestCell] = -1;
      this.forcedAt[bestCell] = now;
      this.updateArmedStates();
      this.nextStepAt = now + 0.44;
    } else {
      // Unreachable since C_5^(3) is UNSAT, safety fallback
      this.reset(now);
    }
  }

  preStepToConflict() {
    let t = 0;
    for (let guard = 0; guard < 40 && this.phase !== 'CONFLICT_HOLD'; guard++) {
      t += 0.55;
      this.step(t);
    }
    this.phaseUntil = 1e9;
    return t;
  }
}

export function createRamseyEngine(config) {
  const {
    canvas,
    width: initW,
    height: initH,
    dpr: initDpr,
    isMobile: initMobile,
    reducedMotion: initReduced,
    onError,
  } = config;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !initMobile,
      alpha: true,
      powerPreference: 'high-performance',
      stencil: false,
      depth: true,
    });
  } catch (err) {
    if (onError) onError(String(err));
    return null;
  }

  let width = Math.max(1, initW || 1280);
  let height = Math.max(1, initH || 800);
  let isMobile = !!initMobile;
  const gl = renderer.getContext();
  const dbgExt = gl ? gl.getExtension('WEBGL_debug_renderer_info') : null;
  const rendererStr = dbgExt ? String(gl.getParameter(dbgExt.UNMASKED_RENDERER_WEBGL) || '') : '';
  const isSoftwareGL = /SwiftShader|Software|llvmpipe/i.test(rendererStr);
  let dpr = Math.min(initDpr || 1, isSoftwareGL ? 0.65 : isMobile ? 1.5 : 2.0);
  let reducedMotion = !!initReduced;

  renderer.setPixelRatio(dpr);
  renderer.setSize(width, height, false);
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 40);
  camera.position.set(0, 0.25, 7.1);

  const root = new THREE.Group();
  scene.add(root);

  // Build all 3 Ramsey worlds
  const w1 = buildWorld1Data();
  const w2 = buildWorld2Data();
  const w3 = buildWorld3Data();
  const solver1 = new World1ForcingSolver(w1);

  // ==========================================================
  // DRAW CALL 1: InstancedMesh for MAX_NODES (48 vertices)
  // ==========================================================
  const nodeGeo = new THREE.IcosahedronGeometry(1, isMobile ? 1 : 2);
  const instGlowAttr = new THREE.InstancedBufferAttribute(new Float32Array(MAX_NODES), 1);
  nodeGeo.setAttribute('aGlow', instGlowAttr);

  const nodeMat = new THREE.ShaderMaterial({
    uniforms: {
      uLightDir: { value: new THREE.Vector3(0.52, 0.72, 0.65).normalize() },
    },
    vertexShader: `
      attribute float aGlow;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying vec3 vColor;
      varying float vGlow;
      void main() {
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(0.84, 0.80, 0.73);
        #endif
        vGlow = aGlow;
        vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormal = normalize(normalMatrix * mat3(instanceMatrix) * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uLightDir;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying vec3 vColor;
      varying float vGlow;
      void main() {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(vViewPos);
        float diff = max(dot(N, uLightDir), 0.0);
        float rim = pow(1.0 - max(dot(N, V), 0.0), 2.4);
        vec3 matte = vColor * (0.34 + 0.66 * diff);
        vec3 col = matte + vColor * (rim * (0.45 + 0.55 * vGlow) + vGlow * 0.28);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const nodeMesh = new THREE.InstancedMesh(nodeGeo, nodeMat, MAX_NODES);
  nodeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  nodeMesh.frustumCulled = false;
  root.add(nodeMesh);

  // ==========================================================
  // DRAW CALL 2: Triangular 3-Uniform Hyperedge Membranes
  // ==========================================================
  const facePos = new Float32Array(MAX_FACES * 3 * 3);
  const faceCol = new Float32Array(MAX_FACES * 3 * 3);
  const faceAlpha = new Float32Array(MAX_FACES * 3);
  const faceGeo = new THREE.BufferGeometry();
  const facePosAttr = new THREE.BufferAttribute(facePos, 3);
  const faceColAttr = new THREE.BufferAttribute(faceCol, 3);
  const faceAlphaAttr = new THREE.BufferAttribute(faceAlpha, 1);
  facePosAttr.setUsage(THREE.DynamicDrawUsage);
  faceColAttr.setUsage(THREE.DynamicDrawUsage);
  faceAlphaAttr.setUsage(THREE.DynamicDrawUsage);
  faceGeo.setAttribute('position', facePosAttr);
  faceGeo.setAttribute('aColor', faceColAttr);
  faceGeo.setAttribute('aAlpha', faceAlphaAttr);

  const faceMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    vertexShader: `
      attribute vec3 aColor;
      attribute float aAlpha;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vColor = aColor;
        vAlpha = aAlpha;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        if (vAlpha < 0.004) discard;
        gl_FragColor = vec4(vColor, vAlpha);
      }
    `,
  });

  const faceMesh = new THREE.Mesh(faceGeo, faceMat);
  faceMesh.frustumCulled = false;
  root.add(faceMesh);

  // ==========================================================
  // DRAW CALL 3: Incidence Filaments, Quotient Fibers & Directed Pulses
  // ==========================================================
  const segPos = new Float32Array(MAX_SEGMENTS * 2 * 3);
  const segCol = new Float32Array(MAX_SEGMENTS * 2 * 3);
  const segAlpha = new Float32Array(MAX_SEGMENTS * 2);
  const segEnd = new Float32Array(MAX_SEGMENTS * 2);   // 0 at origin, 1 at target
  const segPulse = new Float32Array(MAX_SEGMENTS * 2); // <0 = static wire, [0..1] = traveling wave
  const segGeo = new THREE.BufferGeometry();
  const segPosAttr = new THREE.BufferAttribute(segPos, 3);
  const segColAttr = new THREE.BufferAttribute(segCol, 3);
  const segAlphaAttr = new THREE.BufferAttribute(segAlpha, 1);
  const segEndAttr = new THREE.BufferAttribute(segEnd, 1);
  const segPulseAttr = new THREE.BufferAttribute(segPulse, 1);
  segPosAttr.setUsage(THREE.DynamicDrawUsage);
  segColAttr.setUsage(THREE.DynamicDrawUsage);
  segAlphaAttr.setUsage(THREE.DynamicDrawUsage);
  segEndAttr.setUsage(THREE.DynamicDrawUsage);
  segPulseAttr.setUsage(THREE.DynamicDrawUsage);
  segGeo.setAttribute('position', segPosAttr);
  segGeo.setAttribute('aColor', segColAttr);
  segGeo.setAttribute('aAlpha', segAlphaAttr);
  segGeo.setAttribute('aEnd', segEndAttr);
  segGeo.setAttribute('aPulse', segPulseAttr);

  const segMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec3 aColor;
      attribute float aAlpha;
      attribute float aEnd;
      attribute float aPulse;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vEnd;
      varying float vPulse;
      void main() {
        vColor = aColor;
        vAlpha = aAlpha;
        vEnd = aEnd;
        vPulse = aPulse;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;
      varying float vEnd;
      varying float vPulse;
      void main() {
        float a = vAlpha;
        vec3 col = vColor;
        if (vPulse >= 0.0) {
          float d = abs(vEnd - vPulse);
          float head = smoothstep(0.28, 0.0, d);
          float trail = smoothstep(0.45, 0.0, max(0.0, vPulse - vEnd)) * 0.45;
          a = min(1.0, a * 0.4 + (head + trail) * a);
          col = mix(vColor, vec3(0.98, 0.96, 0.88), head * 0.55);
        }
        if (a < 0.008) discard;
        gl_FragColor = vec4(col, a);
      }
    `,
  });

  const segLines = new THREE.LineSegments(segGeo, segMat);
  segLines.frustumCulled = false;
  root.add(segLines);

  // Current interpolated 3D state
  const curPos = Array.from({ length: MAX_NODES }, (_, i) => [
    w1.positions[i][0],
    w1.positions[i][1],
    w1.positions[i][2],
  ]);
  const curScale = Float32Array.from(w1.scales);

  let targetWorld = 0; // 0 = World I, 1 = World II, 2 = World III
  let smoothWorld = 0;
  let targetOffsetX = isMobile ? 0 : 1.78;
  let curOffsetX = targetOffsetX;
  let pointerX = 0;
  let pointerY = 0;
  let hoveredNode = -1;
  let paused = false;
  let visible = true;
  let rafId = 0;
  let simTime = 0;
  let lastWall = performance.now();

  // World II & III interactive focus timers
  let w2Phase = 0; // even = Word-Pencil Clique, odd = Non-Pencil Plane Triangles
  let w2Idx = 0;
  let w2NextSwitch = 2.6;
  let w3Idx = 0;
  let w3NextSwitch = 2.8;

  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();
  const projVec = new THREE.Vector3();

  function colorForVal(v) {
    if (v === 1) return COL_CINNABAR;
    if (v === 2) return COL_SULPHUR;
    return COL_CHALK;
  }

  function updateLayoutTarget(scrollWorld, lateralBias) {
    targetWorld = scrollWorld;
    if (isMobile || width < 1060) {
      targetOffsetX = 0;
    } else {
      // lateralBias: +1 = open right observatory (Hero/Research/Projects/Contact), -1 = open left observatory (Background/Skills)
      const aspect = width / height;
      const spread = Math.min(2.65, Math.max(1.85, aspect * 1.56));
      targetOffsetX = lateralBias * spread;
    }
  }

  function findNearestNode(ndcX, ndcY) {
    let best = -1;
    let bestDist = 0.24; // NDC radius threshold
    const activeCount = smoothWorld < 0.5 ? 21 : smoothWorld < 1.5 ? 37 : 18;
    root.updateMatrixWorld();
    for (let i = 0; i < activeCount; i++) {
      if (curScale[i] < 0.01) continue;
      projVec.set(curPos[i][0], curPos[i][1], curPos[i][2]);
      projVec.applyMatrix4(root.matrixWorld);
      projVec.project(camera);
      const d = Math.hypot(projVec.x - ndcX, projVec.y - ndcY);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    return best;
  }

  function pushFace(idx, pA, pB, pC, col, alpha) {
    if (idx >= MAX_FACES) return idx;
    const o = idx * 9;
    facePos[o] = pA[0]; facePos[o + 1] = pA[1]; facePos[o + 2] = pA[2];
    facePos[o + 3] = pB[0]; facePos[o + 4] = pB[1]; facePos[o + 5] = pB[2];
    facePos[o + 6] = pC[0]; facePos[o + 7] = pC[1]; facePos[o + 8] = pC[2];
    for (let k = 0; k < 3; k++) {
      faceCol[o + k * 3] = col[0];
      faceCol[o + k * 3 + 1] = col[1];
      faceCol[o + k * 3 + 2] = col[2];
      faceAlpha[idx * 3 + k] = alpha;
    }
    return idx + 1;
  }

  function pushSeg(idx, pA, pB, col, alpha, pulsePos = -1) {
    if (idx >= MAX_SEGMENTS) return idx;
    const o = idx * 6;
    segPos[o] = pA[0]; segPos[o + 1] = pA[1]; segPos[o + 2] = pA[2];
    segPos[o + 3] = pB[0]; segPos[o + 4] = pB[1]; segPos[o + 5] = pB[2];
    segCol[o] = col[0]; segCol[o + 1] = col[1]; segCol[o + 2] = col[2];
    segCol[o + 3] = col[0]; segCol[o + 4] = col[1]; segCol[o + 5] = col[2];
    const v = idx * 2;
    segAlpha[v] = alpha;
    segAlpha[v + 1] = alpha;
    segEnd[v] = 0;
    segEnd[v + 1] = 1;
    segPulse[v] = pulsePos;
    segPulse[v + 1] = pulsePos;
    return idx + 1;
  }

  function renderFrame(dt) {
    simTime += dt;

    // Smooth morph across worlds & lateral observatory glides
    const lerpRate = Math.min(1, dt * 4.5);
    smoothWorld += (targetWorld - smoothWorld) * lerpRate;
    curOffsetX += (targetOffsetX - curOffsetX) * Math.min(1, dt * 3.8);

    // Subtle organic 3D rotation coupled to pointer
    const baseRotY = simTime * 0.14 + pointerX * 0.28;
    const baseRotX = 0.24 + Math.sin(simTime * 0.21) * 0.08 - pointerY * 0.18;
    root.rotation.y = baseRotY;
    root.rotation.x = baseRotX;
    root.position.x = curOffsetX;
    root.position.y = isMobile ? 0.04 : -0.22;
    const worldScale = isMobile ? 0.64 : width < 1260 ? 0.68 : 0.74;
    root.scale.setScalar(worldScale);

    // Determine dominant world blend [0..2]
    const activeWorld = smoothWorld < 0.5 ? 0 : smoothWorld < 1.5 ? 1 : 2;
    const wA = smoothWorld < 1 ? w1 : w2;
    const wB = smoothWorld < 1 ? w2 : w3;
    const blend = smoothWorld < 1 ? smoothWorld : smoothWorld - 1;
    const smoothB = blend * blend * (3 - 2 * blend);

    // Interpolate 48 node positions & scales
    for (let i = 0; i < MAX_NODES; i++) {
      const pA = wA.positions[i];
      const pB = wB.positions[i];
      curPos[i][0] = pA[0] + (pB[0] - pA[0]) * smoothB;
      curPos[i][1] = pA[1] + (pB[1] - pA[1]) * smoothB;
      curPos[i][2] = pA[2] + (pB[2] - pA[2]) * smoothB;
      curScale[i] = wA.scales[i] + (wB.scales[i] - wA.scales[i]) * smoothB;
    }

    // Advance active world's forcing logic
    if (!reducedMotion) {
      if (activeWorld === 0 && simTime >= solver1.nextStepAt) {
        solver1.step(simTime);
      } else if (activeWorld === 1 && simTime >= w2NextSwitch) {
        w2Phase++;
        w2Idx++;
        w2NextSwitch = simTime + 2.6;
      } else if (activeWorld === 2 && simTime >= w3NextSwitch) {
        w3Idx = (w3Idx + 1) % 17;
        w3NextSwitch = simTime + 2.8;
      }
    }

    // Prune expired pulses
    if (solver1.pulses.length > 0) {
      let write = 0;
      for (let i = 0; i < solver1.pulses.length; i++) {
        if (simTime - solver1.pulses[i].start < solver1.pulses[i].dur) {
          solver1.pulses[write++] = solver1.pulses[i];
        }
      }
      solver1.pulses.length = write;
    }

    // Clear dynamic draw counts
    let faceCount = 0;
    let segCount = 0;

    // ========================================================
    // WORLD I RENDERING: [3]^3 <-> C_5^(3) Unit Propagation & UNSAT Core
    // ========================================================
    if (activeWorld === 0) {
      const inConflict = solver1.phase === 'CONFLICT_HOLD';
      const hoverCell = hoveredNode >= 0 && hoveredNode < 21 ? hoveredNode : -1;

      // 1. Update 48 node instances (0..20 simplex cells, 21..47 hypercube words)
      for (let i = 0; i < MAX_NODES; i++) {
        let col = COL_CHALK;
        let glow = 0.08;
        let sMult = 1.0;

        if (i < 21) {
          const c = solver1.color[i];
          if (inConflict) {
            if (solver1.coreNodes[i]) {
              col = c === 1 ? COL_CINNABAR : COL_OCHRE;
              glow = 0.95;
              sMult = 1.24 + 0.1 * Math.sin(simTime * 5.2 + i);
            } else {
              col = COL_DIM;
              glow = 0.02;
              sMult = 0.78;
            }
          } else {
            if (c > 0) {
              col = colorForVal(c);
              const age = simTime - solver1.forcedAt[i];
              const pop = Math.max(0, 1 - age * 1.8);
              glow = 0.42 + 0.58 * pop;
              sMult = 1.08 + 0.34 * pop;
            } else {
              col = COL_CHALK;
              glow = 0.06;
            }
          }
          if (i === hoverCell) {
            sMult *= 1.32;
            glow = 1.0;
          }
        } else {
          // Hypercube word inherits forced color via exact quotient homomorphism pi(w)
          const wi = i - 21;
          const ci = w1.wordToCell[wi];
          const c = solver1.color[ci];
          if (inConflict) {
            if (solver1.coreNodes[ci]) {
              col = c === 1 ? COL_CINNABAR : COL_OCHRE;
              glow = 0.65;
              sMult = 1.1;
            } else {
              col = COL_DIM;
              glow = 0.0;
              sMult = 0.72;
            }
          } else if (c > 0) {
            col = colorForVal(c);
            glow = 0.32;
            sMult = 1.04;
          } else {
            col = COL_SLATE_WIRE;
            glow = 0.04;
            sMult = 0.85;
          }
        }

        dummy.position.set(curPos[i][0], curPos[i][1], curPos[i][2]);
        dummy.scale.setScalar(curScale[i] * sMult);
        dummy.updateMatrix();
        nodeMesh.setMatrixAt(i, dummy.matrix);
        tmpColor.setRGB(col[0], col[1], col[2]);
        nodeMesh.setColorAt(i, tmpColor);
        instGlowAttr.array[i] = glow;
      }

      // 2. Render 35 Corner Hyperedge Membranes
      for (let ei = 0; ei < w1.hyperedges.length; ei++) {
        const { nodes: [a, b, c], k } = w1.hyperedges[ei];
        const st = solver1.edgeState[ei];
        const flashAge = simTime - solver1.edgeFlash[ei];
        const flash = flashAge >= 0 && flashAge < 0.75 ? 1 - flashAge / 0.75 : 0;
        const touchesHover = hoverCell !== -1 && (a === hoverCell || b === hoverCell || c === hoverCell);

        let alpha = 0;
        let col = COL_CHALK;
        if (inConflict) {
          if (solver1.coreEdges[ei] === 2) {
            col = COL_CINNABAR;
            alpha = 0.42 + 0.1 * Math.sin(simTime * 5.0);
          } else if (solver1.coreEdges[ei] === 1) {
            col = COL_OCHRE;
            alpha = 0.22;
          }
        } else {
          if (flash > 0) {
            const cVal = solver1.color[a] || solver1.color[b] || solver1.color[c];
            col = colorForVal(cVal);
            alpha = 0.12 + 0.32 * flash;
          } else if (touchesHover) {
            col = COL_SULPHUR;
            alpha = k === 1 ? 0.16 : 0.11;
          } else if (st === 2) {
            col = COL_OCHRE;
            alpha = 0.13;
          } else if (k === 1 && st === 1) {
            col = COL_CHALK;
            alpha = 0.045;
          }
        }
        if (alpha > 0.005) {
          faceCount = pushFace(faceCount, curPos[a], curPos[b], curPos[c], col, alpha);
        }
      }

      // 3. Render Structural Wires, Quotient Fibers, Conflict DAG & Directed Forcing Pulses
      // 3a. Simplicial dome skeleton
      for (let i = 0; i < w1.domeEdges.length; i++) {
        const [u, v] = w1.domeEdges[i];
        const alpha = inConflict ? 0.09 : 0.18;
        segCount = pushSeg(segCount, curPos[u], curPos[v], COL_CHALK, alpha);
      }

      // 3b. Hypercube [3]^3 orthogonal lattice (subset on mobile to stay airy)
      const cubeStride = isMobile ? 2 : 1;
      for (let i = 0; i < w1.cubeEdges.length; i += cubeStride) {
        const [u, v] = w1.cubeEdges[i];
        const cu = solver1.color[w1.wordToCell[u - 21]];
        const cv = solver1.color[w1.wordToCell[v - 21]];
        const same = cu > 0 && cu === cv;
        const col = same ? colorForVal(cu) : COL_SLATE_WIRE;
        const alpha = inConflict ? (same ? 0.12 : 0.05) : (same ? 0.26 : 0.11);
        segCount = pushSeg(segCount, curPos[u], curPos[v], col, alpha);
      }

      // 3c. Quotient projection fibers pi: [3]^3 -> T_5^(3) (selected active fibers)
      const fiberStep = isMobile ? 3 : 2;
      for (let wi = 0; wi < 27; wi += fiberStep) {
        const ci = w1.wordToCell[wi];
        const c = solver1.color[ci];
        const isCore = inConflict && solver1.coreNodes[ci];
        if (!isCore && c === 0 && wi % 4 !== 0) continue;
        const col = isCore ? COL_OCHRE : c > 0 ? colorForVal(c) : COL_SLATE_WIRE;
        const alpha = isCore ? 0.34 : c > 0 ? 0.20 : 0.07;
        segCount = pushSeg(segCount, curPos[21 + wi], curPos[ci], col, alpha);
      }

      // 3d. Conflict Core Hyperedge Outlines (when in UNSAT conflict)
      if (inConflict) {
        for (let ei = 0; ei < w1.hyperedges.length; ei++) {
          if (!solver1.coreEdges[ei]) continue;
          const [a, b, c] = w1.hyperedges[ei].nodes;
          const isTerminal = solver1.coreEdges[ei] === 2;
          const col = isTerminal ? COL_CINNABAR : COL_OCHRE;
          const alpha = isTerminal ? 0.92 : 0.62;
          const wave = (simTime * 0.95 + ei * 0.17) % 1.0;
          segCount = pushSeg(segCount, curPos[a], curPos[b], col, alpha, wave);
          segCount = pushSeg(segCount, curPos[b], curPos[c], col, alpha, wave);
          segCount = pushSeg(segCount, curPos[c], curPos[a], col, alpha, wave);
        }
      }

      // 3e. Live Directed Unit-Propagation Pulses
      for (let i = 0; i < solver1.pulses.length; i++) {
        const p = solver1.pulses[i];
        const prog = Math.min(1, (simTime - p.start) / p.dur);
        const col = colorForVal(p.col);
        segCount = pushSeg(segCount, curPos[p.from], curPos[p.to], col, 0.94, prog);
      }
    }

    // ========================================================
    // WORLD II RENDERING: G([3]^3) Word-Pencil Cliques vs Non-Pencil Plane Triangles
    // ========================================================
    else if (activeWorld === 1) {
      const showPlaneTriangles = (w2Phase & 1) === 1;
      const activeNodes = new Uint8Array(37);
      let activeEdges = [];

      if (!showPlaneTriangles) {
        // Highlight a Word-Pencil Clique P(w) (monochromatic star <-> monochromatic line)
        let pencilObj;
        if (hoveredNode >= 0 && hoveredNode < 37) {
          const wChoice = w2.lines[hoveredNode].words[1];
          pencilObj = { word: wChoice, lines: w2.wordPencils[wChoice] };
        } else {
          pencilObj = w2.richPencils[w2Idx % w2.richPencils.length];
        }
        const pLines = pencilObj.lines;
        for (const li of pLines) activeNodes[li] = 1;
        for (let a = 0; a < pLines.length; a++) {
          for (let b = a + 1; b < pLines.length; b++) {
            activeEdges.push([pLines[a], pLines[b]]);
          }
        }
        // Subtle clique triangular faces from hub pLines[0]
        for (let a = 1; a + 1 < pLines.length && faceCount < 14; a++) {
          faceCount = pushFace(
            faceCount,
            curPos[pLines[0]],
            curPos[pLines[a]],
            curPos[pLines[a + 1]],
            COL_SULPHUR,
            0.16
          );
        }
      } else {
        // Highlight Non-Pencil 2-Parameter Plane Triangles (empty triple intersection!)
        const countTri = Math.min(5, w2.nonPencilTriangles.length);
        const base = (w2Idx * 3) % w2.nonPencilTriangles.length;
        for (let t = 0; t < countTri; t++) {
          const [a, b, c] = w2.nonPencilTriangles[(base + t * 7) % w2.nonPencilTriangles.length];
          activeNodes[a] = 2;
          activeNodes[b] = 2;
          activeNodes[c] = 2;
          activeEdges.push([a, b], [b, c], [c, a]);
          faceCount = pushFace(faceCount, curPos[a], curPos[b], curPos[c], COL_OCHRE, 0.22);
        }
      }

      for (let i = 0; i < MAX_NODES; i++) {
        let col = COL_SLATE_WIRE;
        let glow = 0.04;
        let sMult = 1.0;
        if (i < 37) {
          if (activeNodes[i] === 1) {
            col = COL_SULPHUR;
            glow = 0.85;
            sMult = 1.28;
          } else if (activeNodes[i] === 2) {
            col = COL_OCHRE;
            glow = 0.88;
            sMult = 1.25;
          } else {
            col = w2.lines[i].wc >= 2 ? COL_CHALK : COL_DIM;
            glow = 0.08;
            sMult = 0.82;
          }
          if (i === hoveredNode) {
            col = COL_CINNABAR;
            glow = 1.0;
            sMult = 1.42;
          }
        }
        dummy.position.set(curPos[i][0], curPos[i][1], curPos[i][2]);
        dummy.scale.setScalar(curScale[i] * sMult);
        dummy.updateMatrix();
        nodeMesh.setMatrixAt(i, dummy.matrix);
        tmpColor.setRGB(col[0], col[1], col[2]);
        nodeMesh.setColorAt(i, tmpColor);
        instGlowAttr.array[i] = glow;
      }

      // Ambient sparse intersection skeleton (strided for clean architectural clarity)
      const edgeStep = isMobile ? 4 : 2;
      for (let i = 0; i < w2.graphEdges.length && segCount < MAX_SEGMENTS - 56; i += edgeStep) {
        const [u, v] = w2.graphEdges[i];
        segCount = pushSeg(segCount, curPos[u], curPos[v], COL_CHALK, 0.09);
      }

      // Illuminated Pencil Clique or Non-Pencil Plane Triangle edges with traveling wave
      const wave = (simTime * 0.72) % 1.0;
      const hiCol = showPlaneTriangles ? COL_OCHRE : COL_SULPHUR;
      for (let i = 0; i < activeEdges.length; i++) {
        const [u, v] = activeEdges[i];
        segCount = pushSeg(segCount, curPos[u], curPos[v], hiCol, 0.88, (wave + i * 0.07) % 1.0);
      }
    }

    // ========================================================
    // WORLD III RENDERING: Paley P(17) Torus + 18th Apex K_4 Forcing (R(4,4)=18)
    // ========================================================
    else {
      const idx = hoveredNode >= 0 && hoveredNode < 17 ? hoveredNode : w3Idx;
      const cfg = w3.forcingK4s[idx];
      const inRedNeighborhood = new Uint8Array(17);
      for (const v of cfg.redNeighbors) inRedNeighborhood[v] = 1;
      const inK4 = new Uint8Array(18);
      inK4[17] = 1;
      for (const v of cfg.triangle) inK4[v] = 1;

      for (let i = 0; i < MAX_NODES; i++) {
        let col = COL_DIM;
        let glow = 0.04;
        let sMult = 1.0;
        if (i === 17) {
          col = COL_CINNABAR;
          glow = 1.0;
          sMult = 1.24 + 0.08 * Math.sin(simTime * 4.0);
        } else if (i < 17) {
          if (inK4[i]) {
            col = COL_CINNABAR;
            glow = 0.92;
            sMult = 1.3;
          } else if (inRedNeighborhood[i]) {
            col = COL_SULPHUR;
            glow = 0.48;
            sMult = 1.08;
          } else {
            col = COL_CHALK;
            glow = 0.1;
            sMult = 0.84;
          }
        }
        dummy.position.set(curPos[i][0], curPos[i][1], curPos[i][2]);
        dummy.scale.setScalar(curScale[i] * sMult);
        dummy.updateMatrix();
        nodeMesh.setMatrixAt(i, dummy.matrix);
        tmpColor.setRGB(col[0], col[1], col[2]);
        nodeMesh.setColorAt(i, tmpColor);
        instGlowAttr.array[i] = glow;
      }

      // 4 triangular faces of forced monochromatic K_4 tetrahedron {17, a, b, c}
      const [ta, tb, tc] = cfg.triangle;
      const pulseAlpha = 0.22 + 0.06 * Math.sin(simTime * 3.5);
      faceCount = pushFace(faceCount, curPos[17], curPos[ta], curPos[tb], COL_CINNABAR, pulseAlpha);
      faceCount = pushFace(faceCount, curPos[17], curPos[tb], curPos[tc], COL_CINNABAR, pulseAlpha);
      faceCount = pushFace(faceCount, curPos[17], curPos[tc], curPos[ta], COL_CINNABAR, pulseAlpha);
      faceCount = pushFace(faceCount, curPos[ta], curPos[tb], curPos[tc], COL_OCHRE, pulseAlpha * 0.95);

      // Quadratic-residue edges of P(17) (68 edges)
      for (let i = 0; i < w3.residueEdges.length; i++) {
        const [u, v] = w3.residueEdges[i];
        const bothK4 = inK4[u] && inK4[v];
        const bothRed = inRedNeighborhood[u] && inRedNeighborhood[v];
        if (bothK4) {
          segCount = pushSeg(segCount, curPos[u], curPos[v], COL_CINNABAR, 0.94, (simTime * 0.8) % 1.0);
        } else if (bothRed) {
          segCount = pushSeg(segCount, curPos[u], curPos[v], COL_SULPHUR, 0.34);
        } else {
          segCount = pushSeg(segCount, curPos[u], curPos[v], COL_CHALK, 0.12);
        }
      }

      // Star edges from 18th apex v_18 to its forced >=9 neighborhood + K_4 beams
      const wave = (simTime * 0.85) % 1.0;
      for (let i = 0; i < cfg.redNeighbors.length; i++) {
        const v = cfg.redNeighbors[i];
        const isK4Edge = inK4[v];
        segCount = pushSeg(
          segCount,
          curPos[17],
          curPos[v],
          isK4Edge ? COL_CINNABAR : COL_SULPHUR,
          isK4Edge ? 0.95 : 0.28,
          isK4Edge ? (wave + i * 0.11) % 1.0 : -1
        );
      }
    }

    // Commit GPU buffers
    nodeMesh.instanceMatrix.needsUpdate = true;
    if (nodeMesh.instanceColor) nodeMesh.instanceColor.needsUpdate = true;
    instGlowAttr.needsUpdate = true;

    faceGeo.setDrawRange(0, faceCount * 3);
    facePosAttr.needsUpdate = true;
    faceColAttr.needsUpdate = true;
    faceAlphaAttr.needsUpdate = true;

    segGeo.setDrawRange(0, segCount * 2);
    segPosAttr.needsUpdate = true;
    segColAttr.needsUpdate = true;
    segAlphaAttr.needsUpdate = true;
    segEndAttr.needsUpdate = true;
    segPulseAttr.needsUpdate = true;

    renderer.render(scene, camera);
  }

  function loop(nowWall) {
    rafId = 0;
    if (paused || !visible || reducedMotion) return;
    const minInterval = isSoftwareGL ? (isMobile ? 90 : 40) : 0;
    if (minInterval && nowWall - lastWall < minInterval) {
      rafId = requestAnimationFrame(loop);
      return;
    }
    const dt = Math.min(0.05, Math.max(0.001, (nowWall - lastWall) / 1000));
    lastWall = nowWall;
    renderFrame(dt);
    rafId = requestAnimationFrame(loop);
  }

  function start() {
    if (reducedMotion) {
      // Render one museum-grade illuminated conflict certificate frame and halt
      simTime = solver1.preStepToConflict();
      renderFrame(0.016);
      return;
    }
    if (!rafId && !paused && visible) {
      lastWall = performance.now();
      rafId = requestAnimationFrame(loop);
    }
  }

  function stop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  const api = {
    resize(w, h, newDpr, mobileFlag) {
      width = Math.max(1, w);
      height = Math.max(1, h);
      isMobile = !!mobileFlag;
      dpr = Math.min(newDpr || 1, isSoftwareGL ? 0.65 : isMobile ? 1.5 : 2.0);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(dpr);
      renderer.setSize(width, height, false);
      updateLayoutTarget(targetWorld, targetOffsetX >= 0 ? 1 : -1);
      if (reducedMotion || paused) renderFrame(0.001);
    },
    scroll(world, lateralBias) {
      updateLayoutTarget(world, lateralBias);
      if (reducedMotion || paused) {
        smoothWorld = world;
        curOffsetX = targetOffsetX;
        renderFrame(0.001);
      }
    },
    pointer(nx, ny) {
      pointerX = nx;
      pointerY = ny;
      hoveredNode = findNearestNode(nx, ny);
    },
    seed(hintIdx) {
      const w = smoothWorld < 0.5 ? 0 : smoothWorld < 1.5 ? 1 : 2;
      if (w === 0) {
        const target = hoveredNode >= 0 && hoveredNode < 21 ? hoveredNode : hintIdx;
        solver1.userSeed(target, simTime);
      } else if (w === 1) {
        w2Phase++;
        w2Idx = Math.abs(hintIdx) % Math.max(1, w2.richPencils.length);
        w2NextSwitch = simTime + 3.2;
      } else {
        w3Idx = (hoveredNode >= 0 && hoveredNode < 17 ? hoveredNode : Math.abs(hintIdx)) % 17;
        w3NextSwitch = simTime + 3.2;
      }
      if (reducedMotion || paused) renderFrame(0.001);
    },
    setPaused(flag) {
      paused = !!flag;
      if (paused) stop();
      else start();
    },
    setVisible(flag) {
      visible = !!flag;
      if (!visible) stop();
      else start();
    },
    setReducedMotion(flag) {
      reducedMotion = !!flag;
      if (reducedMotion) {
        stop();
        simTime = solver1.preStepToConflict();
        renderFrame(0.016);
      } else {
        solver1.reset(simTime);
        start();
      }
    },
    dispose() {
      stop();
      nodeGeo.dispose();
      nodeMat.dispose();
      faceGeo.dispose();
      faceMat.dispose();
      segGeo.dispose();
      segMat.dispose();
      renderer.dispose();
    },
  };

  updateLayoutTarget(0, 1);
  start();
  return api;
}

// Worker entrypoint (only executes inside Dedicated Worker scope)
const isWorkerScope =
  typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope;

if (isWorkerScope) {
  let engine = null;
  self.onmessage = (ev) => {
    const msg = ev.data;
    if (!msg) return;
    if (msg.type === 'init') {
      engine = createRamseyEngine({
        canvas: msg.canvas,
        width: msg.width,
        height: msg.height,
        dpr: msg.dpr,
        isMobile: msg.isMobile,
        reducedMotion: msg.reducedMotion,
        onError(error) {
          self.postMessage({ type: 'error', error });
        },
      });
      if (engine) self.postMessage({ type: 'ready' });
    } else if (!engine) {
      return;
    } else if (msg.type === 'resize') {
      engine.resize(msg.width, msg.height, msg.dpr, msg.isMobile);
    } else if (msg.type === 'scroll') {
      engine.scroll(msg.world, msg.lateralBias);
    } else if (msg.type === 'pointer') {
      engine.pointer(msg.x, msg.y);
    } else if (msg.type === 'seed') {
      engine.seed(msg.hint);
    } else if (msg.type === 'pause') {
      engine.setPaused(msg.paused);
    } else if (msg.type === 'visible') {
      engine.setVisible(msg.visible);
    } else if (msg.type === 'reducedMotion') {
      engine.setReducedMotion(msg.reducedMotion);
    }
  };
}
