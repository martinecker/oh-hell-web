import * as THREE from 'three/webgpu';
import { instancedDynamicBufferAttribute, smoothstep, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';

const POOL = 420;

/** A pool of one-shot particles. Spawning writes attributes; the motion itself is in the shader. */
export class Sparks {
  readonly object: THREE.Sprite;
  private origin = new THREE.InstancedBufferAttribute(new Float32Array(POOL * 4), 4); // xyz, born
  private velocity = new THREE.InstancedBufferAttribute(new Float32Array(POOL * 4), 4); // xyz, life
  private tint = new THREE.InstancedBufferAttribute(new Float32Array(POOL * 4), 4); // rgb, size
  private clock = uniform(0);
  private next = 0;

  constructor() {
    this.origin.array.fill(-1000);
    this.velocity.array.fill(1);
    const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const origin = instancedDynamicBufferAttribute<'vec4'>(this.origin, 'vec4');
    const velocity = instancedDynamicBufferAttribute<'vec4'>(this.velocity, 'vec4');
    const tint = instancedDynamicBufferAttribute<'vec4'>(this.tint, 'vec4');
    const age = this.clock.sub(origin.w);
    const t = age.div(velocity.w).clamp(0, 1);
    const travel = age.mul(1.6).negate().exp().oneMinus().div(1.6); // drag
    m.positionNode = origin.xyz.add(velocity.xyz.mul(travel)).add(vec3(0, age.mul(age).mul(-0.35), 0));
    const size = tint.w.mul(t.oneMinus());
    m.scaleNode = vec2(size, size);
    m.colorNode = vec4(tint.xyz, smoothstep(0.5, 0.05, uv().sub(0.5).length()).mul(t.oneMinus()));
    this.object = new THREE.Sprite(m);
    this.object.count = POOL;
    this.object.frustumCulled = false;
  }

  update(dt: number): void {
    this.clock.value += dt;
  }

  burst(at: THREE.Vector3, color: THREE.ColorRepresentation, count: number, { speed = 3, up = 2.5, size = 0.13, life = 1.1 } = {}): void {
    const c = new THREE.Color(color);
    for (let i = 0; i < count; i++) {
      const k = this.next;
      this.next = (this.next + 1) % POOL;
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.7);
      this.origin.setXYZW(k, at.x + Math.cos(a) * 0.35, at.y + 0.05, at.z + Math.sin(a) * 0.45, this.clock.value);
      this.velocity.setXYZW(k, Math.cos(a) * v, up * Math.random(), Math.sin(a) * v, life * (0.5 + Math.random() * 0.5));
      const heat = 2 + Math.random() * 2.5;
      this.tint.setXYZW(k, c.r * heat, c.g * heat, c.b * heat, size * (0.4 + Math.random() * 0.6));
    }
    for (const attr of [this.origin, this.velocity, this.tint]) attr.needsUpdate = true;
  }
}
