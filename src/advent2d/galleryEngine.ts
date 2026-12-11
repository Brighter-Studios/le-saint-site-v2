import * as THREE from 'three';
import { loadModel, makeRenderer, makeStage, setLit, type Stage } from './ModelView';

/**
 * Every piece of the collection drawn by one WebGL canvas: each one renders into the screen box of its DOM spot,
 * so the spots can move, grow and animate with CSS and the 3D follows. One context, however many pieces.
 */

export interface Piece {
  id: string;
  url: string;
  owned: boolean;
}

interface Slot {
  piece: Piece;
  stage: Stage;
  loaded: boolean;
  lit: number;
  vel: { x: number; y: number };
  heldAt: number;
  holding: boolean;
  phase: number;
  /** Own copies, so each piece can fade on its own. */
  materials: THREE.Material[];
  mixer: THREE.AnimationMixer | null;
}

/** How much larger than its spot a piece's drawing box is. */
const PAD = 1.5;

export interface Gallery {
  setPieces(pieces: Piece[]): void;
  setActive(active: boolean): void;
  setStill(still: boolean): void;
  setFocus(id: string | null): void;
  drag(id: string, dx: number, dy: number): void;
  release(id: string): void;
  nudge(id: string, dir: 1 | -1): void;
  dispose(): void;
}

/** Opacity of an element including its ancestors, since CSS opacity does not inherit into the computed value. */
function effectiveOpacity(el: HTMLElement) {
  let o = 1;
  for (let e: HTMLElement | null = el; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity) || 0;
  return o;
}

export function createGallery(
  canvas: HTMLCanvasElement,
  spotOf: (id: string) => HTMLElement | null,
  clipOf: () => HTMLElement | null,
): Gallery {
  const renderer = makeRenderer(canvas);
  renderer.setScissorTest(true);
  const slots = new Map<string, Slot>();
  let active = false;
  let still = false;
  let focus: string | null = null;
  let raf = 0;
  let prev = performance.now();

  const resize = () => {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  const loop = (t: number) => {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (t - prev) / 1000);
    prev = t;
    if (!active) return;
    const box = canvas.getBoundingClientRect();
    const W = canvas.clientWidth;
    const H = canvas.clientHeight;
    if (!box.width || !box.height) return;
    // Screen pixels to canvas pixels, in case an ancestor is scaled (an opening animation, say).
    const kx = W / box.width;
    const ky = H / box.height;
    renderer.setScissor(0, 0, W, H);
    renderer.clear();
    const view = clipOf()?.getBoundingClientRect();
    for (const s of slots.values()) {
      if (!s.loaded) continue;
      const el = spotOf(s.piece.id);
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      // Pieces on the carousel fade out toward the edges of its window, as the plinths do; the focused one never does.
      let fade = 1;
      if (focus !== s.piece.id && view && view.width > 0) {
        const cx = r.left + r.width / 2;
        fade = THREE.MathUtils.clamp(Math.min(cx - view.left, view.right - cx) / (view.width * 0.14), 0, 1);
      }
      const opacity = effectiveOpacity(el) * fade;
      if (opacity < 0.02) continue;

      const target = s.piece.owned ? 1 : 0;
      s.lit = still ? target : s.lit + Math.sign(target - s.lit) * Math.min(Math.abs(target - s.lit), dt / 1.2);
      setLit(s.stage, s.lit * (0.55 + 0.45 * opacity));
      if (!still) s.mixer?.update(dt);
      for (const m of s.materials) m.opacity = opacity;

      const p = s.stage.pivot.rotation;
      if (!s.holding) {
        p.y += s.vel.y * dt;
        p.x += s.vel.x * dt;
        const decay = Math.pow(0.04, dt);
        s.vel.x *= decay;
        s.vel.y *= decay;
        p.x += (0.32 - p.x) * Math.min(1, dt * 1.2);
        if (!still && t - s.heldAt > 1800 && Math.abs(s.vel.y) < 0.4) p.y += (focus === s.piece.id ? 0.45 : 0.3) * dt;
      }
      // A slow float above the plinth.
      s.stage.pivot.position.y = still ? 0 : Math.sin(t / 1000 * 1.1 + s.phase) * 0.06;

      // Drawn into a box larger than the spot, zoomed out to match, so a piece turning past its spot is never cut.
      const vw = r.width * kx * PAD;
      const vh = r.height * ky * PAD;
      const vx = (r.left - box.left + r.width / 2) * kx - vw / 2;
      const vy = (r.top - box.top + r.height / 2) * ky - vh / 2;
      const sx = Math.max(0, vx);
      const sy = Math.max(0, vy);
      const sw = Math.min(W, vx + vw) - sx;
      const sh = Math.min(H, vy + vh) - sy;
      if (sw < 1 || sh < 1) continue;
      renderer.setViewport(vx, H - (vy + vh), vw, vh);
      renderer.setScissor(sx, H - (sy + sh), sw, sh);
      s.stage.camera.aspect = vw / vh;
      s.stage.camera.zoom = 1 / PAD;
      s.stage.camera.updateProjectionMatrix();
      renderer.render(s.stage.scene, s.stage.camera);
    }
  };
  raf = requestAnimationFrame(loop);

  return {
    setPieces(pieces) {
      for (const id of [...slots.keys()]) if (!pieces.some((p) => p.id === id)) slots.delete(id);
      pieces.forEach((piece, i) => {
        const cur = slots.get(piece.id);
        if (cur) {
          cur.piece = piece;
          return;
        }
        const stage = makeStage();
        stage.pivot.rotation.y = -0.7 + i * 1.3;
        const slot: Slot = { piece, stage, loaded: false, lit: piece.owned ? 1 : 0, vel: { x: 0, y: 0 }, heldAt: -Infinity, holding: false, phase: i * 1.7, materials: [], mixer: null };
        slots.set(piece.id, slot);
        loadModel(piece.url).then(
          (m) => {
            const copy = m.clone(true);
            copy.traverse((o) => {
              const mesh = o as THREE.Mesh;
              if (!mesh.isMesh) return;
              const own = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).map((mat) => {
                const c = mat.clone();
                c.transparent = true;
                slot.materials.push(c);
                return c;
              });
              mesh.material = Array.isArray(mesh.material) ? own : own[0];
            });
            stage.pivot.add(copy);
            const animations = (m as THREE.Object3D & { animations?: THREE.AnimationClip[] }).animations ?? [];
            if (animations.length) {
              slot.mixer = new THREE.AnimationMixer(copy);
              for (const clip of animations) slot.mixer.clipAction(clip).play();
            }
            slot.loaded = true;
          },
          () => {},
        );
      });
    },
    setActive(a) {
      active = a;
    },
    setStill(s) {
      still = s;
    },
    setFocus(id) {
      focus = id;
    },
    drag(id, dx, dy) {
      const s = slots.get(id);
      if (!s) return;
      const p = s.stage.pivot.rotation;
      p.y += dx * 0.011;
      p.x = THREE.MathUtils.clamp(p.x + dy * 0.008, -1.2, 1.2);
      s.vel.y = dx * 0.6;
      s.vel.x = dy * 0.4;
      s.heldAt = performance.now();
      s.holding = true;
    },
    release(id) {
      const s = slots.get(id);
      if (!s) return;
      s.heldAt = performance.now();
      s.holding = false;
    },
    nudge(id, dir) {
      const s = slots.get(id);
      if (!s) return;
      s.vel.y += dir * 3;
      s.heldAt = performance.now();
    },
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      renderer.dispose();
    },
  };
}
