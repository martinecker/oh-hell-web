import * as THREE from 'three/webgpu';
import { float, mix, positionLocal, smoothstep, texture, uniform, uv, vec2, vec4 } from 'three/tsl';
import { CARD_H, CARD_W, drawCard, loadLettering, outline, type Cut, type Deck } from './decks';
import { easeInOut, type Clock, type Ease } from './tween';

/** World size of a card. Everything on the table is measured against this. */
export const CARD_WIDTH = 1;
export const CARD_HEIGHT = CARD_H / CARD_W;
export const CARD_THICKNESS = 0.012;

const COLS = 10;
const ROWS = 6;
const BACK_CELL = 54;
const BLANK_CELL = 55;

export interface Pose {
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  scale: number;
}

export interface MoveOptions {
  duration?: number;
  delay?: number;
  /** Height of the hop on the way, in world units. */
  arc?: number;
  ease?: Ease;
}

export interface CardArt {
  geometries: THREE.BufferGeometry[];
  blank: THREE.BufferGeometry;
  material: THREE.Material;
  haloGeometry: THREE.BufferGeometry;
  haloMaterial: THREE.Material;
  /** Reprints all 54 cards in another style, wherever they are. */
  setDeck(deck: Deck): Promise<void>;
}

/** How strongly the light-giving inks of a deck shine. */
const GLOW = 0.75;

export async function createCardArt(resolution: number, anisotropy: number, first: Deck): Promise<CardArt> {
  const cellW = Math.round(408 * resolution);
  const cellH = Math.round(571 * resolution);
  const color = atlas(cellW, cellH);
  color.colorSpace = THREE.SRGBColorSpace;
  const mask = atlas(cellW >> 1, cellH >> 1);
  for (const t of [color, mask]) t.anisotropy = anisotropy;

  const geometries = Array.from({ length: 54 }, () => new THREE.BufferGeometry());
  const blank = new THREE.BufferGeometry();
  const cut = uniform(new THREE.Vector2());
  let shaped: Cut | null | undefined = null;
  const cutCards = (to: Cut | undefined) => {
    if (to === shaped) return;
    shaped = to;
    geometries.forEach((g, i) => shapeCard(g, i, to));
    shapeCard(blank, BLANK_CELL, to);
    cut.value.set(to?.side ?? 0, to?.end ?? 0).divideScalar(CARD_W);
  };

  let wanted: Deck | null = null;
  const setDeck = async (deck: Deck) => {
    if (deck === wanted) return;
    wanted = deck;
    await loadLettering(deck);
    if (deck !== wanted) return; // changed their mind in the meantime
    print(color, deck, false);
    print(mask, deck, true);
    cutCards(deck.cut);
  };
  await setDeck(first);

  const material = new THREE.MeshStandardNodeMaterial();
  const dim = uniform(1).onObjectUpdate(({ object }) => cardOf(object).dim);
  const lift = uniform(0).onObjectUpdate(({ object }) => cardOf(object).lit);
  const ink = texture(color, uv()).rgb;
  const gold = texture(mask, uv()).r;
  const light = texture(mask, uv()).g;
  material.colorNode = vec4(ink.mul(dim), 1);
  material.metalnessNode = gold.mul(0.6);
  material.roughnessNode = mix(float(0.82), float(0.34), gold);
  material.emissiveNode = ink.mul(lift.add(light.mul(GLOW))).mul(dim);

  const haloMaterial = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const glow = uniform(0).onObjectUpdate(({ object }) => cardOf(object).glow);
  const glowColor = uniform(new THREE.Color()).onObjectUpdate(({ object }) => cardOf(object).glowColor);
  const spot = positionLocal.xy.abs();
  const bow = spot.yx.div(vec2(CARD_HEIGHT / 2, CARD_WIDTH / 2)).min(1).pow(2).mul(cut);
  const p = spot.add(bow).sub(vec2(CARD_WIDTH / 2 - 0.06, CARD_HEIGHT / 2 - 0.06));
  const distance = p.max(0).length().sub(0.06);
  haloMaterial.colorNode = vec4(glowColor.rgb, smoothstep(0.26, 0, distance).pow(2.2).mul(glow));

  return {
    geometries,
    blank,
    material,
    haloGeometry: new THREE.PlaneGeometry(CARD_WIDTH + 0.6, CARD_HEIGHT + 0.6),
    haloMaterial,
    setDeck,
  };
}

function atlas(cellW: number, cellH: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = cellW * COLS;
  canvas.height = cellH * ROWS;
  const tex = new THREE.CanvasTexture(canvas);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

function print(tex: THREE.CanvasTexture, deck: Deck, mask: boolean): void {
  const canvas = tex.image as HTMLCanvasElement;
  const cellW = canvas.width / COLS;
  const cellH = canvas.height / ROWS;
  const ctx = canvas.getContext('2d')!;
  for (let i = 0; i < COLS * ROWS; i++) {
    ctx.save();
    ctx.beginPath();
    ctx.rect((i % COLS) * cellW, Math.floor(i / COLS) * cellH, cellW, cellH);
    ctx.clip();
    ctx.translate((i % COLS) * cellW, Math.floor(i / COLS) * cellH);
    ctx.scale(cellW / CARD_W, cellH / CARD_H);
    if (i <= BACK_CELL) drawCard(ctx, deck, i === BACK_CELL ? null : i, mask);
    else {
      ctx.fillStyle = mask ? '#000' : deck.edge;
      ctx.fillRect(0, 0, CARD_W, CARD_H);
    }
    ctx.restore();
  }
  tex.needsUpdate = true;
}

/** A thin rounded slab whose front, back and edge all read from the one atlas. */
function shapeCard(g: THREE.BufferGeometry, cell: number, cut: Cut | undefined): void {
  const rim = outline(cut).map(([x, y]) => [x / CARD_W, y / CARD_W] as const);

  const position: number[] = [];
  const normal: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const toUv = (c: number, x: number, y: number): [number, number] => [
    ((c % COLS) + x / CARD_WIDTH + 0.5) / COLS,
    1 - (Math.floor(c / COLS) + 0.5 - y / CARD_HEIGHT) / ROWS,
  ];
  const push = (x: number, y: number, z: number, nx: number, ny: number, nz: number, c: number, ux: number, uy: number) => {
    position.push(x, y, z);
    normal.push(nx, ny, nz);
    uvs.push(...toUv(c, ux, uy));
    return position.length / 3 - 1;
  };

  const n = rim.length;
  const z = CARD_THICKNESS / 2;
  for (const side of [1, -1]) {
    const c = side > 0 ? cell : BACK_CELL;
    const centre = push(0, 0, side * z, 0, 0, side, c, 0, 0);
    rim.forEach(([x, y]) => push(x, y, side * z, 0, 0, side, c, side * x, y));
    for (let i = 0; i < n; i++) {
      const a = centre + 1 + i;
      const b = centre + 1 + ((i + 1) % n);
      indices.push(centre, side > 0 ? a : b, side > 0 ? b : a);
    }
  }
  rim.forEach(([x, y], i) => {
    const [x2, y2] = rim[(i + 1) % n]!;
    const len = Math.hypot(x2 - x, y2 - y) || 1;
    const nx = (y2 - y) / len;
    const ny = -(x2 - x) / len;
    const a = push(x, y, z, nx, ny, 0, BLANK_CELL, 0, 0);
    push(x, y, -z, nx, ny, 0, BLANK_CELL, 0, 0);
    push(x2, y2, z, nx, ny, 0, BLANK_CELL, 0, 0);
    push(x2, y2, -z, nx, ny, 0, BLANK_CELL, 0, 0);
    indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
  });

  // The outline always has as many points, so a new cut only moves the ones that are there.
  for (const [name, values, size] of [['position', position, 3], ['normal', normal, 3], ['uv', uvs, 2]] as const) {
    const old = g.getAttribute(name) as THREE.BufferAttribute | undefined;
    if (old) {
      old.copyArray(values);
      old.needsUpdate = true;
    } else g.setAttribute(name, new THREE.Float32BufferAttribute(values, size));
  }
  if (!g.index) g.setIndex(indices);
  g.computeBoundingSphere();
}

const cardOf = (o: THREE.Object3D | null | undefined): Card3D => o!.userData.card as Card3D;

/**
 * One physical card. `face` stays null while nobody on this device may see
 * it, in which case its front really is blank rather than merely turned away.
 */
export class Card3D {
  readonly mesh: THREE.Mesh;
  readonly halo: THREE.Mesh;
  face: number | null = null;

  // Read by the shaders every frame.
  dim = 1;
  lit = 0;
  glow = 0;
  readonly glowColor = new THREE.Color('#ffb84a');

  // Eased towards every frame.
  dimTarget = 1;
  litTarget = 0;
  glowTarget = 0;

  readonly pose: Pose = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), scale: 1 };
  /** Added on top of the pose, for hovering. Eased towards `nudgeTarget`. */
  readonly nudge = new THREE.Vector3();
  readonly nudgeTarget = new THREE.Vector3();
  zoom = 1;
  zoomTarget = 1;

  private motion: { cancel(): void } | null = null;
  /** Set while the card is held up in front of the camera: its pose is then in camera space. */
  private holder: THREE.Object3D | null = null;

  constructor(private art: CardArt, private clock: Clock) {
    this.mesh = new THREE.Mesh(art.blank, art.material);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.halo = new THREE.Mesh(art.haloGeometry, art.haloMaterial);
    this.halo.position.z = -CARD_THICKNESS;
    this.halo.visible = false;
    this.halo.renderOrder = 1;
    this.mesh.add(this.halo);
    this.mesh.userData.card = this;
    this.halo.userData.card = this;
  }

  setFace(face: number | null): void {
    this.face = face;
    this.mesh.geometry = face === null ? this.art.blank : this.art.geometries[face]!;
  }

  /** Changes what the pose is relative to, without a visible jump. Follow it with a move. */
  holdTo(holder: THREE.Object3D | null): void {
    if (holder === this.holder) return;
    this.motion?.cancel();
    this.motion = null;
    const turn = new THREE.Quaternion();
    const { position, quaternion } = this.pose;
    if (this.holder) {
      this.holder.getWorldQuaternion(turn);
      position.applyMatrix4(this.holder.matrixWorld);
      for (const v of [this.nudge, this.nudgeTarget]) v.applyQuaternion(turn);
      quaternion.premultiply(turn);
    }
    if (holder) {
      holder.getWorldQuaternion(turn).invert();
      position.applyMatrix4(holder.matrixWorld.clone().invert());
      for (const v of [this.nudge, this.nudgeTarget]) v.applyQuaternion(turn);
      quaternion.premultiply(turn);
    }
    this.holder = holder;
  }

  snap(to: Pose): void {
    this.motion?.cancel();
    this.motion = null;
    this.pose.position.copy(to.position);
    this.pose.quaternion.copy(to.quaternion);
    this.pose.scale = to.scale;
  }

  moveTo(to: Pose, { duration = 0.5, delay = 0, arc = 0, ease = easeInOut }: MoveOptions = {}): Promise<void> {
    this.motion?.cancel();
    const p0 = this.pose.position.clone();
    const q0 = this.pose.quaternion.clone();
    const s0 = this.pose.scale;
    const p1 = to.position.clone();
    const q1 = to.quaternion.clone();
    const motion = this.clock.animate(
      duration,
      (t) => {
        const k = ease(t);
        this.pose.position.lerpVectors(p0, p1, k);
        this.pose.position.y += arc * 4 * t * (1 - t);
        this.pose.quaternion.slerpQuaternions(q0, q1, Math.min(1, Math.max(0, k)));
        this.pose.scale = s0 + (to.scale - s0) * k;
      },
      delay,
    );
    this.motion = motion;
    return motion;
  }

  update(dt: number): void {
    const k = 1 - Math.exp(-dt * 14);
    this.dim += (this.dimTarget - this.dim) * k;
    this.lit += (this.litTarget - this.lit) * k;
    this.glow += (this.glowTarget - this.glow) * k;
    this.nudge.lerp(this.nudgeTarget, k);
    this.zoom += (this.zoomTarget - this.zoom) * k;
    this.halo.visible = this.glow > 0.01;
    this.mesh.position.copy(this.pose.position).add(this.nudge);
    this.mesh.quaternion.copy(this.pose.quaternion);
    if (this.holder) {
      this.mesh.position.applyMatrix4(this.holder.matrixWorld);
      this.mesh.quaternion.premultiply(this.holder.quaternion);
    }
    this.mesh.scale.setScalar(this.pose.scale * this.zoom);
  }
}
