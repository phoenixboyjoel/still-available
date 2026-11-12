// pfs: ts/PixelPipeline @ 2026-11-10  (rev 39b5db3) — bloom passes and texel-snapped composite
// adapted from cinder-circuit/src/render/PixelPipeline.ts. Changed: fixed 480x270 buffer that
// FITS the canvas at an integer scale (a panel UI cannot be cropped), plus a palette-quantise pass.
import * as THREE from 'three';
import { PALETTE_RGB, RAMP_DARK, RAMP_LIGHT } from '../art/palette.ts';
import { Batch, SCREEN_H, SCREEN_W } from './batch.ts';

export type Quality = 'low' | 'medium' | 'high';

/**
 * What each picture setting turns on. `medium` is the default and is meant to be easy on the eyes
 * for a long session: lit sprites, but flat panels stay flat, nothing shimmers and nothing strobes.
 * `high` is the full tube. `low` is plain flat colour.
 */
interface Look {
  /** Light has to differ from neutral by this much before a surface dithers. 0 dithers everything. */
  calm: number;
  bloom: number; scan: number; grain: number; vignette: number;
  /** How much of a flicker, a red flash and a shake gets through, 0..1. */
  flicker: number; flash: number; shake: number;
}
const LOOKS: Record<Quality, Look> = {
  low: { calm: 9, bloom: 0, scan: 0, grain: 0, vignette: 0, flicker: 0, flash: 0.5, shake: 0.5 },
  medium: { calm: 0.3, bloom: 0, scan: 0.05, grain: 0, vignette: 0.3, flicker: 0.25, flash: 0.6, shake: 0.6 },
  high: { calm: 0, bloom: 0.35, scan: 0.14, grain: 0.035, vignette: 0.5, flicker: 1, flash: 1, shake: 1 },
};
export const QUALITY_NAMES: Record<Quality, string> = { low: 'PLAIN', medium: 'SOFT', high: 'FULL TUBE' };

const FULLSCREEN_VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

/**
 * Light becomes palette steps. Each pixel arrives as an exact palette colour plus a light level
 * in alpha; darker or brighter than neutral, it dithers toward that colour's ramp neighbour.
 */
const QUANTISE_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tScene;
uniform vec3 uPal[${PALETTE_RGB.length}];
uniform vec3 uDark[${PALETTE_RGB.length}];
uniform vec3 uLight[${PALETTE_RGB.length}];
uniform float uCalm;
const vec2 SIZE = vec2(${SCREEN_W}.0, ${SCREEN_H}.0);
float bayer2(vec2 a) { a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }
void main() {
  vec2 px = floor(vUv * SIZE);
  vec4 s = texture2D(tScene, (px + 0.5) / SIZE);
  float best = 1e9;
  vec3 base = s.rgb; vec3 dark = s.rgb; vec3 lite = s.rgb;
  for (int i = 0; i < ${PALETTE_RGB.length}; i++) {
    vec3 dv = s.rgb - uPal[i];
    float d = dot(dv, dv);
    if (d < best) { best = d; base = uPal[i]; dark = uDark[i]; lite = uLight[i]; }
  }
  float light = s.a * 2.0;
  float b = bayer4(px) * 0.94 + 0.03;
  vec3 c = base;
  // Close to neutral light a surface keeps its flat colour; only real shadow and shine dither.
  float away = max(0.0, abs(light - 1.0) - uCalm);
  if (away > 0.0) {
    if (light < 1.0) c = b < away / 0.7 ? dark : base;
    else c = b < away / 0.7 ? lite : base;
  }
  gl_FragColor = vec4(c, 1.0);
}
`;

const BRIGHT_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tDiffuse;
void main() {
  vec3 c = texture2D(tDiffuse, vUv).rgb;
  // Reds and oranges are the phosphor here, so weight the red channel.
  float l = max(c.r * 0.95, max(c.g, c.b) * 0.8);
  gl_FragColor = vec4(c * smoothstep(0.62, 0.9, l), 1.0);
}
`;

const BLUR_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tDiffuse;
uniform vec2 uDirection;
void main() {
  vec2 o1 = uDirection * 1.3846153846;
  vec2 o2 = uDirection * 3.2307692308;
  vec3 c = texture2D(tDiffuse, vUv).rgb * 0.2270270270;
  c += texture2D(tDiffuse, vUv + o1).rgb * 0.3162162162;
  c += texture2D(tDiffuse, vUv - o1).rgb * 0.3162162162;
  c += texture2D(tDiffuse, vUv + o2).rgb * 0.0702702703;
  c += texture2D(tDiffuse, vUv - o2).rgb * 0.0702702703;
  gl_FragColor = vec4(c, 1.0);
}
`;

const SCREEN_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tScene;
uniform sampler2D tBloom;
uniform float uBloom;
uniform float uScan;
uniform float uGrain;
uniform float uVignette;
uniform float uTime;
uniform float uFlash;
uniform vec2 uShake;
uniform float uFlicker;
const vec2 SIZE = vec2(${SCREEN_W}.0, ${SCREEN_H}.0);
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec2 px = floor(vUv * SIZE);
  vec2 texel = clamp((px + 0.5 + uShake) / SIZE, 0.0, 1.0);
  vec3 c = texture2D(tScene, texel).rgb;
  c += texture2D(tBloom, vUv).rgb * uBloom;
  // Scanline: darken the bottom edge of every source row. Only visible at 3x and up.
  float row = fract(vUv.y * SIZE.y);
  c *= 1.0 - uScan * smoothstep(0.0, 0.3, 0.3 - row);
  c += (hash(px + floor(uTime * 24.0)) - 0.5) * uGrain;
  vec2 d = texel - 0.5;
  c *= clamp(1.0 - uVignette * dot(d, d) * 1.6, 0.0, 1.0);
  // A tube taking a jolt: the whole picture dips and a bright bar rolls down it.
  c *= 1.0 - uFlicker * 0.35 * hash(vec2(floor(uTime * 50.0), 3.0));
  c += uFlicker * 0.1 * smoothstep(0.07, 0.0, abs(vUv.y - (1.0 - fract(uTime * 1.6))));
  c = mix(c, vec3(0.83, 0.23, 0.25), uFlash);
  gl_FragColor = vec4(c, 1.0);
}
`;

export class PixelRenderer {
  readonly renderer: THREE.WebGLRenderer;
  quality: Quality = 'medium';
  /** 0..1 red flash, decays on its own. Used for blocks. */
  flash = 0;
  /** 0..1 screen shake, decays on its own. Whole source pixels, so the picture stays crisp. */
  shake = 0;
  /** 0..1 CRT flicker, decays on its own. Used when a message lands. */
  flicker = 0;
  /** Integer upscale and the top-left of the picture in device pixels, for mouse mapping. */
  scale = 1;
  offsetX = 0;
  offsetY = 0;

  private scene = new THREE.Scene();
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quadScene = new THREE.Scene();
  private quad: THREE.Mesh;
  private sceneRT: THREE.WebGLRenderTarget;
  private palRT: THREE.WebGLRenderTarget;
  private bloomA: THREE.WebGLRenderTarget;
  private bloomB: THREE.WebGLRenderTarget;
  private quantise: THREE.ShaderMaterial;
  private bright: THREE.ShaderMaterial;
  private blur: THREE.ShaderMaterial;
  private screen: THREE.ShaderMaterial;
  private canvasW = 0;
  private canvasH = 0;

  constructor(private canvas: HTMLCanvasElement, private batch: Batch) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(1);
    this.renderer.autoClear = false;
    this.renderer.setClearColor(0x0f0a14, 0.5);
    // Colours are authored as display values and never converted; all maths is in display space.
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.scene.add(batch.mesh);

    const rt = (w: number, h: number, filter: THREE.MagnificationTextureFilter): THREE.WebGLRenderTarget =>
      new THREE.WebGLRenderTarget(w, h, { minFilter: filter, magFilter: filter, generateMipmaps: false, depthBuffer: false, colorSpace: THREE.NoColorSpace });
    this.sceneRT = rt(SCREEN_W, SCREEN_H, THREE.NearestFilter);
    this.palRT = rt(SCREEN_W, SCREEN_H, THREE.NearestFilter);
    this.bloomA = rt(SCREEN_W / 2, SCREEN_H / 2, THREE.LinearFilter);
    this.bloomB = rt(SCREEN_W / 2, SCREEN_H / 2, THREE.LinearFilter);

    const mat = (frag: string, uniforms: Record<string, THREE.IUniform>): THREE.ShaderMaterial =>
      new THREE.ShaderMaterial({ vertexShader: FULLSCREEN_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
    this.quantise = mat(QUANTISE_FRAG, {
      tScene: { value: this.sceneRT.texture },
      uPal: { value: PALETTE_RGB.map((c) => new THREE.Vector3(c[0], c[1], c[2])) },
      uDark: { value: RAMP_DARK.map((i) => new THREE.Vector3(...PALETTE_RGB[i])) },
      uLight: { value: RAMP_LIGHT.map((i) => new THREE.Vector3(...PALETTE_RGB[i])) },
      uCalm: { value: 0 },
    });
    this.bright = mat(BRIGHT_FRAG, { tDiffuse: { value: this.palRT.texture } });
    this.blur = mat(BLUR_FRAG, { tDiffuse: { value: null }, uDirection: { value: new THREE.Vector2() } });
    this.screen = mat(SCREEN_FRAG, {
      tScene: { value: this.palRT.texture }, tBloom: { value: this.bloomA.texture },
      uBloom: { value: 0 }, uScan: { value: 0 }, uGrain: { value: 0 }, uVignette: { value: 0 }, uTime: { value: 0 }, uFlash: { value: 0 }, uShake: { value: new THREE.Vector2() }, uFlicker: { value: 0 },
    });

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.quad = new THREE.Mesh(geo, this.quantise);
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);
    this.resize();
  }

  resize(): void {
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(SCREEN_W, Math.floor(this.canvas.clientWidth * dpr));
    const h = Math.max(SCREEN_H, Math.floor(this.canvas.clientHeight * dpr));
    if (w === this.canvasW && h === this.canvasH) return;
    this.canvasW = w; this.canvasH = h;
    this.renderer.setSize(w, h, false);
    this.scale = Math.max(1, Math.floor(Math.min(w / SCREEN_W, h / SCREEN_H)));
    this.offsetX = Math.floor((w - SCREEN_W * this.scale) / 2);
    this.offsetY = Math.floor((h - SCREEN_H * this.scale) / 2);
  }

  /** Client (CSS) coordinates to 480x270 screen coordinates. */
  toScreen(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = this.canvasW / Math.max(1, rect.width);
    return {
      x: ((clientX - rect.left) * dpr - this.offsetX) / this.scale,
      y: ((clientY - rect.top) * dpr - this.offsetY) / this.scale,
    };
  }

  private pass(material: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null): void {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quadScene, this.cam);
  }

  render(timeSec: number, dt: number): void {
    this.resize();
    const q = this.quality;
    this.batch.material.uniforms.uLit.value = q === 'low' ? 0 : 1;
    this.batch.flush();

    this.renderer.setRenderTarget(this.sceneRT);
    this.renderer.clear();
    this.renderer.render(this.scene, this.cam);

    const look = LOOKS[q];
    this.quantise.uniforms.uCalm.value = look.calm;
    this.pass(this.quantise, this.palRT);

    if (q === 'high') {
      this.pass(this.bright, this.bloomA);
      this.blur.uniforms.tDiffuse.value = this.bloomA.texture;
      (this.blur.uniforms.uDirection.value as THREE.Vector2).set(2 / SCREEN_W, 0);
      this.pass(this.blur, this.bloomB);
      this.blur.uniforms.tDiffuse.value = this.bloomB.texture;
      (this.blur.uniforms.uDirection.value as THREE.Vector2).set(0, 2 / SCREEN_H);
      this.pass(this.blur, this.bloomA);
    }

    const u = this.screen.uniforms;
    u.uBloom.value = look.bloom;
    u.uScan.value = this.scale < 3 ? 0 : look.scan;
    u.uGrain.value = look.grain;
    u.uVignette.value = look.vignette;
    u.uTime.value = timeSec;
    u.uFlash.value = this.flash * 0.45 * look.flash;
    this.flash = Math.max(0, this.flash - dt * 2.5);
    const reach = Math.round(this.shake * 3 * look.shake);
    (u.uShake.value as THREE.Vector2).set(Math.round((Math.random() * 2 - 1) * reach), Math.round((Math.random() * 2 - 1) * reach));
    this.shake = Math.max(0, this.shake - dt * 2.8);
    u.uFlicker.value = this.flicker * look.flicker;
    this.flicker = Math.max(0, this.flicker - dt * 3.5);

    this.renderer.setRenderTarget(null);
    this.renderer.setViewport(0, 0, this.canvasW, this.canvasH);
    this.renderer.clear();
    this.renderer.setViewport(this.offsetX, this.offsetY, SCREEN_W * this.scale, SCREEN_H * this.scale);
    this.quad.material = this.screen;
    this.renderer.render(this.quadScene, this.cam);
  }
}
