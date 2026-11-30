/**
 * PROJECT CORTEX — app.js (Active Theory & Igloo.inc Visual Upgrade)
 * Full 3D Scroll-Interactive Neural Threat Intelligence Command Center
 * Features Real-Time Threat Knowledge Graph (Cyan/Red/Mint Color Scheme)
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
  rawX: window.innerWidth / 2,
  rawY: window.innerHeight / 2,
  wsConnected: false,
  scrollProgress: 0,
};

// Sparkline ring buffers (60 samples)
const SPARK = {
  threat:  new Float32Array(60),
  volume:  new Float32Array(60),
  conf:    new Float32Array(60).fill(0.97),
  ptr: 0,
};

// Threat type -> display info (Aligned 100% with CSE-CIC-IDS2018 5 Classes)
const THREAT_META = {
  dos:         { label: 'DOS / DDOS FLOOD', color: '#ff2244' },
  bruteforce:  { label: 'BRUTE FORCE (SSH/FTP)', color: '#ffaa00' },
  botnet:      { label: 'BOTNET C2 INFILTRATION', color: '#aa00ff' },
  webattack:   { label: 'WEB EXPLOIT / SQLi', color: '#ff6622' },
  benign:      { label: 'BENIGN / NORMAL', color: '#00ff88' },
  neptune:     { label: 'DOS / DDOS FLOOD', color: '#ff2244' },
  portsweep:   { label: 'BRUTE FORCE (SSH/FTP)', color: '#ffaa00' },
  smurf:       { label: 'DOS / DDOS FLOOD', color: '#ff2244' },
  teardrop:    { label: 'DOS / DDOS FLOOD', color: '#ff2244' },
  pod:         { label: 'DOS / DDOS FLOOD', color: '#ff2244' },
  default:     { label: 'DOS / DDOS FLOOD', color: '#ff2244' },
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
   § 3. CLOCK, PURE RADIUS TEXT GLOW & SCRAMBLE DECODER
═══════════════════════════════════════════════ */
const clockEl = document.getElementById('clock');
function tickClock() {
  if (clockEl) clockEl.textContent = nowTS();
}
setInterval(tickClock, 1000);
tickClock();

// Pure Text Radius Glow
function initRadiusTextGlow() {
  const subtitle = document.getElementById('hero-subtitle');
  if (!subtitle) return;

  const rawText = subtitle.textContent.trim();
  const words = rawText.split(' ');
  subtitle.innerHTML = words.map(w => `<span class="glow-word">${w}</span>`).join(' ');

  const spans = subtitle.querySelectorAll('.glow-word');

  subtitle.addEventListener('mousemove', (e) => {
    const mx = e.clientX;
    const my = e.clientY;
    const radius = 95;

    spans.forEach(span => {
      const rect = span.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dist = Math.hypot(mx - cx, my - cy);

      if (dist < radius) {
        const factor = 1 - dist / radius;
        span.style.color = '#00f5ff';
        span.style.textShadow = `0 0 ${12 * factor}px #00f5ff, 0 0 ${26 * factor}px rgba(0, 245, 255, 0.85)`;
      } else {
        span.style.color = '';
        span.style.textShadow = '';
      }
    });
  });

  subtitle.addEventListener('mouseleave', () => {
    spans.forEach(span => {
      span.style.color = '';
      span.style.textShadow = '';
    });
  });
}

// Cyber Hacker Scramble Decoder Text Effect
class ScrambleTextDecoder {
  constructor(element) {
    this.element = element;
    this.originalText = element.textContent.trim();
    this.chars = '!@#$%^&*<>?/~░▒▓█01XYZ';
    this.isDecoding = false;
  }

  trigger() {
    if (this.isDecoding) return;
    this.isDecoding = true;

    const spans = this.element.querySelectorAll('.glow-word');
    if (spans.length > 0) {
      spans.forEach(span => {
        const wordText = span.textContent;
        let iteration = 0;
        const len = wordText.length;
        const interval = setInterval(() => {
          span.textContent = wordText
            .split('')
            .map((char, idx) => {
              if (idx < iteration) return wordText[idx];
              return this.chars[Math.floor(Math.random() * this.chars.length)];
            })
            .join('');

          iteration += 0.8;
          if (iteration >= len) {
            clearInterval(interval);
            span.textContent = wordText;
            this.isDecoding = false;
          }
        }, 30);
      });
    } else {
      const length = this.originalText.length;
      let iteration = 0;
      const interval = setInterval(() => {
        this.element.textContent = this.originalText
          .split('')
          .map((char, index) => {
            if (char === ' ' || char === '\n') return char;
            if (index < iteration) return this.originalText[index];
            return this.chars[Math.floor(Math.random() * this.chars.length)];
          })
          .join('');

        iteration += 1.8;
        if (iteration >= length) {
          clearInterval(interval);
          this.element.textContent = this.originalText;
          this.isDecoding = false;
        }
      }, 28);
    }
  }
}

function initScrambleObserver() {
  const targets = document.querySelectorAll('[data-scramble]');
  const decoders = new Map();

  targets.forEach(el => {
    decoders.set(el, new ScrambleTextDecoder(el));
  });

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const decoder = decoders.get(entry.target);
        if (decoder) decoder.trigger();
      }
    });
  }, { threshold: 0.2 });

  targets.forEach(el => observer.observe(el));
}

// Scroll Progress Tracker & Active Nav Link Highlight
window.addEventListener('scroll', () => {
  const totalScroll = document.documentElement.scrollHeight - window.innerHeight;
  if (totalScroll > 0) {
    STATE.scrollProgress = Math.min(Math.max(window.scrollY / totalScroll, 0), 1);
  }

  const sections = document.querySelectorAll('.scroll-section');
  const navLinks = document.querySelectorAll('.topbar-nav a');
  let currentSecId = '';

  sections.forEach(sec => {
    const top = sec.offsetTop - 120;
    const height = sec.offsetHeight;
    if (window.scrollY >= top && window.scrollY < top + height) {
      currentSecId = sec.getAttribute('id');
    }
  });

  navLinks.forEach(link => {
    link.classList.remove('active');
    if (link.getAttribute('href') === `#${currentSecId}`) {
      link.classList.add('active');
    }
  });
});

/* ═══════════════════════════════════════════════
   § 4. ULTRA-SNAPPY HARDWARE-SYNCED CUSTOM CURSOR
═══════════════════════════════════════════════ */
const dot  = document.getElementById('cursor-dot');
const ring = document.getElementById('cursor-ring');
let ringX = window.innerWidth / 2;
let ringY = window.innerHeight / 2;
let dotX  = window.innerWidth / 2;
let dotY  = window.innerHeight / 2;

document.addEventListener('mousemove', (e) => {
  dotX = e.clientX; dotY = e.clientY;
  STATE.rawX = e.clientX; STATE.rawY = e.clientY;
  STATE.mouseX = (e.clientX / window.innerWidth)  * 2 - 1;
  STATE.mouseY = (e.clientY / window.innerHeight) * 2 - 1;

  if (dot) {
    dot.style.transform = `translate(${dotX}px, ${dotY}px)`;
  }
}, { passive: true });

function animateCursor() {
  ringX += (dotX - ringX) * 0.58;
  ringY += (dotY - ringY) * 0.58;
  if (ring) {
    ring.style.transform = `translate(${ringX - 19}px, ${ringY - 19}px)`;
  }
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
      const rotY =  dx * 6;
      const rotX = -dy * 6;
      gsap.to(p, {
        rotateX: rotX, rotateY: rotY,
        transformPerspective: 900,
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
   § 6. THREE.JS — LARGE MORPHING & PARTICLE TEXT SYSTEM
═══════════════════════════════════════════════ */
let threeScene, threeCamera, threeRenderer;
let particlesMesh, dustMesh, edgeLines;
let particlePositions, particleColors;
const PARTICLE_COUNT = 5200;
const DUST_COUNT     = 1200;
const nodeCurrentPositions = [];
const nodeTargetPositions  = [];

// Shape Target Arrays
let shapeText    = [];
let shapeSphere  = [];
let shapeTunnel  = [];
let shapeMesh    = [];
let shapeGrid    = [];
let shapeVortex  = [];

// Generate Large 3D Particle Text for "PROJECT CORTEX"
function generateTextParticlePositions(text, count) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  canvas.width = 1600;
  canvas.height = 300;
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 135px Orbitron, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 800, 150);

  const imgData = ctx.getImageData(0, 0, 1600, 300);
  const pixels = imgData.data;
  const coords = [];

  for (let y = 0; y < 300; y += 2) {
    for (let x = 0; x < 1600; x += 2) {
      const alpha = pixels[(y * 1600 + x) * 4 + 3];
      if (alpha > 128) {
        const posX = (x / 1600 - 0.5) * 86;
        const posY = -(y / 300 - 0.5) * 22 + 1.8;
        coords.push(new THREE.Vector3(posX, posY, (Math.random() - 0.5) * 1.5));
      }
    }
  }

  const result = [];
  for (let i = 0; i < count; i++) {
    const pt = coords[Math.floor(Math.random() * coords.length)] || new THREE.Vector3(0,0,0);
    result.push(new THREE.Vector3(
      pt.x + (Math.random() - 0.5) * 0.15,
      pt.y + (Math.random() - 0.5) * 0.15,
      pt.z + (Math.random() - 0.5) * 0.15
    ));
  }
  return result;
}

function generateShapes() {
  shapeText   = generateTextParticlePositions('PROJECT CORTEX', PARTICLE_COUNT);
  shapeSphere = [];
  shapeTunnel = [];
  shapeMesh   = [];
  shapeGrid   = [];
  shapeVortex = [];

  const goldenRatio = (1 + Math.sqrt(5)) / 2;

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    // 1. SPHERE
    const theta = 2 * Math.PI * i / goldenRatio;
    const phi   = Math.acos(1 - 2 * (i + 0.5) / PARTICLE_COUNT);
    const rS    = 28 * (0.85 + Math.random() * 0.3);
    shapeSphere.push(new THREE.Vector3(
      rS * Math.sin(phi) * Math.cos(theta),
      rS * Math.sin(phi) * Math.sin(theta) * 0.7,
      rS * Math.cos(phi)
    ));

    // 2. CYBER TUNNEL
    const tAngle = (i / PARTICLE_COUNT) * Math.PI * 16;
    const tR     = 20 + (Math.random() - 0.5) * 4;
    const tZ     = (i / PARTICLE_COUNT - 0.5) * 85;
    shapeTunnel.push(new THREE.Vector3(
      Math.cos(tAngle) * tR,
      Math.sin(tAngle) * tR,
      tZ
    ));

    // 3. TOPOLOGY MESH
    const mR = 30 + (Math.random() - 0.5) * 8;
    const mTheta = rnd(0, Math.PI * 2);
    const mPhi   = Math.acos(rnd(-1, 1));
    shapeMesh.push(new THREE.Vector3(
      mR * Math.sin(mPhi) * Math.cos(mTheta),
      mR * Math.sin(mPhi) * Math.sin(mTheta) * 0.5,
      mR * Math.cos(mPhi)
    ));

    // 4. PLANAR GRID
    const gCols = 80;
    const gCol  = i % gCols;
    const gRow  = Math.floor(i / gCols);
    const gX    = (gCol / gCols - 0.5) * 75;
    const gZ    = (gRow / (PARTICLE_COUNT / gCols) - 0.5) * 45;
    const gY    = Math.sin(gX * 0.2) * Math.cos(gZ * 0.2) * 4;
    shapeGrid.push(new THREE.Vector3(gX, gY, gZ));

    // 5. VORTEX
    const vArm = i % 4;
    const vDist = Math.pow(i / PARTICLE_COUNT, 0.7) * 40;
    const vAngle = vArm * (Math.PI / 2) + vDist * 0.25;
    shapeVortex.push(new THREE.Vector3(
      Math.cos(vAngle) * vDist,
      (Math.random() - 0.5) * 6,
      Math.sin(vAngle) * vDist
    ));
  }
}

// Custom GLSL Shaders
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
    gl_PointSize = aSize * (120.0 / -mvPos.z);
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
    glow = pow(glow, 2.0);
    gl_FragColor = vec4(vColor * 1.3, glow * vAlpha);
  }
`;

const nodeFlare = new Float32Array(PARTICLE_COUNT).fill(0);

function initThree() {
  const canvas = document.getElementById('three-canvas');
  if (!canvas) return;

  generateShapes();

  threeRenderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true });
  threeRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  threeRenderer.setSize(window.innerWidth, window.innerHeight);
  threeRenderer.setClearColor(0x020408, 0);

  threeScene  = new THREE.Scene();
  threeCamera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
  threeCamera.position.set(0, 0, 50);

  threeScene.fog = new THREE.FogExp2(0x020408, 0.015);

  const positions  = new Float32Array(PARTICLE_COUNT * 3);
  const colors     = new Float32Array(PARTICLE_COUNT * 3);
  const sizes      = new Float32Array(PARTICLE_COUNT);
  const alphas     = new Float32Array(PARTICLE_COUNT);

  const colorBlue   = new THREE.Color('#00d4ff');
  const colorPurple = new THREE.Color('#8b5cf6');

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const pt = shapeText[i].clone();
    nodeCurrentPositions.push(pt.clone());
    nodeTargetPositions.push(pt.clone());

    positions[i*3]   = pt.x;
    positions[i*3+1] = pt.y;
    positions[i*3+2] = pt.z;

    const tCol = i / PARTICLE_COUNT;
    const c = colorBlue.clone().lerp(colorPurple, tCol);
    colors[i*3]   = c.r;
    colors[i*3+1] = c.g;
    colors[i*3+2] = c.b;

    sizes[i]  = rnd(1.1, 1.9);
    alphas[i] = rnd(0.5, 0.95);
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
    blending:    THREE.NormalBlending,
  });

  particlesMesh = new THREE.Points(geom, mat);
  threeScene.add(particlesMesh);

  // AMBIENT CYBER DUST
  const dustPos = new Float32Array(DUST_COUNT * 3);
  const dustCol = new Float32Array(DUST_COUNT * 3);
  const dustSiz = new Float32Array(DUST_COUNT);
  const dustAlp = new Float32Array(DUST_COUNT);

  for (let i = 0; i < DUST_COUNT; i++) {
    dustPos[i*3]   = (Math.random() - 0.5) * 120;
    dustPos[i*3+1] = (Math.random() - 0.5) * 120;
    dustPos[i*3+2] = (Math.random() - 0.5) * 120;

    dustCol[i*3]   = 0.0;
    dustCol[i*3+1] = 0.8;
    dustCol[i*3+2] = 1.0;

    dustSiz[i] = rnd(0.6, 1.2);
    dustAlp[i] = rnd(0.15, 0.45);
  }

  const dustGeom = new THREE.BufferGeometry();
  dustGeom.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  dustGeom.setAttribute('aColor',   new THREE.BufferAttribute(dustCol, 3));
  dustGeom.setAttribute('aSize',    new THREE.BufferAttribute(dustSiz, 1));
  dustGeom.setAttribute('aAlpha',   new THREE.BufferAttribute(dustAlp, 1));

  dustMesh = new THREE.Points(dustGeom, mat);
  threeScene.add(dustMesh);

  rebuildEdgeLines();

  window.addEventListener('resize', onResize);
  renderThree();
}

function rebuildEdgeLines() {
  if (edgeLines) threeScene.remove(edgeLines);

  const edgeVerts = [];
  const edgeCount = 140;

  for (let i = 0; i < edgeCount; i++) {
    const idx1 = Math.floor(Math.random() * PARTICLE_COUNT);
    const idx2 = Math.floor(Math.random() * PARTICLE_COUNT);
    const p1 = nodeCurrentPositions[idx1];
    const p2 = nodeCurrentPositions[idx2];
    if (p1 && p2 && p1.distanceTo(p2) < 14) {
      edgeVerts.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
    }
  }

  const edgeGeom = new THREE.BufferGeometry();
  edgeGeom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(edgeVerts), 3));
  const edgeMat = new THREE.LineBasicMaterial({
    color: 0x003a44,
    transparent: true,
    opacity: 0.18,
    blending: THREE.NormalBlending,
    depthWrite: false,
  });
  edgeLines = new THREE.LineSegments(edgeGeom, edgeMat);
  threeScene.add(edgeLines);
}

function onResize() {
  if (!threeCamera || !threeRenderer) return;
  threeCamera.aspect = window.innerWidth / window.innerHeight;
  threeCamera.updateProjectionMatrix();
  threeRenderer.setSize(window.innerWidth, window.innerHeight);
}

let camShakeX = 0, camShakeY = 0, camShakeDecay = 0;
let t = 0;

function renderThree() {
  requestAnimationFrame(renderThree);
  t += 0.008;

  const sp = STATE.scrollProgress; // 0..1

  // Precise Zero-Offset Mouse Unprojection
  const mouseNDC = new THREE.Vector3(
    (STATE.rawX / window.innerWidth) * 2 - 1,
    -(STATE.rawY / window.innerHeight) * 2 + 1,
    0.5
  );
  mouseNDC.unproject(threeCamera);
  const dir = mouseNDC.sub(threeCamera.position).normalize();
  const distToZ0 = -threeCamera.position.z / dir.z;
  const cursorWorldPos = threeCamera.position.clone().add(dir.multiplyScalar(distToZ0));

  // Morph targets & Liquid Ink-in-Water Diffusion Scatter:
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    let targetVec = shapeText[i].clone();

    if (sp < 0.20) {
      const lerpT = sp / 0.20;
      targetVec = shapeText[i].clone().lerp(shapeSphere[i], lerpT);
    } else if (sp < 0.40) {
      const lerpT = (sp - 0.20) / 0.20;
      targetVec = shapeSphere[i].clone().lerp(shapeTunnel[i], lerpT);
    } else if (sp < 0.60) {
      const lerpT = (sp - 0.40) / 0.20;
      targetVec = shapeTunnel[i].clone().lerp(shapeMesh[i], lerpT);
    } else if (sp < 0.80) {
      const lerpT = (sp - 0.60) / 0.20;
      targetVec = shapeMesh[i].clone().lerp(shapeGrid[i], lerpT);
    } else {
      const lerpT = (sp - 0.80) / 0.20;
      targetVec = shapeGrid[i].clone().lerp(shapeVortex[i], lerpT);
    }

    // Liquid Ink-in-Water Diffusion
    if (sp < 0.25) {
      const dist = nodeCurrentPositions[i].distanceTo(cursorWorldPos);
      const maxRadius = 10.5;
      if (dist < maxRadius) {
        const factor = Math.pow(1.0 - dist / maxRadius, 1.3);

        const inkSwirlX = Math.sin(nodeCurrentPositions[i].y * 0.35 + t * 4.0) * 16.0 * factor;
        const inkSwirlY = Math.cos(nodeCurrentPositions[i].x * 0.35 + t * 3.5) * 16.0 * factor;
        const inkSwirlZ = Math.sin((nodeCurrentPositions[i].x + nodeCurrentPositions[i].y) * 0.25) * 22.0 * factor;

        const rndDropX = (Math.random() - 0.5) * 18.0 * factor;
        const rndDropY = (Math.random() - 0.5) * 18.0 * factor;
        const rndDropZ = (Math.random() - 0.5) * 24.0 * factor;

        const pushDir = nodeCurrentPositions[i].clone().sub(cursorWorldPos).normalize();
        if (pushDir.length() === 0) pushDir.set(0, 1, 0);

        const fluidVelocity = pushDir.multiplyScalar(factor * 26.0)
          .add(new THREE.Vector3(inkSwirlX + rndDropX, inkSwirlY + rndDropY, inkSwirlZ + rndDropZ));

        targetVec.add(fluidVelocity);
      }
    }

    nodeCurrentPositions[i].lerp(targetVec, 0.095);

    particlePositions[i*3]   = nodeCurrentPositions[i].x;
    particlePositions[i*3+1] = nodeCurrentPositions[i].y;
    particlePositions[i*3+2] = nodeCurrentPositions[i].z;
  }
  particlesMesh.geometry.getAttribute('position').needsUpdate = true;

  // Camera Movement & Stationary Lock for Particle Text Section
  const camTargetZ = 50 - sp * 15;
  const driftX = sp < 0.18 ? 0 : Math.sin(t * 0.12) * 2;
  const driftY = sp < 0.18 ? 0 : Math.cos(t * 0.08) * 1.2;
  const camX = driftX + STATE.mouseX * 0.6 + camShakeX;
  const camY = driftY + STATE.mouseY * 0.6 + camShakeY;
  threeCamera.position.x += (camX - threeCamera.position.x) * 0.04;
  threeCamera.position.y += (camY - threeCamera.position.y) * 0.04;
  threeCamera.position.z += (camTargetZ - threeCamera.position.z) * 0.04;
  threeCamera.lookAt(0, 0, 0);

  // Lock Y-rotation flat for particle text in Hero section
  if (sp < 0.18) {
    particlesMesh.rotation.y = 0;
  } else {
    const rotT = (sp - 0.18) / 0.82;
    particlesMesh.rotation.y = t * 0.02 + rotT * Math.PI * 0.5;
  }

  dustMesh.rotation.y = -t * 0.02;

  const colAttr = particlesMesh.geometry.getAttribute('aColor');
  const base = new THREE.Color('#00b8c8');
  const hot  = new THREE.Color('#ff2244');
  const warm = new THREE.Color('#ffaa00');

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    if (nodeFlare[i] > 0) {
      nodeFlare[i] -= 0.02;
      if (nodeFlare[i] < 0) nodeFlare[i] = 0;
      const c = base.clone().lerp(hot, Math.min(nodeFlare[i] * 1.5, 1));
      colAttr.setXYZ(i, c.r, c.g, c.b);
    } else {
      const pulse = (Math.sin(t * 1.5 + i * 0.3) * 0.5 + 0.5) * 0.18;
      const c = base.clone().lerp(warm, pulse);
      colAttr.setXYZ(i, c.r, c.g, c.b);
    }
  }
  colAttr.needsUpdate = true;

  threeRenderer.render(threeScene, threeCamera);
}

function flareNode(idx) {
  const pIdx = idx % PARTICLE_COUNT;
  nodeFlare[pIdx] = 1.0;

  if (!nodeCurrentPositions[pIdx] || !threeCamera) return;

  const pos = nodeCurrentPositions[pIdx].clone();
  pos.applyMatrix4(
    new THREE.Matrix4().multiplyMatrices(
      threeCamera.projectionMatrix,
      threeCamera.matrixWorldInverse
    )
  );

  const sx = ( pos.x * 0.5 + 0.5) * window.innerWidth;
  const sy = (-pos.y * 0.5 + 0.5) * window.innerHeight;

  const ring = document.getElementById('threat-ring');
  if (ring) {
    ring.style.left   = sx + 'px';
    ring.style.top    = sy + 'px';
    ring.style.width  = '60px';
    ring.style.height = '60px';
    ring.style.animation = 'none';
    void ring.offsetWidth;
    ring.style.animation = 'ring-expand 1.2s ease-out forwards';
  }
}

function triggerCameraShake() {
  camShakeDecay = 1.0;
  const sc = document.getElementById('scroll-container');
  if (sc) {
    sc.style.animation = 'none';
    void sc.offsetWidth;
    document.body.classList.add('shaking');
    setTimeout(() => document.body.classList.remove('shaking'), 600);
  }
}

/* ═══════════════════════════════════════════════
   § 7. REAL THREAT DATA KNOWLEDGE GRAPH ENGINE (CYAN/RED/MINT COLOR THEME)
═══════════════════════════════════════════════ */
class KnowledgeGraphEngine {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    if (!this.canvas) return;
    this.ctx = this.canvas.getContext('2d');
    this.nodes = [];
    this.edges = [];
    this.hoveredNode = null;
    this.t = 0;

    this.initCanvasSize();
    this.seedCortexGraph();
    this.bindEvents();
    this.animate = this.animate.bind(this);
    requestAnimationFrame(this.animate);
  }

  initCanvasSize() {
    const parent = this.canvas.parentElement;
    this.width = parent ? parent.clientWidth : 800;
    this.height = parent ? parent.clientHeight - 40 : 440;
    this.canvas.width = this.width;
    this.canvas.height = this.height;
  }

  seedCortexGraph() {
    this.nodes = [];
    this.edges = [];

    // Real CORTEX System Core Hubs (Electric Cyan / Mint Green theme)
    const coreHubs = [
      { id: 'CORE_MAIN', label: 'CORTEX CORE', ip: '10.0.0.1', type: 'core', risk: 'SAFE', color: '#00f5ff', radius: 15, isHub: true },
      { id: 'CORE_AI', label: 'NEURAL AI MODEL', ip: '10.0.0.2', type: 'core', risk: 'SAFE', color: '#00f5ff', radius: 13, isHub: true },
      { id: 'CORE_SNIFF', label: 'SNIFFER ENGINE', ip: '10.0.0.3', type: 'core', risk: 'SAFE', color: '#00b8c8', radius: 12, isHub: true },
      { id: 'CORE_VDB', label: 'VECTOR DB', ip: '10.0.0.4', type: 'core', risk: 'SAFE', color: '#00b8c8', radius: 11, isHub: true },
      { id: 'CORE_GW', label: 'EDGE GATEWAY', ip: '192.168.1.1', type: 'core', risk: 'SAFE', color: '#00ff88', radius: 11, isHub: true },
    ];

    const cx = this.width / 2;
    const cy = this.height / 2;

    coreHubs.forEach((h, idx) => {
      const angle = (idx / coreHubs.length) * Math.PI * 2;
      const r = 85;
      this.nodes.push({
        ...h,
        x: cx + Math.cos(angle) * r,
        y: cy + Math.sin(angle) * r,
        vx: 0, vy: 0,
        connections: [],
      });
    });

    for (let i = 1; i < this.nodes.length; i++) {
      this.addEdge(this.nodes[0], this.nodes[i]);
    }

    this.updateMetrics();
  }

  addEdge(source, target) {
    if (!source || !target || source === target) return;
    const exists = this.edges.some(e =>
      (e.source === source && e.target === target) ||
      (e.source === target && e.target === source)
    );
    if (!exists) {
      this.edges.push({ source, target });
      source.connections.push(target);
      target.connections.push(source);
    }
  }

  // Populate graph dynamically using real detected threat & telemetry packets
  addDynamicNode(data) {
    const isThreat = data.label && data.label !== 'benign';
    const meta = isThreat ? (THREAT_META[data.label] || THREAT_META.default) : null;
    const cx = this.width / 2;
    const cy = this.height / 2;

    const angle = Math.random() * Math.PI * 2;
    const spawnDist = rnd(50, 170);

    const newNode = {
      id: `NODE_${this.nodes.length + 1}`,
      label: isThreat ? meta.label : `HOST_${data.src_ip}`,
      ip: data.src_ip,
      type: isThreat ? 'threat' : 'client',
      risk: isThreat ? 'CRITICAL' : 'BENIGN',
      color: isThreat ? '#ff2244' : '#00ff88', // Red for real threats, Mint Green for benign
      isHub: false,
      x: cx + Math.cos(angle) * spawnDist,
      y: cy + Math.sin(angle) * spawnDist,
      vx: (Math.random() - 0.5) * 2.0,
      vy: (Math.random() - 0.5) * 2.0,
      radius: isThreat ? rnd(8, 11) : rnd(4, 7),
      connections: [],
    };

    this.nodes.push(newNode);

    // Connect to 3 nearest surrounding nodes in the threat network
    const sorted = [...this.nodes]
      .filter(n => n !== newNode)
      .map(n => ({ node: n, dist: Math.hypot(n.x - newNode.x, n.y - newNode.y) }))
      .sort((a, b) => a.dist - b.dist);

    for (let i = 0; i < Math.min(3, sorted.length); i++) {
      this.addEdge(newNode, sorted[i].node);
    }

    if (isThreat) {
      this.addEdge(this.nodes[0], newNode); // Link threat to CORTEX CORE
    }

    if (this.nodes.length > 90) {
      const removed = this.nodes.find(n => !n.isHub);
      if (removed) {
        const idx = this.nodes.indexOf(removed);
        this.nodes.splice(idx, 1);
        this.edges = this.edges.filter(e => e.source !== removed && e.target !== removed);
      }
    }

    this.updateMetrics();
  }

  updateMetrics() {
    const nodeCnt = document.getElementById('kg-node-count');
    const entEl   = document.getElementById('kg-entropy');
    const denEl   = document.getElementById('kg-density');

    if (nodeCnt) nodeCnt.textContent = `${this.nodes.length} NODES / ${this.edges.length} EDGES`;
    if (entEl) entEl.textContent = `${(0.40 + (this.nodes.length / 90) * 0.45).toFixed(2)} bits`;
    if (denEl) denEl.textContent = `${(this.edges.length / (this.nodes.length * 1.5)).toFixed(2)}`;
  }

  bindEvents() {
    window.addEventListener('resize', () => this.initCanvasSize());

    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;

      let found = null;
      for (const node of this.nodes) {
        const dist = Math.hypot(node.x - mx, node.y - my);
        if (dist < node.radius + 8) {
          found = node;
          break;
        }
      }

      this.hoveredNode = found;
      if (found) {
        document.getElementById('kg-selected-title').textContent = found.label || found.id;
        document.getElementById('kg-selected-body').innerHTML = `
          Target IP: ${found.ip || 'INTERNAL'}<br>
          Type: ${found.type.toUpperCase()}<br>
          Severity: <span style="color:${found.color}">${found.risk || 'BENIGN'}</span><br>
          Connected Links: ${found.connections.length}
        `;
      }
    });

    const injectBtn = document.getElementById('kg-btn-inject');
    if (injectBtn) {
      injectBtn.addEventListener('click', () => {
        this.addDynamicNode({
          src_ip: `192.168.${Math.floor(Math.random()*254)}.${Math.floor(Math.random()*254)}`,
          label: 'dos',
        });
      });
    }
  }

  animate() {
    requestAnimationFrame(this.animate);
    this.t += 0.015;

    const cx = this.width / 2;
    const cy = this.height / 2;

    this.nodes.forEach((n1, i) => {
      for (let j = i + 1; j < this.nodes.length; j++) {
        const n2 = this.nodes[j];
        const dx = n2.x - n1.x;
        const dy = n2.y - n1.y;
        const dist = Math.hypot(dx, dy) || 1;
        if (dist < 110) {
          const force = (110 - dist) / dist * 0.06;
          n1.vx -= dx * force;
          n1.vy -= dy * force;
          n2.vx += dx * force;
          n2.vy += dy * force;
        }
      }

      n1.vx += (cx - n1.x) * 0.0008;
      n1.vy += (cy - n1.y) * 0.0008;

      n1.x += n1.vx;
      n1.y += n1.vy;
      n1.vx *= 0.86;
      n1.vy *= 0.86;
    });

    this.edges.forEach(e => {
      const dx = e.target.x - e.source.x;
      const dy = e.target.y - e.source.y;
      const dist = Math.hypot(dx, dy) || 1;
      const targetDist = 65;
      const force = (dist - targetDist) * 0.002;
      e.source.vx += dx * force;
      e.source.vy += dy * force;
      e.target.vx -= dx * force;
      e.target.vy -= dy * force;
    });

    this.ctx.clearRect(0, 0, this.width, this.height);

    // Draw Edges in Cyan / Threat Red
    this.edges.forEach(e => {
      const isHighlighted = this.hoveredNode && (e.source === this.hoveredNode || e.target === this.hoveredNode);
      const isThreatEdge  = (e.source.type === 'threat' || e.target.type === 'threat');
      this.ctx.beginPath();
      this.ctx.moveTo(e.source.x, e.source.y);
      this.ctx.lineTo(e.target.x, e.target.y);
      
      if (isHighlighted) {
        this.ctx.strokeStyle = isThreatEdge ? '#ff2244' : '#00f5ff';
        this.ctx.lineWidth = 2.2;
      } else {
        this.ctx.strokeStyle = isThreatEdge ? 'rgba(255, 34, 68, 0.35)' : 'rgba(0, 245, 255, 0.15)';
        this.ctx.lineWidth = 1.0;
      }
      this.ctx.stroke();
    });

    // Draw Nodes in Cyan / Red / Mint Green
    this.nodes.forEach(n => {
      const isHovered = n === this.hoveredNode;
      const drawRadius = n.radius + (isHovered ? 4 : 0);

      this.ctx.beginPath();
      this.ctx.arc(n.x, n.y, drawRadius, 0, Math.PI * 2);
      this.ctx.fillStyle = n.color;
      this.ctx.shadowColor = n.color;
      this.ctx.shadowBlur = isHovered ? 18 : (n.isHub ? 14 : 6);
      this.ctx.fill();
      this.ctx.shadowBlur = 0;

      // Labels for hubs and threat entries
      if (n.isHub || n.type === 'threat' || isHovered) {
        this.ctx.font = n.isHub ? 'bold 12px Orbitron, sans-serif' : '10px Share Tech Mono, monospace';
        this.ctx.fillStyle = n.type === 'threat' ? '#ff2244' : '#00f5ff';
        this.ctx.shadowColor = '#000000';
        this.ctx.shadowBlur = 4;
        this.ctx.fillText(n.label, n.x + drawRadius + 6, n.y + 4);
        this.ctx.shadowBlur = 0;
      }
    });
  }
}

let kgEngine = null;

/* ═══════════════════════════════════════════════
   § 8. FFM & SPARKLINE CHARTS
═══════════════════════════════════════════════ */
const ffmCanvas = document.getElementById('ffm-canvas');
const ffmCtx    = ffmCanvas ? ffmCanvas.getContext('2d') : null;
const FFM_SIZE  = 56;

function renderFFM(features) {
  if (!ffmCtx) return;
  const n   = 14;
  const cell = FFM_SIZE / n;

  ffmCtx.clearRect(0, 0, FFM_SIZE, FFM_SIZE);

  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) {
      const val = features[row] * features[col];
      const v = Math.min(Math.abs(val), 1);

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

  ffmCtx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let y = 0; y < FFM_SIZE; y += 2) {
    ffmCtx.fillRect(0, y, FFM_SIZE, 1);
  }
}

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

function drawSparkline(canvasId, buffer, color, fillColor) {
  const c = document.getElementById(canvasId);
  if (!c) return;
  const ctx = c.getContext('2d');
  const W   = c.clientWidth || 300;
  const H   = c.clientHeight || 80;
  c.width  = W;
  c.height = H;

  const arr = Array.from(buffer);
  const max = Math.max(...arr, 0.001);
  const min = Math.min(...arr);
  const range = max - min || 1;

  ctx.clearRect(0, 0, W, H);

  ctx.strokeStyle = 'rgba(0,245,255,0.06)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 3; i++) {
    const y = Math.round((i / 3) * H);
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }

  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, fillColor);
  grad.addColorStop(1, 'rgba(0,0,0,0)');

  ctx.beginPath();
  arr.forEach((v, i) => {
    const x = (i / (arr.length - 1)) * W;
    const y = H - ((v - min) / range) * H * 0.85 - H * 0.08;
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  });
  ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.beginPath();
  arr.forEach((v, i) => {
    const x = (i / (arr.length - 1)) * W;
    const y = H - ((v - min) / range) * H * 0.85 - H * 0.08;
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  });
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.shadowColor = color;
  ctx.shadowBlur = 8;
  ctx.stroke();
}

function updateSparklines() {
  drawSparkline('spark-threat',  SPARK.threat, '#ff2244', 'rgba(255,34,68,0.18)');
  drawSparkline('spark-volume',  SPARK.volume, '#00f5ff', 'rgba(0,245,255,0.14)');
  drawSparkline('spark-conf',    SPARK.conf,   '#00ff88', 'rgba(0,255,136,0.14)');
}
setInterval(updateSparklines, 1000);

/* ═══════════════════════════════════════════════
   § 9. HUD PANEL DATA WIRING
═══════════════════════════════════════════════ */
window.firehoseFilter = 'all';
window.setFirehoseFilter = function(mode) {
  window.firehoseFilter = mode;
  const btnAll = document.getElementById('btn-filter-all');
  const btnThr = document.getElementById('btn-filter-threats');
  if (mode === 'threats') {
    if (btnAll) btnAll.classList.remove('active');
    if (btnThr) {
      btnThr.classList.add('active');
      btnThr.classList.add('threats-active');
    }
  } else {
    if (btnThr) {
      btnThr.classList.remove('active');
      btnThr.classList.remove('threats-active');
    }
    if (btnAll) btnAll.classList.add('active');
  }
  const list = document.getElementById('feed-list');
  if (!list) return;
  Array.from(list.children).forEach(el => {
    if (mode === 'threats') {
      el.style.display = el.classList.contains('threat') ? 'grid' : 'none';
    } else {
      el.style.display = 'grid';
    }
  });
};

function updateStats() {
  const pEl = document.getElementById('stat-packets');
  const tEl = document.getElementById('stat-threats');
  const nEl = document.getElementById('node-status');
  const aEl = document.getElementById('alert-count');
  const fEl = document.getElementById('feed-count');
  const fThrEl = document.getElementById('firehose-threat-count');

  if (pEl) pEl.textContent = STATE.packets.toLocaleString();
  if (tEl) {
    tEl.textContent = STATE.threats.toLocaleString();
    if (STATE.threats > 0) {
      tEl.style.textShadow = '0 0 20px #ff2244, 0 0 40px rgba(255,34,68,0.8)';
    }
  }
  if (nEl) nEl.textContent = `320 NODES / ${STATE.hostileNodes.size} HOSTILE`;
  if (aEl) aEl.textContent = `${STATE.alertCount} CRITICAL`;
  if (fEl) fEl.textContent = `${STATE.feedCount} ENTRIES`;
  if (fThrEl) fThrEl.textContent = STATE.threats.toLocaleString();
}

function addFeedEntry(data) {
  const list = document.getElementById('feed-list');
  if (!list) return;
  const isThr = data.label && data.label !== 'benign';
  const item = document.createElement('div');
  item.className = `feed-item ${isThr ? 'threat' : 'benign'}`;

  if (window.firehoseFilter === 'threats' && !isThr) {
    item.style.display = 'none';
  } else {
    item.style.display = 'grid';
  }

  const meta = isThr ? (THREAT_META[data.label] || THREAT_META.default) : null;
  const labelText = isThr ? `🚨 ${meta.label}` : 'BENIGN';

  item.innerHTML = `
    <span class="feed-ip">${data.src_ip}</span>
    <span class="feed-time">${nowTS()}</span>
    <span class="feed-label ${isThr ? 'threat' : 'benign'}">${labelText}</span>
  `;
  list.prepend(item);
  STATE.feedCount++;

  // Prune benign packets first, preserving detected threats so they don't vanish!
  if (list.children.length > 150) {
    const oldestBenign = Array.from(list.children).reverse().find(el => el.classList.contains('benign'));
    if (oldestBenign) {
      list.removeChild(oldestBenign);
    } else {
      list.removeChild(list.lastChild);
    }
  }

  const fThrEl = document.getElementById('firehose-threat-count');
  if (fThrEl) fThrEl.textContent = STATE.threats.toLocaleString();
}

function addAlertEntry(data) {
  const meta = THREAT_META[data.label] || THREAT_META.default;
  const list  = document.getElementById('alert-list');
  if (!list) return;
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

  const ttType = document.getElementById('threat-toast-type');
  const ttIp   = document.getElementById('threat-toast-ip');
  const ttNode = document.getElementById('threat-toast-node');
  const toast  = document.getElementById('threat-toast');

  if (ttType) ttType.textContent = `⚠ ${meta.label} DETECTED`;
  if (ttIp)   ttIp.textContent   = `SRC: ${data.src_ip}`;
  if (ttNode) ttNode.textContent = `NODE #${String(nodeId).padStart(3,'0')} COMPROMISED`;

  if (toast) toast.classList.add('show');
  document.body.classList.add('threat-active');

  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    if (toast) toast.classList.remove('show');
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

  if (kgEngine) {
    kgEngine.addDynamicNode(data);
  }

  if (isThreat) {
    STATE.threats++;
    const nodeIdx = ipToNode(data.src_ip);
    STATE.hostileNodes.add(nodeIdx);

    flareNode(nodeIdx);
    triggerCameraShake();
    showThreatToast(data);
    addAlertEntry(data);

    const title = document.getElementById('topbar-title');
    if (title) {
      title.classList.remove('glitch');
      void title.offsetWidth;
      title.classList.add('glitch');
      setTimeout(() => title.classList.remove('glitch'), 500);
    }

    setTimeout(() => {
      STATE.hostileNodes.delete(nodeIdx);
      if (!STATE.hostileNodes.size) document.body.classList.remove('threat-active');
    }, 8000);
  }

  if (data.feature_preview && data.feature_preview.length >= 14) {
    renderFFM(data.feature_preview.slice(0, 14));
  }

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
let wsHeartbeat = null;

function connectWebSocket() {
  if (wsHeartbeat) clearInterval(wsHeartbeat);

  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const host = window.location.host || '127.0.0.1:8000';
  const wsUrl = `${proto}//${host}/ws`;

  console.log('[CORTEX] Connecting WebSocket to:', wsUrl);
  let ws = null;
  try {
    ws = new WebSocket(wsUrl);
  } catch(e) {
    console.warn('[CORTEX] WebSocket constructor failed:', e);
    setTimeout(connectWebSocket, 2000);
    return;
  }

  ws.onopen = () => {
    STATE.wsConnected = true;
    console.log('[CORTEX] WebSocket connected successfully');
    // Keep-alive heartbeat every 8 seconds to prevent connection drops
    wsHeartbeat = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        try { ws.send('ping'); } catch(e) {}
      }
    }, 8000);
  };

  ws.onmessage = (e) => {
    if (e.data === 'pong') return; // Heartbeat response
    try {
      const data = JSON.parse(e.data);
      processPacket(data);
    } catch(err) {
      console.warn('[CORTEX] Bad WS payload:', err);
    }
  };

  ws.onclose = () => {
    STATE.wsConnected = false;
    if (wsHeartbeat) clearInterval(wsHeartbeat);
    console.warn('[CORTEX] WS connection closed — auto-reconnecting in 2s...');
    setTimeout(connectWebSocket, 2000);
  };

  ws.onerror = (err) => {
    console.warn('[CORTEX] WS error encountered:', err);
    try { ws.close(); } catch(e) {}
  };
}

/* ═══════════════════════════════════════════════
   § 13. DEMO SIMULATION
═══════════════════════════════════════════════ */
const ATTACK_TYPES = ['dos', 'bruteforce', 'botnet', 'webattack'];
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

function triggerManualThreat(specificType = null) {
  const validTypes = ['dos', 'bruteforce', 'botnet', 'webattack'];
  const label = (typeof specificType === 'string' && specificType && specificType !== 'benign')
    ? specificType
    : validTypes[Math.floor(Math.random() * validTypes.length)];

  // Choose realistic IP pool by class
  let srcIp;
  if (label === 'dos') srcIp = `192.168.1.${Math.floor(Math.random() * 200 + 10)}`;
  else if (label === 'botnet') srcIp = `198.51.100.${Math.floor(Math.random() * 88 + 10)}`;
  else if (label === 'webattack') srcIp = `172.16.0.${Math.floor(Math.random() * 240 + 5)}`;
  else srcIp = `203.88.45.${Math.floor(Math.random() * 240 + 5)}`;

  processPacket({
    src_ip: srcIp,
    label: label,
    feature_preview: randomFeatures().map(v => Math.min(v + Math.random() * 0.5, 1)),
  });
}

function runSimulation() {
  const benignInterval = setInterval(() => {
    if (STATE.wsConnected) { clearInterval(benignInterval); return; }
    processPacket({
      src_ip: randomIP(),
      label: 'benign',
      feature_preview: randomFeatures(),
    });
  }, rnd(250, 500));

  const threatInterval = setInterval(() => {
    if (STATE.wsConnected) { clearInterval(threatInterval); return; }
    triggerManualThreat();
  }, rnd(4000, 9000));

  let lastPkts = 0;
  setInterval(() => {
    const pps = STATE.packets - lastPkts;
    lastPkts  = STATE.packets;
    const ppsEl = document.getElementById('pps-badge');
    if (ppsEl) ppsEl.textContent = `${pps} PKT/S`;
  }, 1000);
}

/* ═══════════════════════════════════════════════
   § 14. BOOT SEQUENCE
═══════════════════════════════════════════════ */
const BOOT_MESSAGES = [
  'LOADING NEURAL CORTEX ENGINE...',
  'SAMPLING HIGH-DENSITY PARTICLE TEXT GLYPHS...',
  'COMPILING GLSL SHADER PROGRAMS...',
  'SPAWNING 5200-PARTICLE TOPOLOGY...',
  'INITIALIZING KNOWLEDGE MESH GRAPH...',
  'LINKING AI INFERENCE PIPELINE...',
  'CORTEX ONLINE — MONITORING INITIATED',
];

function bootSequence() {
  const bar    = document.getElementById('boot-bar');
  const logEl  = document.getElementById('boot-log');
  const logo   = document.getElementById('boot-logo');
  let progress = 0;
  let msgIdx   = 0;

  const LOGO_TEXT = 'CORTEX';
  const GLITCH_CHARS = '!@#$%^&*<>?';
  let glitchCount = 0;

  const glitchInterval = setInterval(() => {
    if (logo) {
      if (glitchCount++ < 8) {
        logo.textContent = LOGO_TEXT.split('').map(c =>
          Math.random() < 0.4 ? GLITCH_CHARS[Math.floor(Math.random() * GLITCH_CHARS.length)] : c
        ).join('');
      } else {
        logo.textContent = LOGO_TEXT;
        clearInterval(glitchInterval);
      }
    }
  }, 80);

  const bootInterval = setInterval(() => {
    progress += rnd(8, 16);
    if (progress > 100) progress = 100;
    if (bar) bar.style.width = progress + '%';

    if (msgIdx < BOOT_MESSAGES.length && logEl) {
      logEl.textContent = BOOT_MESSAGES[msgIdx++];
    }

    if (progress >= 100) {
      clearInterval(bootInterval);
      setTimeout(launchHUD, 400);
    }
  }, 140);
}

function launchHUD() {
  const boot   = document.getElementById('boot');
  const canvas = document.getElementById('three-canvas');

  initThree();
  initRadiusTextGlow();
  initScrambleObserver();
  kgEngine = new KnowledgeGraphEngine('kg-canvas');

  if (boot) {
    gsap.to(boot, {
      opacity: 0, duration: 1, ease: 'power2.inOut',
      onComplete: () => { boot.style.display = 'none'; }
    });
  }

  setTimeout(() => {
    if (canvas) canvas.classList.add('visible');
    STATE.isBooted = true;
    initMagneticPanels();
  }, 500);

  setTimeout(() => {
    connectWebSocket();
    setTimeout(() => {
      if (!STATE.wsConnected) runSimulation();
    }, 2000);
  }, 800);
}

/* ═══════════════════════════════════════════════
   § 15. KICK OFF & EVENT LISTENERS
═══════════════════════════════════════════════ */
window.addEventListener('DOMContentLoaded', () => {
  setTimeout(bootSequence, 300);

  const triggerBtn = document.getElementById('btn-trigger-threat');
  if (triggerBtn) triggerBtn.addEventListener('click', triggerManualThreat);

  const ctrlSim = document.getElementById('ctrl-simulate');
  if (ctrlSim) ctrlSim.addEventListener('click', triggerManualThreat);

  const ctrlShake = document.getElementById('ctrl-shake');
  if (ctrlShake) ctrlShake.addEventListener('click', triggerCameraShake);

  // ── SYNTHETIC ATTACK INJECTION HANDLERS ──
  window.triggerSynthetic = async function(attackType) {
    const badges = [
      document.getElementById('synth-status'),
      document.getElementById('quick-synth-status')
    ];
    badges.forEach(b => {
      if (b) {
        b.textContent = 'INJECTING...';
        b.style.color = 'var(--red)';
      }
    });

    // 1. Instant wave of 6 threat packets staggered across 350ms so firehose lights up immediately
    for (let i = 0; i < 6; i++) {
      setTimeout(() => {
        triggerManualThreat(attackType);
      }, i * 60);
    }

    // 2. Dispatch real backend synthetic burst to FastAPI and DB
    try {
      const apiHost = (window.location.protocol === 'http:' || window.location.protocol === 'https:') 
        ? '' : 'http://127.0.0.1:8000';
      const resp = await fetch(`${apiHost}/api/synthetic/inject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ attack_type: attackType, count: 12, delay_ms: 80 })
      });
      badges.forEach(b => {
        if (b) {
          b.textContent = 'ACTIVE';
          b.style.color = 'var(--cyan)';
          setTimeout(() => {
            b.textContent = 'READY';
            b.style.color = 'var(--green)';
          }, 1800);
        }
      });
    } catch (err) {
      console.warn('[CORTEX] API offline or file:// mode, local visual injection active:', err);
      badges.forEach(b => {
        if (b) {
          b.textContent = 'LOCAL INJECT';
          setTimeout(() => {
            b.textContent = 'READY';
            b.style.color = 'var(--green)';
          }, 1800);
        }
      });
    }
  };
  const triggerSynthetic = window.triggerSynthetic;

  window.triggerKillChain = async function() {
    const statusBadge = document.getElementById('synth-status');
    if (statusBadge) {
      statusBadge.textContent = 'KILL-CHAIN RUNNING';
      statusBadge.style.color = 'var(--amber)';
    }

    // 5-Stage Visual Progression
    triggerManualThreat('benign');
    setTimeout(() => triggerManualThreat('bruteforce'), 600);
    setTimeout(() => triggerManualThreat('webattack'), 1200);
    setTimeout(() => triggerManualThreat('botnet'), 1800);
    setTimeout(() => triggerManualThreat('dos'), 2400);

    try {
      const apiHost = (window.location.protocol === 'http:' || window.location.protocol === 'https:') 
        ? '' : 'http://127.0.0.1:8000';
      await fetch(`${apiHost}/api/synthetic/killchain`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      setTimeout(() => {
        if (statusBadge) {
          statusBadge.textContent = 'ENGINE READY';
          statusBadge.style.color = 'var(--green)';
        }
      }, 3500);
    } catch (err) {
      if (statusBadge) {
        setTimeout(() => {
          statusBadge.textContent = 'ENGINE READY';
          statusBadge.style.color = 'var(--green)';
        }, 3000);
      }
    }
  };
  const triggerKillChain = window.triggerKillChain;

  // Primary 5-class synthetic buttons
  const btnDos = document.getElementById('btn-synth-dos');
  if (btnDos) btnDos.addEventListener('click', () => triggerSynthetic('dos'));

  const btnBf = document.getElementById('btn-synth-bruteforce');
  if (btnBf) btnBf.addEventListener('click', () => triggerSynthetic('bruteforce'));

  const btnBot = document.getElementById('btn-synth-botnet');
  if (btnBot) btnBot.addEventListener('click', () => triggerSynthetic('botnet'));

  const btnWeb = document.getElementById('btn-synth-webattack');
  if (btnWeb) btnWeb.addEventListener('click', () => triggerSynthetic('webattack'));

  // Backward compatibility buttons
  const btnPs = document.getElementById('btn-synth-portsweep');
  if (btnPs) btnPs.addEventListener('click', () => triggerSynthetic('bruteforce'));

  const btnNep = document.getElementById('btn-synth-neptune');
  if (btnNep) btnNep.addEventListener('click', () => triggerSynthetic('dos'));

  const btnSmurf = document.getElementById('btn-synth-smurf');
  if (btnSmurf) btnSmurf.addEventListener('click', () => triggerSynthetic('dos'));

  const btnKc = document.getElementById('btn-synth-killchain');
  if (btnKc) btnKc.addEventListener('click', triggerKillChain);
});


/* ── EXPOSE for manual testing in DevTools ── */
window.CORTEX = {
  processPacket,
  flareNode,
  triggerCameraShake,
  triggerManualThreat,
  kgEngine,
  STATE,
  SPARK,
};