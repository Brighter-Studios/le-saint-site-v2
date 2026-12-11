import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/**
 * A collectible in 3D. The silhouette is the same model with every light off:
 * `lit` fades the lights in, so a reveal is the black shape catching the light.
 */

const loader = new GLTFLoader();
const cache = new Map<string, Promise<THREE.Object3D>>();

/** Loads a model once, centred on the origin and scaled to fit a 1.6 unit box. */
export function loadModel(url: string): Promise<THREE.Object3D> {
  let p = cache.get(url);
  if (!p) {
    p = loader.loadAsync(url).then((gltf) => {
      const root = gltf.scene;
      // The piece sits in its own group, so a transform on the file's root cannot skew the centring.
      const inner = new THREE.Group();
      inner.add(root);
      const wrap = new THREE.Group();
      wrap.add(inner);
      wrap.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(inner, true);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      inner.position.sub(center);
      wrap.scale.setScalar(1.6 / Math.max(size.x, size.y, size.z, 1e-6));
      // The file's own animations (a background of sparkles, rings, a halo) are played by each copy.
      wrap.animations = gltf.animations;
      return wrap;
    });
    p.catch(() => cache.delete(url));
    cache.set(url, p);
  }
  return p;
}

export interface Stage {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  pivot: THREE.Group;
  lights: [THREE.Light, number][];
}

export function makeStage(): Stage {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
  camera.position.set(0, 0.15, 3.6);
  camera.lookAt(0, 0, 0);
  const hemi = new THREE.HemisphereLight(0xf4e8ff, 0x2a1d55, 1.4);
  const key = new THREE.DirectionalLight(0xfff2e6, 2.6);
  key.position.set(2.5, 3, 4);
  const rim = new THREE.DirectionalLight(0xd2b8ff, 2.2);
  rim.position.set(-3, 1.5, -2.5);
  const fill = new THREE.DirectionalLight(0xffc4e6, 0.8);
  fill.position.set(-2, -1.5, 3);
  scene.add(hemi, key, rim, fill);
  const pivot = new THREE.Group();
  pivot.rotation.set(0.32, -0.7, 0);
  scene.add(pivot);
  return { scene, camera, pivot, lights: [hemi, key, rim, fill].map((l) => [l, l.intensity] as [THREE.Light, number]) };
}

export function setLit(stage: Stage, lit: number) {
  for (const [l, base] of stage.lights) l.intensity = base * lit;
  // A self-lit (emissive) face would glow through the silhouette: its glow follows the lights too.
  stage.pivot.traverse((o) => {
    const mats = (o as THREE.Mesh).material;
    if (!mats) return;
    for (const m of Array.isArray(mats) ? mats : [mats]) {
      if (!(m as THREE.MeshStandardMaterial).emissive) continue;
      const std = m as THREE.MeshStandardMaterial;
      if (std.userData.baseEmissive === undefined) std.userData.baseEmissive = std.emissiveIntensity;
      std.emissiveIntensity = std.userData.baseEmissive * lit;
    }
  });
}

export function makeRenderer(canvas?: HTMLCanvasElement) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: !canvas });
  r.setClearColor(0x000000, 0);
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.05;
  return r;
}

interface Props {
  url: string;
  /** 1 lit, 0 a black silhouette; changes fade over `fade` seconds. */
  lit: number;
  fade?: number;
  /** Renders only while true. */
  active: boolean;
  /** Drag to turn. */
  interactive?: boolean;
  /** Turns by itself while nobody holds it. */
  autoRotate?: boolean;
  /** Starts small and spinning fast, then settles: used by the unlock reveal. */
  intro?: boolean;
  still?: boolean;
  className?: string;
  label?: string;
  /** The canvas is this much larger than the piece's box (CSS sets that); the camera zooms out to match. */
  pad?: number;
}

export default function ModelView({ url, lit, fade = 1.4, active, interactive = false, autoRotate = true, intro = false, still = false, className, label, pad = 1 }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef({ lit, active, autoRotate, still, fade });
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  useEffect(() => {
    live.current = { lit, active, autoRotate, still, fade };
  });

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const renderer = makeRenderer(el);
    const stage = makeStage();
    stage.camera.zoom = 1 / pad;
    let raf = 0;
    let disposed = false;
    let model: THREE.Object3D | null = null;
    let mixer: THREE.AnimationMixer | null = null;
    let curLit = intro ? 0 : live.current.lit;
    const grow = intro && !live.current.still;
    let base = 1;
    let bornAt = -1;
    let spin = intro && !live.current.still ? 14 : 0;
    const vel = { x: 0, y: 0 };
    let drag: { id: number; x: number; y: number } | null = null;
    let lastTouch = -Infinity;
    setLit(stage, curLit);

    const resize = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      renderer.setSize(w, h, false);
      stage.camera.aspect = w / h;
      stage.camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    loadModel(url).then(
      (m) => {
        if (disposed) return;
        model = m.clone(true);
        if (model.animations.length) {
          mixer = new THREE.AnimationMixer(model);
          for (const clip of model.animations) mixer.clipAction(clip).play();
          mixer.update(0);
        }
        base = model.scale.x;
        if (grow) model.scale.setScalar(base * 0.001);
        stage.pivot.add(model);
        setState('ready');
      },
      () => !disposed && setState('error'),
    );

    let prev = performance.now();
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (t - prev) / 1000);
      prev = t;
      const L = live.current;
      if (!L.active || !model) return;
      if (mixer && !L.still) mixer.update(dt);
      const target = L.lit;
      if (L.still || L.fade <= 0) curLit = target;
      else curLit += Math.sign(target - curLit) * Math.min(Math.abs(target - curLit), dt / L.fade);
      setLit(stage, curLit);
      if (grow && bornAt !== Infinity) {
        if (bornAt < 0) bornAt = t;
        // Ease-out-back: a pop that overshoots a little, then settles.
        const k = Math.min(1, (t - bornAt) / 1100);
        const c = 1.9;
        const s = 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2);
        model.scale.setScalar(base * Math.max(0.001, s));
        if (k >= 1) bornAt = Infinity;
      }
      const p = stage.pivot.rotation;
      if (!drag) {
        p.y += vel.y * dt;
        p.x += vel.x * dt;
        const decay = Math.pow(0.04, dt);
        vel.x *= decay;
        vel.y *= decay;
        // Tilts back toward a pleasant three-quarter view.
        p.x += (0.32 - p.x) * Math.min(1, dt * 1.2);
        if (L.autoRotate && !L.still && Math.abs(vel.y) < 0.4 && t - lastTouch > 1800) p.y += 0.45 * dt;
      }
      if (spin > 0.05) {
        p.y += spin * dt;
        spin *= Math.pow(0.18, dt);
      }
      renderer.render(stage.scene, stage.camera);
    };
    raf = requestAnimationFrame(loop);

    const down = (e: PointerEvent) => {
      if (!interactive || drag) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
      el.setPointerCapture(e.pointerId);
      vel.x = vel.y = 0;
      spin = 0;
    };
    const move = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      drag.x = e.clientX;
      drag.y = e.clientY;
      const p = stage.pivot.rotation;
      p.y += dx * 0.011;
      p.x = THREE.MathUtils.clamp(p.x + dy * 0.008, -1.2, 1.2);
      vel.y = dx * 0.6;
      vel.x = dy * 0.4;
      lastTouch = performance.now();
    };
    const up = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      drag = null;
      lastTouch = performance.now();
    };
    const key = (e: KeyboardEvent) => {
      if (!interactive || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
      e.preventDefault();
      vel.y += e.key === 'ArrowLeft' ? -3 : 3;
      lastTouch = performance.now();
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('keydown', key);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.removeEventListener('keydown', key);
      renderer.dispose();
    };
    // pad is read once, like url.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, intro, interactive]);

  return (
    <div className={`bv-model is-${state}${interactive ? ' is-interactive' : ''}${className ? ` ${className}` : ''}`}>
      <canvas
        ref={canvas}
        className="bv-model__canvas"
        tabIndex={interactive ? 0 : -1}
        role="img"
        aria-label={label ? `${label}${interactive ? '. Drag, or use the left and right arrow keys, to turn it.' : ''}` : undefined}
      />
      {state === 'error' && <span className="bv-model__error">The model could not load.</span>}
    </div>
  );
}
