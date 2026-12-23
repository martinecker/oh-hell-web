import * as THREE from 'three/webgpu';
import { builtinAOContext, float, interleavedGradientNoise, mix, mrt, normalView, pass, renderOutput, screenCoordinate, screenUV, smoothstep, vec4 } from 'three/tsl';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { Clock } from './tween';

export type Quality = 'high' | 'medium' | 'low';
const LADDER: Quality[] = ['high', 'medium', 'low'];

export function guessQuality(): Quality {
  const touch = matchMedia('(pointer: coarse)').matches;
  return touch ? 'medium' : 'high';
}

/** Owns the renderer, the camera, the post chain and the frame loop. */
export class Stage {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(36, 1, 0.5, 80);
  readonly clock = new Clock();
  readonly renderer: THREE.WebGPURenderer;
  width = 1;
  height = 1;
  /** Called after the canvas changed size. */
  onResize: () => void = () => {};
  /** Called when the automatic quality picked a cheaper setting. */
  onQuality: (q: Quality) => void = () => {};

  private pipeline: THREE.RenderPipeline;
  private tickers = new Set<(dt: number) => void>();
  private pixelRatioCap = 2;
  private slowFor = 0;
  private settling = 3;
  private frames = 0;
  private last = 0;
  private lights: THREE.SpotLight[] = [];

  private constructor(readonly canvas: HTMLCanvasElement, public quality: Quality, readonly auto: boolean, forceWebGL: boolean) {
    this.renderer = new THREE.WebGPURenderer({ canvas, antialias: false, forceWebGL, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.pipeline = new THREE.RenderPipeline(this.renderer);
  }

  static async create(canvas: HTMLCanvasElement, quality: Quality, auto: boolean, forceWebGL: boolean): Promise<Stage> {
    const stage = new Stage(canvas, quality, auto, forceWebGL);
    await stage.renderer.init();
    stage.makeEnvironment();
    stage.setQuality(quality);
    stage.resize();
    new ResizeObserver(() => stage.resize()).observe(canvas.parentElement!);
    return stage;
  }

  get backend(): 'WebGPU' | 'WebGL 2' {
    return (this.renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'WebGPU' : 'WebGL 2';
  }

  addShadowLight(light: THREE.SpotLight): void {
    this.lights.push(light);
    this.sizeShadows();
  }

  onTick(fn: (dt: number) => void): () => void {
    this.tickers.add(fn);
    return () => this.tickers.delete(fn);
  }

  start(): void {
    this.last = performance.now();
    void this.renderer.setAnimationLoop(() => this.frame());
  }

  /** Resolves after this many more frames, however long the first shaders take to build. */
  rendered(frames: number): Promise<void> {
    const goal = this.frames + frames;
    return new Promise((done) => {
      const off = this.onTick(() => {
        if (this.frames < goal) return;
        off();
        done();
      });
    });
  }

  setQuality(q: Quality): void {
    this.quality = q;
    this.pixelRatioCap = q === 'low' ? 1.25 : 2;
    this.settling = 3;
    this.slowFor = 0;
    this.sizeShadows();
    this.buildPipeline();
    if (this.width > 1) this.resize();
  }

  /** World units per CSS pixel on the plane `distance` in front of the camera. */
  unitsPerPixel(distance: number): number {
    return (2 * distance * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))) / this.height;
  }

  /** Projects a world position to CSS pixels. */
  toScreen(p: THREE.Vector3): { x: number; y: number } {
    const v = p.clone().project(this.camera);
    return { x: ((v.x + 1) / 2) * this.width, y: ((1 - v.y) / 2) * this.height };
  }

  private frame(): void {
    const now = performance.now();
    const raw = (now - this.last) / 1000;
    this.last = now;
    // After a pause in a background tab, carry on instead of jumping ahead.
    const dt = Math.min(raw, 0.05);
    this.clock.update(dt);
    for (const t of this.tickers) t(dt);
    this.pipeline.render();
    this.frames++;
    if (this.auto) this.watchSpeed(raw);
  }

  /** Steps the quality down when frames stay slow for a couple of seconds. */
  private watchSpeed(raw: number): void {
    if (raw > 0.5) return;
    if (this.settling > 0) {
      this.settling -= raw;
      return;
    }
    this.slowFor = raw > 1 / 38 ? this.slowFor + raw : Math.max(0, this.slowFor - raw * 2);
    if (this.slowFor < 2.5) return;
    this.slowFor = 0;
    this.settling = 2;
    if (this.pixelRatioCap > 1.25) {
      this.pixelRatioCap = this.pixelRatioCap > 1.5 ? 1.5 : 1.25;
      this.resize();
      return;
    }
    const next = LADDER[LADDER.indexOf(this.quality) + 1];
    if (next) {
      this.setQuality(next);
      this.onQuality(next);
    }
  }

  private sizeShadows(): void {
    const size = this.quality === 'high' ? 2048 : 1024;
    for (const l of this.lights) {
      if (l.shadow.mapSize.x === size) continue;
      l.shadow.mapSize.set(size, size);
      l.shadow.map?.dispose();
      l.shadow.map = null;
    }
  }

  private resize(): void {
    const box = this.canvas.parentElement!.getBoundingClientRect();
    this.width = Math.max(1, box.width);
    this.height = Math.max(1, box.height);
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, this.pixelRatioCap));
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.onResize();
  }

  private buildPipeline(): void {
    const { scene, camera, quality } = this;
    const main = pass(scene, camera, { samples: quality === 'low' ? 0 : 4 });
    if (quality === 'high') {
      const pre = pass(scene, camera);
      pre.transparent = false;
      pre.setMRT(mrt({ output: normalView }));
      const occlusion = ao(pre.getTextureNode('depth'), pre.getTextureNode(), camera);
      occlusion.resolutionScale = 0.5;
      occlusion.radius.value = 0.4;
      main.contextNode = builtinAOContext(occlusion.getTextureNode().sample(screenUV).r);
    }
    let image = main.getTextureNode() as unknown as ReturnType<typeof vec4>;
    if (quality !== 'low') image = image.add(bloom(image, 0.3, 0.6, 1)) as typeof image;
    const edge = screenUV.sub(0.5).length();
    const vignette = mix(float(1), float(0.55), smoothstep(0.38, 0.85, edge));
    const graded = renderOutput(vec4(image.rgb.mul(vignette), 1));
    // A pinch of noise hides banding in the dark corners.
    const grain = interleavedGradientNoise(screenCoordinate.xy).sub(0.5).mul(0.012);
    this.pipeline.outputColorTransform = false;
    this.pipeline.outputNode = vec4(graded.rgb.add(grain), 1);
    this.pipeline.needsUpdate = true;
  }

  /** Reflections come from a small virtual studio: warm lamps in a dark room. */
  private makeEnvironment(): void {
    const room = new THREE.Scene();
    room.background = new THREE.Color('#0d0506');
    const panel = (x: number, y: number, z: number, w: number, h: number, c: string, power: number) => {
      const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(power), side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
      mesh.position.set(x, y, z);
      mesh.lookAt(0, 0, 0);
      room.add(mesh);
    };
    panel(0, 9, 0, 7, 7, '#ffe6c8', 2.6);
    panel(-10, 3, -4, 3, 7, '#ff6a2c', 7);
    panel(10, 3, -4, 3, 7, '#ff9a4c', 6);
    panel(0, 5, 10, 12, 2, '#ffe9cf', 3.5);
    panel(0, 3, -11, 14, 1.4, '#ffb066', 6);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(room, 0.03).texture;
    this.scene.environmentIntensity = 0.5;
  }
}
