import * as THREE from 'three';
import { Atlas, ATLAS_SIZE, FONT_ADVANCE } from '../art/atlas.ts';
import { C, PALETTE_RGB } from '../art/palette.ts';
import { PixelBuf } from '../art/pixel-buf.ts';

export const SCREEN_W = 480;
export const SCREEN_H = 270;
const MAX_QUADS = 8192;

/** How a quad takes light. Text stays flat so it is always readable. */
export const FLAT = 0;
/** Lamp falloff only: panels get a gradient but no relief. */
export const AMBIENT = 1;
/** Falloff plus relief from the sprite's height grid. */
export const RELIEF = 2;

const VERT = /* glsl */ `
attribute vec2 aUv;
attribute vec4 aColor;
attribute float aMode;
varying vec2 vUv;
varying vec2 vPos;
varying vec4 vColor;
varying float vMode;
void main() {
  vUv = aUv;
  vPos = position.xy;
  vColor = aColor;
  vMode = aMode;
  gl_Position = vec4(position.x / ${SCREEN_W / 2}.0 - 1.0, 1.0 - position.y / ${SCREEN_H / 2}.0, 0.0, 1.0);
}
`;

const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uAtlas;
uniform sampler2D uHeight;
uniform float uLit;
uniform vec3 uAmbient;
uniform vec4 uLightPos[3];
uniform vec3 uLightCol[3];
varying vec2 vUv;
varying vec2 vPos;
varying vec4 vColor;
varying float vMode;
const float TEXEL = 1.0 / ${ATLAS_SIZE}.0;
void main() {
  vec4 t = texture2D(uAtlas, vUv);
  if (t.a * vColor.a < 0.5) discard;
  vec3 c = t.rgb * vColor.rgb;
  // Colour goes out untouched; the light level rides in alpha (0.5 = neutral) and the
  // quantise pass uses it to step along that colour's palette ramp.
  float light = 1.0;
  if (vMode > 0.5 && uLit > 0.5) {
    vec3 n = vec3(0.0, 0.0, 1.0);
    if (vMode > 1.5) {
      float hl = texture2D(uHeight, vUv - vec2(TEXEL, 0.0)).r;
      float hr = texture2D(uHeight, vUv + vec2(TEXEL, 0.0)).r;
      float hu = texture2D(uHeight, vUv - vec2(0.0, TEXEL)).r;
      float hd = texture2D(uHeight, vUv + vec2(0.0, TEXEL)).r;
      n = normalize(vec3((hl - hr) * 9.0, (hu - hd) * 9.0, 1.0));
    }
    light = uAmbient.x;
    for (int i = 0; i < 3; i++) {
      vec3 L = vec3(uLightPos[i].xy - vPos, uLightPos[i].z);
      float att = clamp(1.0 - length(L.xy) / uLightPos[i].w, 0.0, 1.0);
      light += uLightCol[i].x * att * att * max(dot(n, normalize(L)), 0.0);
    }
  }
  gl_FragColor = vec4(c, clamp(light * 0.5, 0.0, 1.0));
}
`;

export interface Light { x: number; y: number; z: number; radius: number; power: number }

/**
 * Immediate-mode quad batcher. Screens call rect/sprite/text every frame in back-to-front
 * order; flush() uploads once and draws once.
 */
export class Batch {
  readonly mesh: THREE.Mesh;
  readonly material: THREE.ShaderMaterial;
  private pos = new Float32Array(MAX_QUADS * 4 * 3);
  private uv = new Float32Array(MAX_QUADS * 4 * 2);
  private col = new Float32Array(MAX_QUADS * 4 * 4);
  private mode = new Float32Array(MAX_QUADS * 4);
  private quads = 0;
  private geo = new THREE.BufferGeometry();
  private colorTex: THREE.DataTexture;
  private heightTex: THREE.DataTexture;
  private uploaded = -1;
  private white;

  constructor(readonly atlas: Atlas) {
    const mk = (data: Uint8Array<ArrayBuffer>): THREE.DataTexture => {
      const t = new THREE.DataTexture(data, ATLAS_SIZE, ATLAS_SIZE, THREE.RGBAFormat);
      t.magFilter = t.minFilter = THREE.NearestFilter;
      t.colorSpace = THREE.NoColorSpace;
      t.generateMipmaps = false;
      return t;
    };
    this.colorTex = mk(atlas.color);
    this.heightTex = mk(atlas.height);
    this.white = atlas.get('white');

    const index = new Uint16Array(MAX_QUADS * 6);
    for (let q = 0; q < MAX_QUADS; q++) index.set([q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3], q * 6);
    this.geo.setIndex(new THREE.BufferAttribute(index, 1));
    const dyn = (arr: Float32Array, n: number): THREE.BufferAttribute => {
      const a = new THREE.BufferAttribute(arr, n);
      a.setUsage(THREE.DynamicDrawUsage);
      return a;
    };
    this.geo.setAttribute('position', dyn(this.pos, 3));
    this.geo.setAttribute('aUv', dyn(this.uv, 2));
    this.geo.setAttribute('aColor', dyn(this.col, 4));
    this.geo.setAttribute('aMode', dyn(this.mode, 1));

    this.material = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        uAtlas: { value: this.colorTex },
        uHeight: { value: this.heightTex },
        uLit: { value: 1 },
        uAmbient: { value: new THREE.Vector3(0.6, 0.6, 0.6) },
        uLightPos: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
        uLightCol: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] },
      },
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(this.geo, this.material);
    this.mesh.frustumCulled = false;
  }

  setLights(ambient: number, lights: Light[]): void {
    const u = this.material.uniforms;
    (u.uAmbient.value as THREE.Vector3).setScalar(ambient);
    for (let i = 0; i < 3; i++) {
      const l = lights[i];
      (u.uLightPos.value as THREE.Vector4[])[i].set(l?.x ?? 0, l?.y ?? 0, l?.z ?? 1, l?.radius ?? 1);
      (u.uLightCol.value as THREE.Vector3[])[i].setScalar(l?.power ?? 0);
    }
  }

  begin(): void { this.quads = 0; }

  private quad(x: number, y: number, w: number, h: number, sx: number, sy: number, sw: number, sh: number, c: number, mode: number, bright = 1): void {
    if (this.quads >= MAX_QUADS) return;
    const q = this.quads++;
    const rgb = c < 0 ? [1, 1, 1] : PALETTE_RGB[c];
    const u0 = sx / ATLAS_SIZE, v0 = sy / ATLAS_SIZE, u1 = (sx + sw) / ATLAS_SIZE, v1 = (sy + sh) / ATLAS_SIZE;
    const xs = [x, x + w, x + w, x], ys = [y, y, y + h, y + h];
    const us = [u0, u1, u1, u0], vs = [v0, v0, v1, v1];
    for (let i = 0; i < 4; i++) {
      const v = q * 4 + i;
      this.pos[v * 3] = xs[i]; this.pos[v * 3 + 1] = ys[i]; this.pos[v * 3 + 2] = 0;
      this.uv[v * 2] = us[i]; this.uv[v * 2 + 1] = vs[i];
      this.col[v * 4] = rgb[0] * bright; this.col[v * 4 + 1] = rgb[1] * bright; this.col[v * 4 + 2] = rgb[2] * bright; this.col[v * 4 + 3] = 1;
      this.mode[v] = mode;
    }
  }

  rect(x: number, y: number, w: number, h: number, c: number, mode = AMBIENT): void {
    if (w <= 0 || h <= 0) return;
    this.quad(x, y, w, h, this.white.x + 1, this.white.y + 1, 1, 1, c, mode);
  }

  /**
   * Half-darkens a rectangle: every other pixel goes black, in a checkerboard that lines up with
   * its neighbours however the rectangles are cut. There is no see-through in this renderer.
   */
  shade(x: number, y: number, w: number, h: number): void {
    if (w <= 0 || h <= 0) return;
    if (!this.atlas.has('shade')) {
      const buf = new PixelBuf(32, 32);
      for (let j = 0; j < 32; j++) for (let i = j % 2; i < 32; i += 2) buf.set(i, j, C.black, 0);
      this.atlas.add('shade', buf);
    }
    const r = this.atlas.get('shade');
    for (let ty = Math.floor(y / r.h) * r.h; ty < y + h; ty += r.h) {
      for (let tx = Math.floor(x / r.w) * r.w; tx < x + w; tx += r.w) {
        const x0 = Math.max(x, tx), y0 = Math.max(y, ty), x1 = Math.min(x + w, tx + r.w), y1 = Math.min(y + h, ty + r.h);
        this.quad(x0, y0, x1 - x0, y1 - y0, r.x + x0 - tx, r.y + y0 - ty, x1 - x0, y1 - y0, -1, FLAT);
      }
    }
  }

  /** A sprite at its own colours. `scale` must be a whole number. */
  sprite(name: string, x: number, y: number, mode = RELIEF, scale = 1): void {
    const r = this.atlas.get(name);
    this.quad(x, y, r.w * scale, r.h * scale, r.x, r.y, r.w, r.h, -1, mode);
  }

  text(str: string, x: number, y: number, c: number, scale = 1): number {
    let cx = x;
    for (const ch of str) {
      if (ch !== ' ') {
        const g = this.atlas.glyph(ch);
        this.quad(cx, y, g.w * scale, g.h * scale, g.x, g.y, g.w, g.h, c, FLAT);
      }
      cx += FONT_ADVANCE * scale;
    }
    return cx - x;
  }

  flush(): void {
    if (this.uploaded !== this.atlas.version) {
      this.colorTex.needsUpdate = true;
      this.heightTex.needsUpdate = true;
      this.uploaded = this.atlas.version;
    }
    for (const name of ['position', 'aUv', 'aColor', 'aMode']) {
      const a = this.geo.getAttribute(name) as THREE.BufferAttribute;
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.quads * 4 * a.itemSize);
      a.needsUpdate = true;
    }
    this.geo.setDrawRange(0, this.quads * 6);
  }
}
