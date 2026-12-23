import * as THREE from 'three/webgpu';
import { CARD_HEIGHT, CARD_THICKNESS, type Pose } from './cards3d';
import type { Stage } from './stage';

/** Distance of the player's own hand from the camera. */
const HAND_DISTANCE = 3.2;
const HALF_TURN = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);

export interface Insets {
  top: number;
  bottom: number;
}

/** Where one card of the player's own hand sits, in CSS pixels. */
export interface HandSlot {
  x: number;
  y: number;
  w: number;
  h: number;
  angle: number;
}

const lerp = THREE.MathUtils.lerp;

/**
 * Turns a viewport into a table: how the camera stands and where every kind
 * of card goes. Seats are relative here, 0 is whoever looks at the screen and
 * play continues clockwise, so 1 sits to the left.
 */
export class Layout {
  rx = 5;
  rz = 4;
  /** The bid panel covers part of the table, and the deck has to stay clear of it. */
  bidding = false;
  /** 0 = tall phone, 1 = wide screen. */
  private wide = 1;
  private players = 4;
  private insets: Insets = { top: 0, bottom: 0 };

  constructor(private stage: Stage) {}

  update(players: number, insets: Insets): void {
    const { width, height } = this.stage;
    this.players = players;
    this.insets = insets;
    this.wide = THREE.MathUtils.smoothstep(width / height, 0.62, 1.45);
    this.rx = lerp(2.75, 4.9, this.wide);
    this.rz = lerp(4.3, 3.5, this.wide);
    this.aimCamera();
  }

  /** Top edge of the player's hand in CSS pixels. */
  get handTop(): number {
    const slots = this.handSlots(10);
    return Math.min(...slots.map((s) => s.y - s.h / 2));
  }

  handSlots(n: number): HandSlot[] {
    const { width, height } = this.stage;
    const portrait = width < height * 0.8;
    const floor = height - this.insets.bottom;
    const slots: HandSlot[] = [];
    if (portrait) {
      const w = Math.min(width * 0.235, 150, height * 0.14);
      const h = w * CARD_HEIGHT;
      const rows = n > 6 ? [Math.ceil(n / 2), Math.floor(n / 2)] : [n];
      rows.forEach((count, row) => {
        const step = count > 1 ? Math.min(w * 0.96, (width - 20 - w) / (count - 1)) : 0;
        const y = floor - h * 0.5 - 8 - (rows.length - 1 - row) * h * 0.6;
        for (let i = 0; i < count; i++) {
          const k = i - (count - 1) / 2;
          slots.push({ x: width / 2 + k * step, y: y + k * k * 0.7, w, h, angle: -k * 0.012 });
        }
      });
      return slots;
    }
    const h = Math.min(Math.max(height * 0.3, 118), 330);
    const w = h / CARD_HEIGHT;
    const room = Math.min(width * 0.62, width - 420);
    const step = n > 1 ? Math.min(w * 0.7, (Math.max(room, w * 3) - w) / (n - 1)) : 0;
    for (let i = 0; i < n; i++) {
      const k = i - (n - 1) / 2;
      slots.push({ x: width / 2 + k * step, y: floor - h * (height < 480 ? 0.3 : 0.41) + k * k * h * 0.0045, w, h, angle: -k * 0.026 });
    }
    return slots;
  }

  handPose(slot: HandSlot, i: number, faceUp: boolean): Pose {
    const { camera, width, height } = this.stage;
    const d = HAND_DISTANCE - i * 0.012;
    const u = this.stage.unitsPerPixel(d);
    const position = new THREE.Vector3((slot.x - width / 2) * u, (height / 2 - slot.y) * u, -d).applyMatrix4(camera.matrixWorld);
    const quaternion = camera.quaternion.clone().multiply(new THREE.Quaternion().setFromAxisAngle(Z, slot.angle));
    if (!faceUp) quaternion.multiply(HALF_TURN);
    return { position, quaternion, scale: slot.w * u };
  }

  /** World offset that raises a hand card by `px` pixels, optionally in front of its neighbours. */
  handLift(px: number, front: boolean): THREE.Vector3 {
    const u = this.stage.unitsPerPixel(HAND_DISTANCE);
    return new THREE.Vector3(0, px * u, front ? 0.16 : 0).applyQuaternion(this.stage.camera.quaternion);
  }

  /** Where a seat holds its cards. */
  seat(rel: number): THREE.Vector3 {
    const side = this.rx * 0.9;
    if (rel === 0) return new THREE.Vector3(0, 0, this.rz);
    if (this.players === 3) return new THREE.Vector3(rel === 1 ? -side : side, 0, -this.rz * 0.3);
    return [new THREE.Vector3(-side, 0, -0.35), new THREE.Vector3(0, 0, -this.rz * 0.97), new THREE.Vector3(side, 0, -0.35)][rel - 1]!;
  }

  opponentPose(rel: number, i: number, n: number): Pose {
    const at = this.seat(rel);
    const scale = lerp(0.56, 0.74, this.wide);
    const k = i - (n - 1) / 2;
    const spread = Math.min(0.3, 1.5 / Math.max(1, n - 1)) * scale;
    // Fronts look at the owner; the whole fan is turned a little towards the camera.
    const away = Math.atan2(at.x * 0.55, at.z - 4.2);
    const base = new THREE.Quaternion()
      .setFromAxisAngle(Y, away)
      .multiply(new THREE.Quaternion().setFromAxisAngle(X, 0.42));
    const offset = new THREE.Vector3(k * spread, -Math.abs(k * k) * 0.012 * scale, -i * 0.014).applyQuaternion(base);
    return {
      position: at.clone().add(new THREE.Vector3(0, 0.78 * scale + 0.28, 0)).add(offset),
      quaternion: base.multiply(new THREE.Quaternion().setFromAxisAngle(Z, -k * Math.min(0.075, 0.5 / n))),
      scale,
    };
  }

  trickPose(rel: number, order: number, jitter: number): Pose {
    const spots: [number, number][] =
      this.players === 3 ? [[0, 0.72], [-0.98, -0.46], [0.98, -0.46]] : [[0, 0.76], [-1.1, 0], [0, -0.76], [1.1, 0]];
    const [x, z] = spots[rel]!;
    return flat(x, 0.02 + order * CARD_THICKNESS * 1.3, z + this.trickZ, jitter * 0.11, true);
  }

  private get trickZ(): number {
    return lerp(1.3, 0.15, this.wide);
  }

  /**
   * The deck and the trump card lie to the left of whoever deals (`dealer` is
   * a relative seat), between them and the player who bids first.
   */
  private stockSpot(dealer: number): { deck: [number, number]; trump: [number, number]; scale: number } {
    const w = this.wide;
    // Play goes clockwise, so left of the viewer is the near left corner and left of the last seat the near right one.
    const far = dealer > 0 && dealer < this.players - 1;
    const side = dealer < 2 && dealer < this.players - 1 ? -1 : 1;
    if (far) {
      const x = this.players === 3 ? lerp(1.45, 2.6, w) : lerp(1.75, 2.95, w);
      const z = lerp(-2.45, this.players === 3 ? -2 : -1.75, w);
      return { deck: [side * x, z], trump: [side * (x - 1.14), z], scale: 1 };
    }
    // The near corners share their space with the trick and the bid panel. On a tall screen both
    // cards lie above the panel until the trick needs that room, on a wide one the trump card lies outside.
    if (w < 0.5 && this.bidding) return { deck: [side * 2.2, 0.95], trump: [side * 1.36, 0.95], scale: 0.7 };
    if (w < 0.5) return { deck: [side * 2.2, 2.12], trump: [side * 2.2, 1.06], scale: 0.7 };
    if (this.stage.height < 480) return { deck: [side * 3.8, 1.2], trump: [side * 4.6, 1.2], scale: 0.72 };
    return { deck: [side * 2.65, 1.2], trump: [side * 3.67, 1.2], scale: 0.9 };
  }

  stockPose(dealer: number, i: number, jitter: number): Pose {
    const { deck: [x, z], scale } = this.stockSpot(dealer);
    const pose = flat(x + jitter * 0.012, (i + 0.5) * CARD_THICKNESS * scale, z, jitter * 0.03, false);
    pose.scale = scale;
    return pose;
  }

  trumpPose(dealer: number): Pose {
    const { trump: [x, z], scale } = this.stockSpot(dealer);
    const pose = flat(x, CARD_THICKNESS, z, -0.03, true);
    pose.scale = scale;
    return pose;
  }

  /** Won tricks lie face down in front of their owner, alternating crosswise, clear of the deck. */
  pilePose(rel: number, dealer: number, trick: number, i: number): Pose {
    const w = this.wide;
    let x: number;
    let z: number;
    if (rel === 0) {
      x = lerp(1.95, 3.1, w) * (dealer === this.players - 1 ? -1 : 1);
      z = lerp(2.15, 1.35, w);
    } else if (rel === 2 && this.players === 4) {
      x = lerp(1.3, 0, w) * (dealer === 2 ? -1 : 1);
      z = lerp(-2.6, -2.1, w);
    } else {
      x = lerp(this.players === 3 ? 0.7 : 0.95, 2.6, w) * (rel === 1 ? -1 : 1);
      z = lerp(-1, -0.3, w);
    }
    const pose = flat(x + trick * 0.05, (trick * this.players + i + 0.5) * CARD_THICKNESS * 0.62, z + trick * 0.03, trick % 2 ? 1.45 : -0.1, false);
    pose.scale = 0.62;
    return pose;
  }

  /** A point in CSS pixels where the name plate of an opponent belongs. */
  plate(rel: number): { x: number; y: number } {
    const at = this.seat(rel);
    const p = this.stage.toScreen(at.clone().add(new THREE.Vector3(0, 0.12, rel === 2 && this.players === 4 ? 0.45 : 0.55)));
    // On a phone lying on its side, clear the middle for the bid panel.
    if (this.stage.height < 480 && this.wide > 0.9) p.x += Math.sign(at.x) * 58;
    return p;
  }

  /** Stands the camera back until the table fits between the top bar and the hand. */
  private aimCamera(): void {
    const { camera, width, height } = this.stage;
    camera.fov = lerp(40, 32, this.wide);
    camera.updateProjectionMatrix();
    const pitch = THREE.MathUtils.degToRad(lerp(63, 52, this.wide));
    const dir = new THREE.Vector3(0, Math.sin(pitch), Math.cos(pitch));
    // On a wide screen the bar only fills the corners, so the far seat may sit between them.
    const topPx = lerp(this.insets.top + 58, this.insets.top - 48 + 12 + height * 0.09, this.wide);
    const bottomPx = this.handTop - 6;
    const far = new THREE.Vector3(0, 0.6, this.players === 3 ? -this.rz * 0.9 : -this.rz * 1.02);
    const near = new THREE.Vector3(0, 0, this.trickZ + 1.5);
    const side = new THREE.Vector3(this.rx * 0.9, 0.4, this.seat(1).z);
    const margin = lerp(34, 90, this.wide);
    const target = new THREE.Vector3();
    const place = (dist: number, z: number) => {
      target.set(0, 0, z);
      camera.position.copy(dir).multiplyScalar(dist).add(target);
      camera.lookAt(target);
      camera.updateMatrixWorld();
    };
    for (let dist = 7; dist < 40; dist += 0.25) {
      let lo = -10;
      let hi = 10;
      for (let i = 0; i < 18; i++) {
        const z = (lo + hi) / 2;
        place(dist, z);
        if (this.stage.toScreen(far).y > topPx) lo = z; // looking nearer moves the table up
        else hi = z;
      }
      if (this.stage.toScreen(near).y <= bottomPx && this.stage.toScreen(side).x <= width - margin) break;
    }
  }
}

/** A card lying on the felt, readable from the front of the table. */
function flat(x: number, y: number, z: number, turn: number, faceUp: boolean): Pose {
  const quaternion = new THREE.Quaternion()
    .setFromAxisAngle(Y, turn)
    .multiply(new THREE.Quaternion().setFromAxisAngle(X, -Math.PI / 2));
  if (!faceUp) quaternion.multiply(HALF_TURN);
  return { position: new THREE.Vector3(x, y + CARD_THICKNESS / 2, z), quaternion, scale: 1 };
}
