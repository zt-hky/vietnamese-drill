// Shared stage for the intro film: Three.js scenes driven by film time, studio light, and live HTML pinned onto 3D planes.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { FontLoader } from "three/examples/jsm/loaders/FontLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const C = { cobalt: "#2b3ff2", pink: "#ff7aa8", mist: "#eef0fb", ink: "#12103a", leaf: "#0b7a5e", red: "#d6263c" };
const B = 0.5; // one beat at 120 BPM
const beat = (n) => n * B;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, k) => a + (b - a) * k;
// Closed-form damped spring, 0 -> 1. zeta 1 never overshoots.
function spring(t, { zeta = 0.82, freq = 2.2 } = {}) {
  if (t <= 0) return 0;
  const w = 2 * Math.PI * freq;
  if (zeta >= 1) return 1 - Math.exp(-w * t) * (1 + w * t);
  const d = w * Math.sqrt(1 - zeta * zeta);
  return 1 - Math.exp(-zeta * w * t) * (Math.cos(d * t) + ((zeta * w) / d) * Math.sin(d * t));
}
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// Value track: keys [[t, v, ease?], …], v a number or an array. ease names are GSAP eases and shape the segment that ENDS at that key.
function track(keys) {
  const e = keys.map((k) => gsap.parseEase(k[2] || "power2.inOut"));
  const at = (a, b, k) => (Array.isArray(a) ? a.map((v, i) => mix(v, b[i], k)) : mix(a, b, k));
  return (t) => {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) return at(keys[i - 1][1], keys[i][1], e[i]((t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0])));
    return keys[keys.length - 1][1];
  };
}

// Studio environment: dark or light room with soft strips. Turn it (scene.environmentRotation) to sweep highlights.
function studio(renderer, { ground = "#8b93c9", floor = "#1a1a3c", strips = 1 } = {}) {
  const s = new THREE.Scene();
  const room = new THREE.SphereGeometry(20, 48, 32), up = new THREE.Color(ground), low = new THREE.Color(floor), rgb = [];
  for (let i = 0; i < room.attributes.position.count; i++) { const k = clamp(room.attributes.position.getY(i) / 26 + 0.45), c = low.clone().lerp(up, k * k * (3 - 2 * k)); rgb.push(c.r, c.g, c.b); }
  room.setAttribute("color", new THREE.Float32BufferAttribute(rgb, 3));
  s.add(new THREE.Mesh(room, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const strip = (x, y, z, w, h, v, tint = "#ffffff") => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(v * strips), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  strip(0, 12, 2, 14, 7, 9); strip(-11, 3, 6, 2.2, 12, 11); strip(11, 2, 4, 2.2, 12, 8, "#ffe6ef"); strip(0, -11, 4, 12, 5, 1.6, "#8f9cff"); strip(3, 4, 13, 6, 2, 4);
  const g = new THREE.PMREMGenerator(renderer), rt = g.fromScene(s, 0.02);
  g.dispose();
  return rt.texture;
}

// One WebGL stage. start/end are FILM seconds; render(t, stage) gets SCENE seconds (t = film time - start).
function stage(canvas, { start = 0, end = 1e9, fov = 28, env = {}, render, exposure = 1, shadows = true, ratio = 1 }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(ratio); renderer.setSize(1920, 1080, false);
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = exposure;
  renderer.shadowMap.enabled = shadows; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(fov, 16 / 9, 0.05, 200);
  if (env) scene.environment = studio(renderer, env);
  const pins = [], S = { THREE, renderer, scene, camera, pins, start, end };
  // Look from an orbit: target [x,y,z], yaw/pitch in degrees, dist in world units, roll in degrees.
  S.look = ({ target = [0, 0, 0], yaw = 0, pitch = 0, dist = 10, roll = 0, fov: f }) => {
    const y = (yaw * Math.PI) / 180, p = (pitch * Math.PI) / 180;
    camera.position.set(target[0] + dist * Math.sin(y) * Math.cos(p), target[1] + dist * Math.sin(p), target[2] + dist * Math.cos(y) * Math.cos(p));
    // straight down: keep the screen's up direction defined
    camera.up.set(0, Math.abs(pitch) > 89.5 ? 0 : 1, Math.abs(pitch) > 89.5 ? -Math.sign(pitch) : 0);
    camera.lookAt(...target); camera.rotateZ((roll * Math.PI) / 180);
    if (f) camera.fov = f;
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  };
  // Pin a real HTML element (w x h CSS px) onto a W x H world plane carried by an Object3D. Text stays sharp and animatable.
  S.pin = (el, object, W, H, { offset = [0, 0, 0], cull = true } = {}) => {
    el.style.position = "absolute"; el.style.left = el.style.top = "0"; el.style.transformOrigin = "0 0";
    pins.push({ el, object, W, H, w: el.offsetWidth, h: el.offsetHeight, offset, cull });
  };
  const V = new THREE.Matrix4().set(960, 0, 0, 960, 0, -540, 0, 540, 0, 0, 0, 0, 0, 0, 0, 1);
  S.project = (v) => { const p = new THREE.Vector3(...v).project(camera); return [(p.x + 1) * 960, (1 - p.y) * 540]; };
  S.draw = (t) => {
    render(t, S);
    scene.updateMatrixWorld(true);
    renderer.render(scene, camera);
    const PV = new THREE.Matrix4().multiplyMatrices(V, camera.projectionMatrix).multiply(camera.matrixWorldInverse);
    for (const p of pins) {
      const L = new THREE.Matrix4().set(p.W / p.w, 0, 0, p.offset[0] - p.W / 2, 0, -p.H / p.h, 0, p.offset[1] + p.H / 2, 0, 0, 1, p.offset[2], 0, 0, 0, 1);
      const M = new THREE.Matrix4().multiplyMatrices(PV, p.object.matrixWorld).multiply(L), e = M.elements;
      // facing test on the projected corners: the back of a plane hides its page
      const pt = (x, y) => { const w = e[3] * x + e[7] * y + e[15]; return [(e[0] * x + e[4] * y + e[12]) / w, (e[1] * x + e[5] * y + e[13]) / w, w]; };
      const a = pt(0, 0), b = pt(p.w, 0), c = pt(0, p.h), front = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0 && a[2] > 0 && b[2] > 0 && c[2] > 0;
      p.el.style.visibility = !p.cull || front ? "inherit" : "hidden";
      const k = e[15];
      p.el.style.transform = `matrix3d(${[e[0], e[1], 0, e[3], e[4], e[5], 0, e[7], 0, 0, 1, 0, e[12], e[13], 0, e[15]].map((v) => +(v / k).toFixed(9)).join(",")})`;
    }
  };
  let last = null;
  const onSeek = (film) => { if (film < start - 1e-6 || film >= end || film === last) return; last = film; S.draw(film - start); };
  window.addEventListener("hf-seek", (ev) => onSeek(ev.detail.time));
  S.ready = () => { window.__hf = window.__hf || {}; (window.__hf.buildReady = window.__hf.buildReady || {})["kit" + start + canvas.id] = renderer.compileAsync(scene, camera).then(() => { S.draw(0); const g = renderer.getContext(); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4)); }); };
  return S;
}

function rounded(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  return s;
}
// Flat rounded card with UVs 0..1, thickness optional. Good for paper, cards, menus.
function card(w, h, { r = 0.06, depth = 0.01, bevel = 0.003, segments = 24 } = {}) {
  const g = new THREE.ExtrudeGeometry(rounded(w, h, r), { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: segments });
  g.translate(0, 0, -depth);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  return g;
}
// The film's travelling dot: a pink glass bead. Lies flat like a tone mark, or is a full sphere (flat = 1).
function dot(radius = 0.1, { color = C.pink, flat = 1 } = {}) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(radius, 96, 64), new THREE.MeshPhysicalMaterial({ color, roughness: 0.32, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04, emissive: "#ff3d80", emissiveIntensity: 0.16, envMapIntensity: 0.7 }));
  m.scale.z = flat; m.castShadow = true;
  return m;
}
// Invisible floor/wall that only catches shadow.
function shadowPlane(size = 40, opacity = 0.22) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.ShadowMaterial({ opacity, color: "#0a0930" })); m.receiveShadow = true; return m;
}
function key({ pos = [4, 7, 6], intensity = 2.6, size = 5, color = "#fff6ee", soft = 6 } = {}) {
  const l = new THREE.DirectionalLight(color, intensity); l.position.set(...pos); l.castShadow = true;
  l.shadow.mapSize.set(2048, 2048); l.shadow.radius = soft; l.shadow.blurSamples = 16; l.shadow.bias = -0.0004; l.shadow.normalBias = 0.01;
  Object.assign(l.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 0.1, far: 40 });
  return l;
}
function texture(img, { color = true } = {}) {
  const t = new THREE.Texture(img); if (color) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; t.needsUpdate = true; return t;
}
// Load pictures before the first frame: await KIT.images({ pho: "assets/img/pho.webp" })
const images = (map) => Promise.all(Object.entries(map).map(async ([k, src]) => { const i = new Image(); i.src = src; await i.decode(); return [k, i]; })).then(Object.fromEntries);

// The request to Claude that opens a chapter: a pink dot, then the text typed in at most 0.6 s. Returns the element.
// <div class="k-ask" id="x-ask"><i></i><span>Viết menu cho quán phở</span></div>   KIT.ask(tl, "#x-ask", 0.1)
function ask(tl, sel, at = 0, { dur } = {}) {
  const el = document.querySelector(sel), span = el.querySelector("span"), text = span.textContent, D = dur || Math.min(0.6, text.length * 0.022);
  span.innerHTML = [...text.normalize("NFC")].map((c) => `<b>${c === " " ? "&nbsp;" : c}</b>`).join("");
  tl.fromTo(el.querySelector("i"), { scale: 0 }, { scale: 1, duration: 0.4, ease: "back.out(1.6)" }, at);
  tl.fromTo(span.children, { opacity: 0 }, { opacity: 1, duration: 0.01, stagger: D / text.length }, at + 0.12);
  return el;
}

window.THREE = THREE;
window.KIT = { C, B, beat, clamp, mix, spring, rng, track, studio, stage, rounded, card, dot, shadowPlane, key, texture, images, ask, mergeGeometries, RoundedBoxGeometry, FontLoader };
