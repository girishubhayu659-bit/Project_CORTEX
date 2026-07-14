/**
 * PROJECT CORTEX — app.js
 * Full cinematic threat intelligence dashboard
 * GPU-optimised via THREE.Points + custom ShaderMaterial
 */
'use strict';

/* ═══════════════════════════════════════════════
   § 1. GLOBAL STATE
═══════════════════════════════════════════════ */
const STATE = {
  packets: 0,
  threats: 0,
  feedCount: 0,
  alertCount: 0,
  hostileNodes: new Set(),
  isBooted: false,
  mouseX: 0, mouseY: 0,   // normalised [-1, 1]
  rawX: 0, rawY: 0,        // pixels
  wsConnected: false,
};

// Sparkline ring buffers (60 samples)
const SPARK = {
  threat:  new Float32Array(60),
  volume:  new Float32Array(60),
  conf:    new Float32Array(60).fill(0.97),
  ptr: 0,
};

// Threat type -> display info
const THREAT_META = {
  neptune:    { label: 'NEPTUNE DOS', color: '#ff2244' },
  smurf:      { label: 'SMURF AMPLIF', color: '#ff6622' },
  teardrop:   { label: 'TEARDROP FRAG', color: '#ff4400' },
  pod:        { label: 'PING-OF-DEATH', color: '#ff2244' },
  portsweep:  { label: 'PORT SWEEP', color: '#ffaa00' },
  ipsweep:    { label: 'IP SWEEP', color: '#ffaa00' },
  land:       { label: 'LAND ATTACK', color: '#ff2244' },
  back:       { label: 'BACK EXPLOIT', color: '#ff6622' },
  default:    { label: 'ANOMALY', color: '#ff2244' },
};

/* ═══════════════════════════════════════════════
   § 2. UTILITY HELPERS
═══════════════════════════════════════════════ */
function djb2Hash(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) + h) + str.charCodeAt(i);
    h = h & 0x7fffffff;
  }
  return h;
}

function ipToNode(ip, total = 320) {
  return djb2Hash(String(ip)) % total;
}

function rnd(min, max) {
  return Math.random() * (max - min) + min;
}

function pad2(n) { return String(n).padStart(2, '0'); }

function nowTS() {
  const d = new Date();
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

/* ═══════════════════════════════════════════════
   § 3. CLOCK
═══════════════════════════════════════════════ */
const clockEl = document.getElementById('clock');
function tickClock() {
  clockEl.textContent = nowTS();
}
setInterval(tickClock, 1000);
tickClock();

/* ═══════════════════════════════════════════════
   § 4. CUSTOM CURSOR (GSAP)
═══════════════════════════════════════════════ */
const dot  = document.getElementById('cursor-dot');
const ring = document.getElementById('cursor-ring');
let ringX = 0, ringY = 0;
let dotX  = 0, dotY  = 0;

document.addEventListener('mousemove', (e) => {
  dotX = e.clientX; dotY = e.clientY;
  STATE.rawX = e.clientX; STATE.rawY = e.clientY;
  STATE.mouseX = (e.clientX / window.innerWidth)  * 2 - 1;
  STATE.mouseY = (e.clientY / window.innerHeight) * 2 - 1;

  gsap.to(dot, { x: dotX, y: dotY, duration: 0, overwrite: true });
});

// Ring lags behind with lerp in rAF
function animateCursor() {
  ringX += (dotX - ringX) * 0.12;
  ringY += (dotY - ringY) * 0.12;
  ring.style.transform = `translate(${ringX - 18}px, ${ringY - 18}px)`;
  requestAnimationFrame(animateCursor);
}
animateCursor();

/* ═══════════════════════════════════════════════
   § 5. MAGNETIC GLASS PANELS (GSAP 3D TILT)
═══════════════════════════════════════════════ */
function initMagneticPanels() {
  const panels = document.querySelectorAll('.glass');
  panels.forEach(p => {
    p.addEventListener('mousemove', (e) => {
      const r    = p.getBoundingClientRect();
      const cx   = r.left + r.width  / 2;
      const cy   = r.top  + r.height / 2;
      const dx   = (e.clientX - cx) / (r.width  / 2);
      const dy   = (e.clientY - cy) / (r.height / 2);
      const rotY =  dx * 5;
      const rotX = -dy * 5;
      gsap.to(p, {
        rotateX: rotX, rotateY: rotY,
        transformPerspective: 800,
        ease: 'power2.out',
        duration: 0.4,
        overwrite: true,
      });
    });
    p.addEventListener('mouseleave', () => {
      gsap.to(p, {
        rotateX: 0, rotateY: 0,
        ease: 'elastic.out(1,0.5)',
        duration: 0.8,
        overwrite: true,
      });
    });
  });
}

/* ═══════════════════════════════════════════════
   § 6. THREE.JS — PARTICLE NETWORK
═══════════════════════════════════════════════ */
let threeScene, threeCamera, threeRenderer;
let particlesMesh, edgeLines;
let particlePositions, particleColors;
const NODE_COUNT = 320;
const nodePositions = []; // Vec3 for each node

// Custom shader — handles glow, flare on GPU
const VERT_SHADER = `
  attribute float aSize;
  attribute vec3  aColor;
  attribute float aAlpha;

  varying vec3 vColor;
  varying float vAlpha;

  void main(){
    vColor = aColor;
    vAlpha = aAlpha;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * (300.0 / -mvPos.z);
    gl_Position  = projectionMatrix * mvPos;
  }
`;

const FRAG_SHADER = `
  varying vec3 vColor;
  varying float vAlpha;

  void main(){
    float d = length(gl_PointCoord - vec2(0.5));
    if(d > 0.5) discard;
    float glow = 1.0 - smoothstep(0.0, 0.5, d);
    glow = pow(glow, 1.6);
    gl_FragColor = vec4(vColor, glow * vAlpha);
  }
`;

// Track per-node flare state
const nodeFlare      = new Float32Array(NODE_COUNT).fill(0); // 0..1
const nodeFlareTimer = new Float32Array(NODE_COUNT).fill(0);

function initThree() {
  const canvas = document.getElementById('three-canvas');
  threeRenderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true });
  threeRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  threeRenderer.setSize(window.innerWidth, window.innerHeight);
  threeRenderer.setClearColor(0x000000, 0);

  threeScene  = new THREE.Scene();
  threeCamera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
  threeCamera.position.set(0, 0, 55);

  // ── BACKGROUND FOG ──
  threeScene.fog = new THREE.FogExp2(0x020508, 0.018);

  // ── BUILD NODES ──
  const positions  = new Float32Array(NODE_COUNT * 3);
  const colors     = new Float32Array(NODE_COUNT * 3);
  const sizes      = new Float32Array(NODE_COUNT);
  const alphas     = new Float32Array(NODE_COUNT);

  const baseColor  = new THREE.Color('#00b8c8');
  const thrColor   = new THREE.Color('#ff2244');

  for (let i = 0; i < NODE_COUNT; i++) {
    // Distribute on 3D sphere-ish cloud
    const theta = rnd(0, Math.PI * 2);
    const phi   = Math.acos(rnd(-1, 1));
    const r     = rnd(12, 42);
    const x = r * Math.sin(phi) * Math.cos(theta);
    const y = r * Math.sin(phi) * Math.sin(theta) * 0.6;
    const z = r * Math.cos(phi);

    positions[i*3]   = x;
    positions[i*3+1] = y;
    positions[i*3+2] = z;

    nodePositions.push(new THREE.Vector3(x, y, z));

    colors[i*3]   = baseColor.r;
    colors[i*3+1] = baseColor.g;
    colors[i*3+2] = baseColor.b;

    sizes[i]  = rnd(1.2, 2.8);
    alphas[i] = rnd(0.4, 0.85);
  }

  particlePositions = positions;
  particleColors    = colors;

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setAttribute('aColor',   new THREE.BufferAttribute(colors, 3));
  geom.setAttribute('aSize',    new THREE.BufferAttribute(sizes, 1));
  geom.setAttribute('aAlpha',   new THREE.BufferAttribute(alphas, 1));

  const mat = new THREE.ShaderMaterial({
    vertexShader:   VERT_SHADER,
    fragmentShader: FRAG_SHADER,
    transparent: true,
    depthWrite:  false,
    blending:    THREE.AdditiveBlending,
  });

  particlesMesh = new THREE.Points(geom, mat);
  threeScene.add(particlesMesh);

  // ── EDGE LINES (sparse, ~2 per node average) ──
  const edgeVerts = [];
  const edgeCols  = [];
  const edgeColor = new THREE.Color('#003a44');

  for (let i = 0; i < NODE_COUNT; i++) {
    // Connect to 1-3 nearest(ish) nodes — pick randomly to keep it sparse
    const numLinks = Math.floor(rnd(1, 3));
    for (let k = 0; k < numLinks; k++) {
      const j = Math.floor(rnd(0, NODE_COUNT));
      if (j === i) continue;
      const dist = nodePositions[i].distanceTo(nodePositions[j]);
      if (dist > 28) continue; // skip far pairs
      edgeVerts.push(
        nodePositions[i].x, nodePositions[i].y, nodePositions[i].z,
        nodePositions[j].x, nodePositions[j].y, nodePositions[j].z,
      );
      edgeCols.push(edgeColor.r, edgeColor.g, edgeColor.b, 0.4,
                    edgeColor.r, edgeColor.g, edgeColor.b, 0.4);
    }
  }

  const edgeGeom = new THREE.BufferGeometry();
  edgeGeom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(edgeVerts), 3));
  const edgeMat = new THREE.LineBasicMaterial({
    color: 0x003a44,
    transparent: true,
    opacity: 0.25,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  edgeLines = new THREE.LineSegments(edgeGeom, edgeMat);
  threeScene.add(edgeLines);

  window.addEventListener('resize', onResize);
  renderThree();
}

function onResize() {
  threeCamera.aspect = window.innerWidth / window.innerHeight;
  threeCamera.updateProjectionMatrix();
  threeRenderer.setSize(window.innerWidth, window.innerHeight);
}

let camShakeX = 0, camShakeY = 0, camShakeDecay = 0;
let t = 0;

function renderThree() {
  requestAnimationFrame(renderThree);
  t += 0.008;

  // Gentle orbit
  const camX = Math.sin(t * 0.18) * 4 + camShakeX;
  const camY = Math.cos(t * 0.11) * 2 + camShakeY;
  threeCamera.position.x += (camX - threeCamera.position.x) * 0.02;
  threeCamera.position.y += (camY - threeCamera.position.y) * 0.02;
  threeCamera.lookAt(0, 0, 0);

  // Camera shake decay
  if (camShakeDecay > 0) {
    camShakeX = (Math.random() - 0.5) * camShakeDecay * 3;
    camShakeY = (Math.random() - 0.5) * camShakeDecay * 3;
    camShakeDecay -= 0.04;
    if (camShakeDecay < 0) { camShakeDecay = 0; camShakeX = 0; camShakeY = 0; }
  }

  // Subtle mouse parallax on particle cloud
  particlesMesh.rotation.y = STATE.mouseX * 0.06 + t * 0.04;
  particlesMesh.rotation.x = STATE.mouseY * 0.04;
  edgeLines.rotation.y = particlesMesh.rotation.y;
  edgeLines.rotation.x = particlesMesh.rotation.x;

  // Update per-node flare
  const colAttr = particlesMesh.geometry.getAttribute('aColor');
  const base = new THREE.Color('#00b8c8');
  const hot  = new THREE.Color('#ff2244');
  const warm = new THREE.Color('#ff6622');

  for (let i = 0; i < NODE_COUNT; i++) {
    if (nodeFlare[i] > 0) {
      nodeFlare[i] -= 0.02;
      if (nodeFlare[i] < 0) nodeFlare[i] = 0;
      const c = base.clone().lerp(hot, Math.min(nodeFlare[i] * 1.5, 1));
      colAttr.setXYZ(i, c.r, c.g, c.b);
    } else {
      // Idle breath — very subtle colour drift
      const pulse = (Math.sin(t * 1.2 + i * 0.3) * 0.5 + 0.5) * 0.15;
      const c = base.clone().lerp(warm, pulse);
      colAttr.setXYZ(i, c.r, c.g, c.b);
    }
  }
  colAttr.needsUpdate = true;

  threeRenderer.render(threeScene, threeCamera);
}

/* ── FLARE A NODE ── */
function flareNode(idx) {
  if (idx < 0 || idx >= NODE_COUNT) return;
  nodeFlare[idx] = 1.0;

  // Project node to screen for threat ring placement
  const pos = nodePositions[idx].clone();
  pos.applyMatrix4(
    new THREE.Matrix4().multiplyMatrices(
      threeCamera.projectionMatrix,
      threeCamera.matrixWorldInverse
    )
  );
  // map NDC to screen
  const sx = ( pos.x * 0.5 + 0.5) * window.innerWidth;
  const sy = (-pos.y * 0.5 + 0.5) * window.innerHeight;

  const ring = document.getElementById('threat-ring');
  ring.style.left   = sx + 'px';
  ring.style.top    = sy + 'px';
  ring.style.width  = '60px';
  ring.style.height = '60px';
  ring.style.animation = 'none';
  void ring.offsetWidth;
  ring.style.animation = 'ring-expand 1.2s ease-out forwards';
}

/* ─ CAMERA SHAKE ─ */
function triggerCameraShake() {
  camShakeDecay = 1.0;
  // CSS shake on HUD
  const hud = document.getElementById('hud');
  hud.style.animation = 'none';
  void hud.offsetWidth;
  document.body.classList.add('shaking');
  setTimeout(() => document.body.classList.remove('shaking'), 600);
}

/* ═══════════════════════════════════════════════
   § 7. FFM HOLOGRAM CANVAS
═══════════════════════════════════════════════ */
const ffmCanvas = document.getElementById('ffm-canvas');
const ffmCtx    = ffmCanvas.getContext('2d');
// Use 56x56 internal, CSS upscales to 224x224
const FFM_SIZE = 56;

function renderFFM(features) {
  // Outer product: features[0..13] × features[0..13]
  // Map to 56×56 by tiling (56/14 = 4px per cell)
  const n   = 14;
  const cell = FFM_SIZE / n; // 4

  ffmCtx.clearRect(0, 0, FFM_SIZE, FFM_SIZE);

  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) {
      const val = features[row] * features[col]; // 0..1 range (assuming normalised)
      // Map to colour: dark cyan → hot white
      const v = Math.min(Math.abs(val), 1);

      // Thermal palette: 0=deep blue, 0.5=cyan, 0.8=white, 1.0=red-hot
      let r, g, b;
      if (v < 0.25) {
        r = 0; g = Math.round(v * 4 * 80); b = Math.round(100 + v * 4 * 155);
      } else if (v < 0.5) {
        const t2 = (v - 0.25) / 0.25;
        r = 0; g = Math.round(80 + t2 * 175); b = 255;
      } else if (v < 0.75) {
        const t3 = (v - 0.5) / 0.25;
        r = Math.round(t3 * 255); g = 255; b = Math.round(255 - t3 * 255);
      } else {
        const t4 = (v - 0.75) / 0.25;
        r = 255; g = Math.round(255 - t4 * 255); b = 0;
      }

      ffmCtx.fillStyle = `rgba(${r},${g},${b},0.92)`;
      ffmCtx.fillRect(col * cell, row * cell, cell, cell);
    }
  }

  // scanline overlay
  ffmCtx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let y = 0; y < FFM_SIZE; y += 2) {
    ffmCtx.fillRect(0, y, FFM_SIZE, 1);
  }
}

// Idle animation: slowly rotate placeholder features
let ffmIdleT = 0;
function idleFFM() {
  if (!STATE.isBooted) return;
  ffmIdleT += 0.03;
  const fake = Array.from({ length: 14 }, (_, i) =>
    (Math.sin(ffmIdleT + i * 0.55) * 0.5 + 0.5)
  );
  renderFFM(fake);
}
setInterval(idleFFM, 60);

/* ═══════════════════════════════════════════════
   § 8. SPARKLINE CHARTS
═══════════════════════════════════════════════ */
function drawSparkline(canvasId, buffer, color, fillColor) {
  const c   = document.getElementById(canvasId);
  if (!c) return;
  const ctx = c.getContext('2d');
  const W   = c.clientWidth;
  const H   = c.clientHeight;
  c.width  = W;
  c.height = H;

  const arr = Array.from(buffer);
  const max = Math.max(...arr, 0.001);
  const min = Math.min(...arr);
  const range = max - min || 1;

  ctx.clearRect(0, 0, W, H);

  // Grid lines
  ctx.strokeStyle = 'rgba(0,245,255,0.06)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 3; i++) {
    const y = Math.round((i / 3) * H);
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }

  // Fill
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, fillColor);
  grad.addColorStop(1, 'rgba(0,0,0,0)');

  ctx.beginPath();
  arr.forEach((v, i) => {
    const x = (i / (arr.length - 1)) * W;
    const y = H - ((v - min) / range) * H * 0.9 - H * 0.05;
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  });
  ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  // Line
  ctx.beginPath();
  arr.forEach((v, i) => {
    const x = (i / (arr.length - 1)) * W;
    const y = H - ((v - min) / range) * H * 0.9 - H * 0.05;
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  });
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.shadowColor = color;
  ctx.shadowBlur = 6;
  ctx.stroke();
}

function updateSparklines() {
  drawSparkline('spark-threat',  SPARK.threat, '#ff2244', 'rgba(255,34,68,0.15)');
  drawSparkline('spark-volume',  SPARK.volume, '#00f5ff', 'rgba(0,245,255,0.12)');
  drawSparkline('spark-conf',    SPARK.conf,   '#00ff88', 'rgba(0,255,136,0.12)');
}
setInterval(updateSparklines, 1000);

/* ═══════════════════════════════════════════════
   § 9. HUD PANEL DATA WIRING
═══════════════════════════════════════════════ */
function updateStats() {
  document.getElementById('stat-packets').textContent = STATE.packets.toLocaleString();
  document.getElementById('stat-threats').textContent = STATE.threats.toLocaleString();
  document.getElementById('node-status').textContent  =
    `${NODE_COUNT} NODES / ${STATE.hostileNodes.size} HOSTILE`;
  document.getElementById('alert-count').textContent  =
    `${STATE.alertCount} CRITICAL`;
  document.getElementById('feed-count').textContent   =
    `${STATE.feedCount} ENTRIES`;
}

function addFeedEntry(data) {
  const list  = document.getElementById('feed-list');
  const isThr = data.label !== 'benign';
  const item  = document.createElement('div');
  item.className = `feed-item ${isThr ? 'threat' : 'benign'}`;
  item.innerHTML = `
    <span class="feed-ip">${data.src_ip}</span>
    <span class="feed-time">${nowTS()}</span>
    <span class="feed-label ${isThr ? 'threat' : 'benign'}">${
      isThr ? (THREAT_META[data.label] || THREAT_META.default).label : 'BENIGN'
    }</span>
  `;
  list.prepend(item);
  STATE.feedCount++;
  // Cap list length
  while (list.children.length > 80) list.removeChild(list.lastChild);
}

function addAlertEntry(data) {
  const meta = THREAT_META[data.label] || THREAT_META.default;
  const list  = document.getElementById('alert-list');
  const item  = document.createElement('div');
  item.className = 'alert-item';
  item.innerHTML = `
    <div class="alert-head">⚠ ${meta.label}</div>
    <div class="alert-body">
      SRC: ${data.src_ip}<br>
      NODE: #${String(ipToNode(data.src_ip)).padStart(3,'0')}<br>
      TS: ${nowTS()}
    </div>
  `;
  list.prepend(item);
  STATE.alertCount++;
  while (list.children.length > 40) list.removeChild(list.lastChild);
}

/* ═══════════════════════════════════════════════
   § 10. THREAT TOAST
═══════════════════════════════════════════════ */
let toastTimer = null;

function showThreatToast(data) {
  const meta   = THREAT_META[data.label] || THREAT_META.default;
  const nodeId = ipToNode(data.src_ip);

  document.getElementById('threat-toast-type').textContent =
    `⚠ ${meta.label} DETECTED`;
  document.getElementById('threat-toast-ip').textContent =
    `SRC: ${data.src_ip}`;
  document.getElementById('threat-toast-node').textContent =
    `NODE #${String(nodeId).padStart(3,'0')} COMPROMISED`;

  const toast = document.getElementById('threat-toast');
  toast.classList.add('show');
  document.body.classList.add('threat-active');

  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove('show');
    if (!STATE.hostileNodes.size) document.body.classList.remove('threat-active');
  }, 3500);
}

/* ═══════════════════════════════════════════════
   § 11. MAIN PACKET PROCESSOR
═══════════════════════════════════════════════ */
function processPacket(data) {
  STATE.packets++;
  const isThreat = data.label && data.label !== 'benign';

  addFeedEntry(data);

  if (isThreat) {
    STATE.threats++;
    const nodeIdx = ipToNode(data.src_ip);
    STATE.hostileNodes.add(nodeIdx);

    flareNode(nodeIdx);
    triggerCameraShake();
    showThreatToast(data);
    addAlertEntry(data);

    // Glitch title
    const title = document.getElementById('topbar-title');
    title.classList.remove('glitch');
    void title.offsetWidth;
    title.classList.add('glitch');
    setTimeout(() => title.classList.remove('glitch'), 500);

    // Clear hostile after 8s
    setTimeout(() => {
      STATE.hostileNodes.delete(nodeIdx);
      if (!STATE.hostileNodes.size) document.body.classList.remove('threat-active');
    }, 8000);
  }

  if (data.feature_preview && data.feature_preview.length >= 14) {
    renderFFM(data.feature_preview.slice(0, 14));
  }

  // Update sparklines
  const ptr = SPARK.ptr % 60;
  if (isThreat) SPARK.threat[ptr] = (SPARK.threat[(ptr + 59) % 60] || 0) + 1;
  else          SPARK.threat[ptr]  = SPARK.threat[(ptr + 59) % 60] * 0.9;
  SPARK.volume[ptr] = STATE.packets / 20;
  SPARK.conf[ptr]   = 0.92 + Math.random() * 0.07;
  SPARK.ptr++;

  updateStats();
}

/* ═══════════════════════════════════════════════
   § 12. WEBSOCKET CONNECTION
═══════════════════════════════════════════════ */
function connectWebSocket() {
  const ws = new WebSocket('ws://localhost:8000/ws');

  ws.onopen = () => {
    STATE.wsConnected = true;
    console.log('[CORTEX] WebSocket connected');
  };

  ws.onmessage = (e) => {
    try {
      const data = JSON.parse(e.data);
      processPacket(data);
    } catch(err) {
      console.warn('[CORTEX] Bad WS payload:', err);
    }
  };

  ws.onclose = () => {
    STATE.wsConnected = false;
    console.warn('[CORTEX] WS closed — retrying in 3s...');
    setTimeout(connectWebSocket, 3000);
  };

  ws.onerror = () => {
    console.warn('[CORTEX] WS error — falling back to simulation');
    ws.close();
  };
}

/* ═══════════════════════════════════════════════
   § 13. DEMO SIMULATION (runs when WS not available)
═══════════════════════════════════════════════ */
const ATTACK_TYPES = ['neptune','smurf','teardrop','pod','portsweep','ipsweep','back'];
const IP_POOL = [
  '192.168.1.', '10.0.0.', '172.16.0.', '203.88.', '45.33.', '198.51.', '8.8.'
];

function randomIP() {
  return IP_POOL[Math.floor(Math.random() * IP_POOL.length)] +
         Math.floor(Math.random() * 254 + 1);
}

function randomFeatures() {
  return Array.from({ length: 14 }, () => Math.random());
}

function runSimulation() {
  // Benign packet every 250-500ms
  const benignInterval = setInterval(() => {
    if (STATE.wsConnected) { clearInterval(benignInterval); return; }
    processPacket({
      src_ip: randomIP(),
      label: 'benign',
      feature_preview: randomFeatures(),
    });
  }, rnd(250, 500));

  // Threat every 4-9s
  const threatInterval = setInterval(() => {
    if (STATE.wsConnected) { clearInterval(threatInterval); return; }
    const label = ATTACK_TYPES[Math.floor(Math.random() * ATTACK_TYPES.length)];
    processPacket({
      src_ip: randomIP(),
      label,
      feature_preview: randomFeatures().map(v => Math.min(v + Math.random() * 0.5, 1)),
    });
  }, rnd(4000, 9000));

  // PPS badge
  let lastPkts = 0;
  setInterval(() => {
    const pps = STATE.packets - lastPkts;
    lastPkts  = STATE.packets;
    document.getElementById('pps-badge').textContent = `${pps} PKT/S`;
  }, 1000);
}

/* ═══════════════════════════════════════════════
   § 14. BOOT SEQUENCE
═══════════════════════════════════════════════ */
const BOOT_MESSAGES = [
  'LOADING NEURAL CORTEX ENGINE...',
  'COMPILING GLSL SHADER PROGRAMS...',
  'SPAWNING 320-NODE TOPOLOGY...',
  'LINKING AI INFERENCE PIPELINE...',
  'CALIBRATING FFM HOLOGRAM MATRIX...',
  'ESTABLISHING FIREHOSE STREAM...',
  'ARMING THREAT DETECTION MODULES...',
  'CORTEX ONLINE — MONITORING INITIATED',
];

function bootSequence() {
  const bar    = document.getElementById('boot-bar');
  const logEl  = document.getElementById('boot-log');
  const logo   = document.getElementById('boot-logo');
  let progress = 0;
  let msgIdx   = 0;

  // Glitch the logo text first
  const LOGO_TEXT = 'CORTEX';
  const GLITCH_CHARS = '!@#$%^&*<>?';
  let glitchCount = 0;

  const glitchInterval = setInterval(() => {
    if (glitchCount++ < 8) {
      logo.textContent = LOGO_TEXT.split('').map(c =>
        Math.random() < 0.4 ? GLITCH_CHARS[Math.floor(Math.random() * GLITCH_CHARS.length)] : c
      ).join('');
    } else {
      logo.textContent = LOGO_TEXT;
      clearInterval(glitchInterval);
    }
  }, 80);

  // Boot progress
  const bootInterval = setInterval(() => {
    progress += rnd(6, 14);
    if (progress > 100) progress = 100;
    bar.style.width = progress + '%';

    if (msgIdx < BOOT_MESSAGES.length) {
      logEl.textContent = BOOT_MESSAGES[msgIdx++];
    }

    if (progress >= 100) {
      clearInterval(bootInterval);
      setTimeout(launchHUD, 400);
    }
  }, 160);
}

function launchHUD() {
  const boot     = document.getElementById('boot');
  const canvas   = document.getElementById('three-canvas');
  const hud      = document.getElementById('hud');

  // Init Three BEFORE revealing canvas
  initThree();

  // Fade out boot
  gsap.to(boot, {
    opacity: 0, duration: 1, ease: 'power2.inOut',
    onComplete: () => { boot.style.display = 'none'; }
  });

  // Fade in canvas + hud
  setTimeout(() => {
    canvas.classList.add('visible');
    hud.classList.add('visible');
    STATE.isBooted = true;
    initMagneticPanels();
  }, 500);

  // Try WS, fall back to simulation
  setTimeout(() => {
    connectWebSocket();
    setTimeout(() => {
      if (!STATE.wsConnected) runSimulation();
    }, 2000);
  }, 800);
}

/* ═══════════════════════════════════════════════
   § 15. KICK OFF
═══════════════════════════════════════════════ */
window.addEventListener('DOMContentLoaded', () => {
  // Small delay for fonts to load
  setTimeout(bootSequence, 300);
});

/* ── EXPOSE for manual testing in DevTools ── */
window.CORTEX = {
  processPacket,
  flareNode,
  triggerCameraShake,
  STATE,
  SPARK,
};