import * as THREE from './vendor/three.module.js';
import earthUrl from './assets/earth.jpg';
import cloudUrl from './assets/clouds.png';

const rad = Math.PI / 180;
const initial = { lat: 16, lon: 146, zoom: 1 };
const light = new THREE.Vector3(-0.90, 0.31, 0.19).normalize();
const cities = [
  { id: 'tokyo', lat: 35.6762, lon: 139.6503, label: 'Tokyo', side: 'left' },
  { id: 'sydney', lat: -33.8688, lon: 151.2093, label: 'Sydney', side: 'right' },
];
const orbits = [
  { wide: 1.54, high: 0.43, tilt: 0.11, tone: '#b6c9e3', opacity: 0.36 },
  { wide: 1.40, high: 0.49, tilt: -0.16, tone: '#8db3db', opacity: 0.24 },
  { wide: 1.26, high: 0.58, tilt: -0.36, tone: '#cdbb9e', opacity: 0.15 },
];
const satellites = [
  { orbit: 0, phase: 0.18, label: 'Gemini 4 Neon' },
  { orbit: 0, phase: 3.42, label: 'GPT-OSS' },
  { orbit: 1, phase: -0.08, label: 'Claude Opus' },
  { orbit: 1, phase: 2.08, label: 'Hydrogen' },
];

const vertex = `
  varying vec2 vUvMap;
  varying vec3 vNormalView;
  void main() {
    vUvMap = uv;
    vNormalView = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const surface = `
  uniform sampler2D earthMap;
  uniform sampler2D cloudMap;
  uniform vec3 sunlight;
  uniform bool earthReady;
  uniform bool cloudsReady;
  varying vec2 vUvMap;
  varying vec3 vNormalView;
  void main() {
    vec3 n = normalize(vNormalView);
    float sun = dot(n, sunlight);
    float day = smoothstep(-0.18, 0.24, sun);
    float shade = mix(0.012, 1.6, day) * (0.5 + 0.5 * max(0.0, sun));
    vec3 terrain = vec3(0.018, 0.047, 0.15);
    if (earthReady) terrain = texture2D(earthMap, vUvMap).rgb;
    float ocean = 1.0 - smoothstep(0.003, 0.035, max(terrain.r, terrain.g));
    terrain += ocean * vec3(0.001, 0.017, 0.115);
    vec3 color = terrain * shade + vec3(0.004, 0.003, 0.009);
    if (cloudsReady) {
      vec4 cloud = texture2D(cloudMap, vUvMap);
      float cover = clamp(max(cloud.r, max(cloud.g, cloud.b)) * cloud.a, 0.0, 1.0);
      float glow = 0.006 + 1.55 * day * (0.52 + 0.48 * max(0.0, sun));
      color = mix(color, vec3(0.82, 0.89, 1.0) * glow, cover * 0.84);
    }
    float rim = pow(1.0 - max(n.z, 0.0), 4.6) * (0.025 + 1.3 * day);
    color += vec3(0.32, 0.55, 1.0) * rim;
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;
const atmosphere = `
  uniform vec3 sunlight;
  varying vec3 vNormalView;
  void main() {
    vec3 n = normalize(vNormalView);
    float glow = pow(smoothstep(0.0, 0.26, abs(n.z)), 2.6);
    float sun = smoothstep(-0.52, 0.69, dot(n, sunlight));
    gl_FragColor = vec4(0.45, 0.66, 1.0, glow * (0.05 + sun * 0.62));
  }
`;

const clamp = (number, min, max) => Math.max(min, Math.min(max, number));
const wrap = lon => ((lon + 180) % 360 + 360) % 360 - 180;

function element(parent, tag, className) {
  const node = document.createElement(tag);
  node.className = className;
  parent.append(node);
  return node;
}

function starField(canvas, width, height) {
  const context = canvas.getContext('2d');
  if (!context) return;
  context.clearRect(0, 0, width, height);
  let seed = 318818;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const count = Math.round(clamp(width * height / 132, 850, 7500));
  for (let i = 0; i < count; i++) {
    const x = random() * width;
    const band = i%2 === 0;
    const y = band ? (0.42 + x/width * 0.62 + (random()+random()+random()-1.5)*0.27)*height : random()*height;
    const dust = Math.abs(y / height - 0.54 - x / width * 0.40);
    const brightness = random() ** 2.1;
    const size = 0.23 + random() * (brightness > 0.96 ? 1.17 : 0.57);
    context.fillStyle = `rgba(${i % 6 === 0 ? '235,214,189' : '192,214,252'}, ${0.13 + brightness * (0.62 - dust * 0.32)})`;
    context.beginPath();
    context.arc(x, y, size, 0, Math.PI * 2);
    context.fill();
  }
}

function drawOrbits(canvas, width, height, radius, mode, foreground) {
  const context = canvas.getContext('2d');
  if (!context) return;
  context.clearRect(0, 0, width, height);
  if (mode !== 'ai') return;
  const orbitRadius = Math.min(radius, width * 0.306);
  const compact = width < 520;
  context.save();
  context.translate(width / 2, height / 2 + radius * 0.14);
  for (const orbit of orbits) {
    context.save();
    context.rotate(orbit.tilt);
    context.strokeStyle = orbit.tone;
    context.globalAlpha = orbit.opacity;
    context.lineWidth = 0.8;
    context.beginPath();
    const startAngle = foreground ? 0 : Math.PI;
    context.ellipse(0, 0, orbit.wide * orbitRadius, orbit.high * radius, 0, startAngle, startAngle + Math.PI);
    context.stroke();
    context.restore();
  }
  if (!foreground) {
    context.restore();
    return;
  }
  context.font = `500 ${compact ? 9 : 11}px system-ui, sans-serif`;
  context.textBaseline = 'middle';
  for (const satellite of satellites) {
    const orbit = orbits[satellite.orbit];
    const x = Math.cos(satellite.phase) * orbit.wide * orbitRadius;
    const y = Math.sin(satellite.phase) * orbit.high * radius;
    const xpos = x * Math.cos(orbit.tilt) - y * Math.sin(orbit.tilt);
    const ypos = x * Math.sin(orbit.tilt) + y * Math.cos(orbit.tilt);
    const shift = xpos > width / 2 - 94 || satellite.label==='Hydrogen' ? -9 : 9;
    context.strokeStyle = '#bbd1ed7d';
    context.fillStyle = '#adc8e8';
    context.beginPath();
    context.arc(xpos, ypos, 4.3, 0, Math.PI * 2);
    context.stroke();
    context.fillRect(xpos - 1.25, ypos - 1.25, 2.5, 2.5);
    context.textAlign = shift < 0 ? 'right' : 'left';
    context.fillStyle = '#bccee2';
    const label = compact ? satellite.label.split(' ')[0] : satellite.label;
    context.fillText(label, xpos + shift, ypos - 2);
  }
  context.restore();
}

export function createGlobe(host, onPick) {
  const root = element(host, 'div', 'gl-scene');
  const stars = element(root, 'canvas', 'gl-layer');
  const rearOrbits = element(root, 'canvas', 'gl-layer');
  const earthCanvas = element(root, 'canvas', 'gl-layer');
  const fallbackCanvas = element(root, 'canvas', 'gl-layer');
  const orbitCanvas = element(root, 'canvas', 'gl-layer');
  const target = element(root, 'div', 'gl-target');
  const markerLayer = element(root, 'div', 'gl-markers');
  const note = element(root, 'div', 'gl-note');
  const listeners = new AbortController();
  const { signal } = listeners;
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  let autoRotate = false;
  let lastSpin = null;
  let state = { ...initial };
  let goal = { ...initial };
  let mode = 'ai';
  let selected;
  let quakePoints = [];
  let width = 1;
  let height = 1;
  let baseRadius = 1;
  let frame = 0;
  let orbitsDirty = true;
  let destroyed = false;
  let renderer;
  let sourcePixels;
  let fallbackTexture;
  const pointers = new Map();

  for (const canvas of [stars, rearOrbits, earthCanvas, fallbackCanvas, orbitCanvas]) canvas.setAttribute('aria-hidden', 'true');
  target.tabIndex = 0;
  target.setAttribute('role', 'group');
  target.setAttribute('aria-label', '지구본. 방향키로 회전, 더하기와 빼기로 확대·축소, Home으로 초기화');
  note.setAttribute('role', 'status');
  note.hidden = true;
  fallbackCanvas.hidden = true;

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
  camera.position.z = 5;
  const scene = new THREE.Scene();
  const planet = new THREE.Group();
  scene.add(planet);
  const geometry = new THREE.SphereGeometry(1, 96, 64).rotateY(-Math.PI / 2);
  const uniforms = {
    earthMap: { value: null },
    cloudMap: { value: null },
    sunlight: { value: light },
    earthReady: { value: false },
    cloudsReady: { value: false },
  };
  const surfaceMaterial = new THREE.ShaderMaterial({ uniforms, vertexShader: vertex, fragmentShader: surface });
  const atmosphereMaterial = new THREE.ShaderMaterial({
    uniforms: { sunlight: { value: light } },
    vertexShader: vertex,
    fragmentShader: atmosphere,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  planet.add(new THREE.Mesh(geometry, surfaceMaterial));
  const air = new THREE.Mesh(geometry, atmosphereMaterial);
  air.scale.setScalar(1.034);
  planet.add(air);

  const projection = new THREE.Vector3();
  const inverse = new THREE.Quaternion();
  const fallbackProjection = new THREE.Vector3();
  const scratch = document.createElement('canvas');
  const scratchContext = scratch.getContext('2d', { alpha: true });

  function schedule() {
    if (!frame && !destroyed) frame = requestAnimationFrame(draw);
  }

  function useFallback() {
    earthCanvas.hidden = true;
    fallbackCanvas.hidden = false;
    note.textContent = 'WebGL 미지원 · 이미지 지구본 사용 중';
    note.hidden = false;
    if (!fallbackTexture) {
      fallbackTexture = new Image();
      fallbackTexture.onload = () => {
        if (destroyed || !scratchContext) return;
        scratch.width = Math.min(fallbackTexture.naturalWidth, 1536);
        scratch.height = Math.max(1, Math.round(fallbackTexture.naturalHeight * scratch.width / fallbackTexture.naturalWidth));
        scratchContext.drawImage(fallbackTexture, 0, 0, scratch.width, scratch.height);
        try {
          sourcePixels = scratchContext.getImageData(0, 0, scratch.width, scratch.height);
        } catch {
          note.textContent = 'WebGL unavailable · Static Earth image';
        }
        schedule();
      };
      fallbackTexture.onerror = () => {
        if (!destroyed) note.textContent = 'Earth image unavailable';
      };
      fallbackTexture.src = earthUrl;
    }
    schedule();
  }

  function drawFallback(radius) {
    const context = fallbackCanvas.getContext('2d');
    if (!context) return;
    context.clearRect(0, 0, width, height);
    if (!sourcePixels || !scratchContext) {
      if (!fallbackTexture?.naturalWidth) return;
      context.save();
      context.beginPath();
      context.arc(width / 2, height / 2, radius, 0, Math.PI * 2);
      context.clip();
      context.drawImage(fallbackTexture, width / 2 - radius * 1.7, height / 2 - radius, radius * 3.4, radius * 2);
      context.restore();
      return;
    }
    const size = Math.max(2, Math.ceil(Math.min(320, radius * 2)));
    if (scratch.width !== size || scratch.height !== size) {
      scratch.width = size;
      scratch.height = size;
    }
    const image = scratchContext.createImageData(size, size);
    inverse.copy(planet.quaternion).invert();
    const half = size / 2;
    for (let y = 0; y < size; y++) {
      const ny = (half - y - 0.5) / half;
      for (let x = 0; x < size; x++) {
        const nx = (x + 0.5 - half) / half;
        const distance = nx * nx + ny * ny;
        if (distance >= 1) continue;
        const nz = Math.sqrt(1 - distance);
        fallbackProjection.set(nx, ny, nz).applyQuaternion(inverse);
        const u = Math.atan2(fallbackProjection.x, fallbackProjection.z) / (2 * Math.PI) + 0.5;
        const v = 0.5 - Math.asin(clamp(fallbackProjection.y, -1, 1)) / Math.PI;
        const texel = 4 * (Math.floor(v * (sourcePixels.height - 1)) * sourcePixels.width + Math.floor(u * (sourcePixels.width - 1)));
        const diffuse = nx * light.x + ny * light.y + nz * light.z;
        const day = clamp((diffuse + 0.18) / 0.64, 0, 1);
        const shade = 0.12 + 0.88 * day;
        const rim = (1 - nz) ** 3 * (18 + 112 * day);
        const pixel = (y * size + x) * 4;
        image.data[pixel] = sourcePixels.data[texel] * shade + rim * 0.35;
        image.data[pixel + 1] = sourcePixels.data[texel + 1] * shade + rim * 0.64;
        image.data[pixel + 2] = sourcePixels.data[texel + 2] * shade + rim;
        image.data[pixel + 3] = clamp((1 - distance) * half * 150, 0, 255);
      }
    }
    scratchContext.putImageData(image, 0, 0);
    context.drawImage(scratch, width / 2 - radius, height / 2 - radius, 2 * radius, 2 * radius);
  }

  const textures = [];
  try {
    renderer = new THREE.WebGLRenderer({ canvas: earthCanvas, alpha: true, antialias: true, powerPreference: 'low-power' });
    const loader = new THREE.TextureLoader();
    for (const [url, uniform, ready] of [[earthUrl, 'earthMap', 'earthReady'], [cloudUrl, 'cloudMap', 'cloudsReady']]) {
      const texture = loader.load(url, () => {
        if (destroyed) return;
        uniforms[ready].value = true;
        schedule();
      }, undefined, () => {
        if (destroyed || uniform !== 'earthMap') return;
        note.textContent = '지구 표면 이미지를 불러오지 못했습니다.';
        note.hidden = false;
      });
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      uniforms[uniform].value = texture;
      textures.push(texture);
    }
  } catch {
    useFallback();
  }
  earthCanvas.addEventListener('webglcontextlost', useFallback, { signal });

  function createPoint(data, type) {
    const button = element(markerLayer, 'button', `gl-point gl-point--${type}`);
    button.type = 'button';
    button.dataset.id = data.id;
    button.setAttribute('aria-label', data.label ?? `Magnitude ${data.mag} earthquake at ${data.lat.toFixed(2)}°, ${data.lon.toFixed(2)}°`);
    if (data.label) {
      element(button, 'span', 'gl-point-label').textContent = data.label;
    } else {
      // Every event has a keyboard-accessible counterpart in the paginated list.
      button.tabIndex = -1;
      button.style.setProperty('--gl-size', `${clamp((data.mag - 2) * 1.7, 3, 11)}px`);
    }
    button.addEventListener('click', () => onPick?.(data.id));
    const phi = data.lat * rad;
    const lambda = data.lon * rad;
    const normal = new THREE.Vector3(Math.cos(phi) * Math.sin(lambda), Math.sin(phi), Math.cos(phi) * Math.cos(lambda));
    return { ...data, button, normal };
  }

  const cityPoints = cities.map(city => createPoint(city, 'city'));

  function projectPoints(radius) {
    for (const point of [...cityPoints, ...quakePoints]) {
      const button = point.button;
      projection.copy(point.normal).applyQuaternion(planet.quaternion);
      const x = width / 2 + projection.x * radius;
      const y = height / 2 - projection.y * radius;
      const hidden = (mode === 'ai') !== Boolean(point.label) || projection.z <= 0.015 ||
        x < 0 || x > width || y < 0 || y > height;
      if (button.hidden !== hidden) button.hidden = hidden;
      if (hidden) continue;
      button.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
      if (point.label) {
        const margin = width>570 ? 182 : 90;
        const side = x < margin ? 'right' : x > width - margin ? 'left' : point.side;
        if (button.dataset.side !== side) button.dataset.side = side;
      }
      const pressed = String(point.id === selected);
      if (button.getAttribute('aria-pressed') !== pressed) button.setAttribute('aria-pressed', pressed);
    }
  }

  function draw(now) {
    frame = 0;
    const spinning = autoRotate && !pointers.size && !document.hidden;
    if (spinning && lastSpin !== null) {
      const seconds = Math.min(now - lastSpin, 100) / 1000;
      state.lon = wrap(state.lon - 6 * seconds);
      goal.lon = wrap(goal.lon - 6 * seconds);
    }
    lastSpin = spinning ? now : null;
    const animate = !preference.matches && fallbackCanvas.hidden;
    const latitude = goal.lat - state.lat;
    const longitude = wrap(goal.lon - state.lon);
    const magnification = goal.zoom - state.zoom;
    const moving = animate && (Math.abs(latitude) + Math.abs(longitude) > 0.025 || Math.abs(magnification) > 0.001);
    if (moving) {
      state.lat += latitude * 0.20;
      state.lon = wrap(state.lon + longitude * 0.20);
      state.zoom += magnification * 0.20;
    } else {
      state = { ...goal };
    }
    const radius = baseRadius * state.zoom;
    camera.zoom = radius / (height / 2);
    camera.updateProjectionMatrix();
    planet.rotation.set(state.lat * rad, -state.lon * rad, 0);
    if (!fallbackCanvas.hidden) {
      drawFallback(radius);
    } else if (renderer) {
      try {
        renderer.render(scene, camera);
      } catch {
        useFallback();
      }
    }
    if (orbitsDirty) {
      drawOrbits(rearOrbits, width, height, baseRadius, mode, false);
      drawOrbits(orbitCanvas, width, height, baseRadius, mode, true);
      orbitsDirty = false;
    }
    projectPoints(radius);
    if (moving || spinning) schedule();
  }

  const resize = new ResizeObserver(([entry]) => {
    width = Math.max(1, entry.contentRect.width);
    height = Math.max(1, entry.contentRect.height);
    baseRadius = Math.min(height * (width<540 ? 0.295 : 0.33), width * 0.405);
    const ratio = Math.min(window.devicePixelRatio || 1, 1.6);
    for (const canvas of [stars, rearOrbits, fallbackCanvas, orbitCanvas]) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      canvas.getContext('2d')?.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    camera.left = -width / height;
    camera.right = width / height;
    if (renderer && fallbackCanvas.hidden) {
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
    }
    starField(stars, width, height);
    orbitsDirty = true;
    schedule();
  });
  resize.observe(root);
  preference.addEventListener('change', schedule, { signal });
  document.addEventListener('visibilitychange', () => {
    lastSpin = null;
    if (!document.hidden) schedule();
  }, { signal });

  function zoom(factor) {
    if (!(factor > 0) || !Number.isFinite(factor)) return;
    goal.zoom = clamp(goal.zoom * factor, 0.68, 2.35);
    schedule();
  }

  function reset() {
    goal = { ...initial };
    selected = undefined;
    schedule();
  }

  function rotate(dx, dy, direct) {
    if (direct) goal = { ...state };
    goal.lon = wrap(goal.lon + dx);
    goal.lat = clamp(goal.lat + dy, -89.9, 89.9);
    if (direct) state = { ...goal };
    schedule();
  }

  target.addEventListener('pointerdown', event => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    target.focus({ preventScroll: true });
    target.setPointerCapture(event.pointerId);
    target.dataset.dragging = '';
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  }, { signal });
  target.addEventListener('pointermove', event => {
    const before = pointers.get(event.pointerId);
    if (!before) return;
    const now = { x: event.clientX, y: event.clientY };
    const adjacent = [...pointers].find(([id]) => id !== event.pointerId)?.[1];
    pointers.set(event.pointerId, now);
    if (adjacent) {
      const oldDistance = Math.hypot(before.x - adjacent.x, before.y - adjacent.y);
      if (oldDistance > 2) {
        zoom(Math.hypot(now.x - adjacent.x, now.y - adjacent.y) / oldDistance);
        state.zoom = goal.zoom;
      }
      return;
    }
    const degreesPerPixel = 83 / (baseRadius * state.zoom);
    rotate((before.x - now.x) * degreesPerPixel, (now.y - before.y) * degreesPerPixel, true);
  }, { signal });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    target.addEventListener(type, event => {
      pointers.delete(event.pointerId);
      if (!pointers.size) {
        delete target.dataset.dragging;
        schedule();
      }
    }, { signal });
  }
  root.addEventListener('wheel', event => {
    if (event.ctrlKey || (document.activeElement !== target && window.scrollY > 40)) return;
    event.preventDefault();
    const scale = event.deltaMode === 2 ? height : event.deltaMode === 1 ? 16 : 1;
    zoom(Math.exp(clamp(-event.deltaY * scale * 0.0016, -1, 1)));
  }, { passive: false, signal });
  target.addEventListener('keydown', event => {
    switch (event.key) {
      case 'ArrowLeft': rotate(-9, 0); break;
      case 'ArrowRight': rotate(9, 0); break;
      case 'ArrowUp': rotate(0, 9); break;
      case 'ArrowDown': rotate(0, -9); break;
      case '+':
      case '=': zoom(1.15); break;
      case '-': zoom(1 / 1.15); break;
      case 'Home': reset(); break;
      default: return;
    }
    event.preventDefault();
  }, { signal });

  schedule();
  return {
    setRotation(enabled) {
      autoRotate = enabled;
      lastSpin = null;
      schedule();
    },
    setMode(next) {
      if (next !== 'ai' && next !== 'earth') return;
      mode = next;
      orbitsDirty = true;
      schedule();
    },
    setEvents(events) {
      selected = undefined;
      for (const { button } of quakePoints) button.remove();
      quakePoints = events
        .filter(({ lat, lon }) => Number.isFinite(lat) && Math.abs(lat) <= 90 && Number.isFinite(lon))
        .map(event => createPoint(event, 'quake'));
      schedule();
    },
    focus(lat, lon, id) {
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
      goal.lat = clamp(lat, -89.9, 89.9);
      goal.lon = wrap(lon);
      selected = id;
      schedule();
    },
    zoom,
    reset,
    destroy() {
      destroyed = true;
      listeners.abort();
      resize.disconnect();
      cancelAnimationFrame(frame);
      renderer?.dispose();
      renderer?.forceContextLoss();
      geometry.dispose();
      surfaceMaterial.dispose();
      atmosphereMaterial.dispose();
      for (const texture of textures) texture.dispose();
      root.remove();
    },
  };
}
