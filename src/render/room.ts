import * as THREE from 'three/webgpu';
import {
  bumpMap, color, float, hash, instanceIndex, mix, mx_fractal_noise_float, mx_noise_float, positionLocal, positionWorld,
  screenUV, sin, smoothstep, texture, time, uniform, uv, vec2, vec3, vec4,
} from 'three/tsl';

export const FELTS = {
  crimson: '#5c0b18',
  emerald: '#07382f',
  midnight: '#15264a',
} as const;
export type Felt = keyof typeof FELTS;

/** The table, the room around it and the light in it. */
export class Room {
  readonly group = new THREE.Group();
  readonly key: THREE.SpotLight;
  private felt = uniform(new THREE.Color(FELTS.emerald));
  private table = new THREE.Group();
  private feltMaterial: THREE.Material;
  private leather: THREE.Material;
  private brass: THREE.Material;
  private wood: THREE.Material;
  private flash: THREE.PointLight;
  private size = { rx: 0, rz: 0 };

  constructor(scene: THREE.Scene, embers: number) {
    this.feltMaterial = this.makeFelt();
    this.leather = makeLeather();
    this.brass = new THREE.MeshStandardNodeMaterial({ color: '#d9a550', metalness: 1, roughness: 0.24 });
    this.wood = makeWood();
    this.group.add(this.table);

    this.key = new THREE.SpotLight('#fff0dc', 2.5, 0, 0.72, 1, 0);
    this.key.position.set(-1.6, 13, 1.8);
    this.key.target.position.set(0, 0, 0);
    this.key.castShadow = true;
    this.key.shadow.bias = -0.0004;
    this.key.shadow.normalBias = 0.012;
    this.key.shadow.radius = 5;
    this.key.shadow.camera.near = 5;
    this.key.shadow.camera.far = 20;
    const left = new THREE.PointLight('#ff5a2a', 80, 40, 1.8);
    left.position.set(-11, 1.3, -6);
    const right = new THREE.PointLight('#ff8a3c', 70, 40, 1.8);
    right.position.set(11, 1.3, -5);
    this.flash = new THREE.PointLight('#ff6a1e', 0, 14, 1.6);
    this.flash.position.set(0, 2.2, 0);
    this.group.add(this.key, this.key.target, left, right, this.flash, new THREE.HemisphereLight('#ffd9b0', '#2a0b10', 0.35));

    const v = screenUV.y;
    scene.backgroundNode = vec4(
      mix(vec3(0.075, 0.018, 0.016), vec3(0.008, 0.004, 0.006), smoothstep(0, 0.55, v)),
      1,
    );
    this.group.add(bokeh(), emberField(embers));
    scene.add(this.group);
  }

  setFelt(f: Felt): void {
    this.felt.value.set(FELTS[f]);
  }

  /** Lights the table from the middle for a moment. `power` is 0..1. */
  setFlash(power: number): void {
    this.flash.intensity = power * 130;
  }

  /** (Re)builds the table as an ellipse with the given half axes. */
  resize(rx: number, rz: number): void {
    if (Math.abs(rx - this.size.rx) < 0.01 && Math.abs(rz - this.size.rz) < 0.01) return;
    this.size = { rx, rz };
    for (const m of this.table.children) (m as THREE.Mesh).geometry.dispose();
    this.table.clear();

    const top = new THREE.CircleGeometry(1, 128);
    top.rotateX(-Math.PI / 2);
    top.scale(rx + 0.1, 1, rz + 0.1);
    const add = (g: THREE.BufferGeometry, m: THREE.Material, cast = true) => {
      const mesh = new THREE.Mesh(g, m);
      mesh.receiveShadow = true;
      mesh.castShadow = cast;
      this.table.add(mesh);
    };
    add(top, this.feltMaterial, false);

    const arc = (cx: number, cy: number, w: number, h: number, from: number, to: number, n = 14) =>
      Array.from({ length: n + 1 }, (_, i) => {
        const a = from + ((to - from) * i) / n;
        return [cx + Math.cos(a) * w, cy + Math.sin(a) * h] as [number, number];
      });
    add(sweep(rx, rz, arc(0.34, 0, 0.34, 0.27, Math.PI, 0, 20)), this.leather);
    add(sweep(rx, rz, arc(-0.02, 0.01, 0.035, 0.035, Math.PI, 0, 8)), this.brass);
    add(sweep(rx, rz, arc(0.72, 0.03, 0.045, 0.06, Math.PI, 0, 8)), this.brass);
    add(
      sweep(rx, rz, [[0.76, 0.02], [0.8, 0.05], ...arc(1.12, -0.1, 0.16, 0.16, Math.PI / 2, 0, 8), [1.27, -0.28], [1.16, -0.4], [1.1, -0.9]]),
      this.wood,
    );
    add(sweep(rx, rz, arc(1.25, -0.32, 0.035, 0.035, Math.PI / 2, -Math.PI / 2, 6)), this.brass);
  }

  private makeFelt(): THREE.Material {
    const m = new THREE.MeshPhysicalNodeMaterial({ roughness: 0.96, metalness: 0 });
    const p = positionWorld.xz;
    const fibre = mx_noise_float(p.mul(vec2(95, 60))).mul(0.5).add(mx_noise_float(p.mul(vec2(40, 130))).mul(0.5));
    const wear = mx_fractal_noise_float(p.mul(0.55), 3).mul(0.09);
    const art = texture(emblem(), p.div(8.4).add(0.5));
    const inside = smoothstep(4.2, 4.1, p.abs().x).mul(smoothstep(4.2, 4.1, p.abs().y));
    const gold = art.a.mul(inside).mul(fibre.mul(0.35).add(0.8));
    const base = this.felt.rgb.mul(fibre.mul(0.28).add(1).add(wear));
    m.colorNode = vec4(mix(base, vec3(0.62, 0.36, 0.1), gold.mul(0.5)), 1);
    m.normalNode = bumpMap(fibre.mul(0.02).add(gold.mul(0.01)));
    m.sheenNode = this.felt.rgb.mul(0.9);
    m.sheenRoughnessNode = float(0.55);
    return m;
  }
}

/** Art deco line work printed on the felt, transparent apart from the lines. */
function emblem(): THREE.Texture {
  const size = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.translate(size / 2, size / 2);
  ctx.strokeStyle = '#fff';
  const ring = (r: number, w: number) => {
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  };
  ring(985, 7);
  ring(965, 3);
  ring(640, 4);
  ring(622, 2);
  const n = 72;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const major = i % 6 === 0;
    ctx.lineWidth = major ? 7 : i % 2 ? 2 : 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 640, Math.sin(a) * 640);
    const r = major ? 965 : i % 2 ? 820 : 890;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.stroke();
  }
  for (let i = 0; i < 12; i++) {
    ctx.save();
    ctx.rotate((i / 12) * Math.PI * 2 + Math.PI / 12);
    for (let k = 0; k < 3; k++) {
      ctx.lineWidth = 4 - k;
      ctx.beginPath();
      ctx.arc(0, -965, 60 + k * 34, 0.12, Math.PI - 0.12);
      ctx.stroke();
    }
    ctx.restore();
  }
  const t = new THREE.CanvasTexture(canvas);
  t.anisotropy = 8;
  return t;
}

function makeLeather(): THREE.Material {
  const m = new THREE.MeshPhysicalNodeMaterial({ metalness: 0, roughness: 0.42 });
  const p = positionWorld;
  const grain = mx_fractal_noise_float(p.mul(13), 3);
  m.colorNode = vec4(mix(color('#2a0e0d'), color('#4d1916'), grain.mul(0.5).add(0.5)), 1);
  m.normalNode = bumpMap(grain.mul(0.022));
  m.clearcoat = 0.35;
  m.clearcoatRoughness = 0.45;
  return m;
}

function makeWood(): THREE.Material {
  const m = new THREE.MeshPhysicalNodeMaterial({ metalness: 0, roughness: 0.4 });
  const along = uv().x;
  const across = uv().y;
  const warp = mx_noise_float(vec2(along.mul(0.8), across.mul(3)));
  const rings = sin(across.mul(46).add(warp.mul(9))).mul(0.5).add(0.5);
  const pores = mx_noise_float(vec2(along.mul(7), across.mul(170))).mul(0.5).add(0.5);
  m.colorNode = vec4(mix(color('#2e1008'), color('#7d3418'), rings.mul(0.65).add(pores.mul(0.35))), 1);
  m.clearcoat = 1;
  m.clearcoatRoughness = 0.12;
  return m;
}

/** Sweeps an (outwards, up) profile round an ellipse. */
function sweep(rx: number, rz: number, profile: [number, number][]): THREE.BufferGeometry {
  const around = 160;
  const position: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  let walked = 0;
  let last: [number, number] | null = null;
  for (let i = 0; i <= around; i++) {
    const a = (i / around) * Math.PI * 2;
    const x = Math.cos(a) * rx;
    const z = Math.sin(a) * rz;
    if (last) walked += Math.hypot(x - last[0], z - last[1]);
    last = [x, z];
    const nl = Math.hypot(Math.cos(a) / rx, Math.sin(a) / rz);
    const nx = Math.cos(a) / rx / nl;
    const nz = Math.sin(a) / rz / nl;
    profile.forEach(([out, up], j) => {
      position.push(x + nx * out, up, z + nz * out);
      uvs.push(walked, j / (profile.length - 1));
      if (i < around && j < profile.length - 1) {
        const k = i * profile.length + j;
        const n = k + profile.length;
        index.push(k, k + 1, n, n, k + 1, n + 1);
      }
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Out of focus lamps at the back of the club. */
function bokeh(): THREE.Object3D {
  const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const r = (n: number) => hash(instanceIndex.add(n * 191));
  const angle = r(1).sub(0.5).mul(2.5);
  const far = r(2).mul(9).add(17);
  m.positionNode = vec3(sin(angle).mul(far), r(3).mul(13).sub(17), angle.cos().mul(far).negate());
  const size = r(4).mul(1.2).add(0.45);
  m.scaleNode = vec2(size, size);
  const d = uv().sub(0.5).length();
  const disc = smoothstep(0.5, 0.44, d).mul(smoothstep(0, 0.5, d).mul(0.6).add(0.4));
  const pulse = sin(time.mul(r(5).mul(0.7).add(0.2)).add(r(6).mul(6.28))).mul(0.25).add(0.75);
  const tint = mix(vec3(1, 0.2, 0.06), vec3(1, 0.62, 0.24), r(7));
  m.colorNode = vec4(tint, disc.mul(pulse).mul(r(8).mul(0.22).add(0.06)));
  const s = new THREE.Sprite(m);
  s.count = 70;
  s.frustumCulled = false;
  return s;
}

/** Embers drifting up around the table. */
function emberField(count: number): THREE.Object3D {
  const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const r = (n: number) => hash(instanceIndex.add(n * 373));
  const life = time.mul(r(1).mul(0.035).add(0.018)).add(r(2)).fract();
  const sway = sin(time.mul(r(3).mul(0.8).add(0.3)).add(r(4).mul(6.28))).mul(0.5);
  const angle = r(5).mul(6.283);
  const radius = r(6).sqrt().mul(9).add(2.5);
  m.positionNode = vec3(angle.cos().mul(radius).add(sway), life.mul(10).sub(3), angle.sin().mul(radius).sub(3).add(sway.mul(0.6)));
  const size = r(7).mul(0.06).add(0.03);
  m.scaleNode = vec2(size, size);
  const fade = smoothstep(0, 0.15, life).mul(smoothstep(1, 0.6, life));
  const flicker = sin(time.mul(r(8).mul(9).add(3)).add(r(9).mul(6.28))).mul(0.3).add(0.7);
  const dot = smoothstep(0.5, 0, positionLocal.xy.length());
  m.colorNode = vec4(mix(vec3(3.2, 0.7, 0.12), vec3(3.4, 1.6, 0.4), r(10)), dot.mul(fade).mul(flicker));
  const s = new THREE.Sprite(m);
  s.count = count;
  s.frustumCulled = false;
  return s;
}
