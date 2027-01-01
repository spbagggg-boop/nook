/* Nook 3D · v6 밤 호수 원화 포스트프로세싱 — 빛을 머금은 번짐(bloom) + 맑고 쨍한 색 + 깊은 남색 그림자 + 비네트 + 옅은 물감 입자
   scene → rtScene(linear half-float) → 한 패스 합성(화면). 외부 라이브러리 없이 자체 구현. */
import * as THREE from 'three';

export class PainterPost {
  constructor(renderer) {
    this.renderer = renderer;
    const gl = renderer.getContext();
    const webgl2 = renderer.capabilities.isWebGL2 !== false;
    const halfOk = webgl2 ? !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')) : false;
    this.type = halfOk ? THREE.HalfFloatType : THREE.UnsignedByteType;
    this.enabled = true;
    this.rt = new THREE.WebGLRenderTarget(4, 4, {
      type: this.type, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
      depthBuffer: true, stencilBuffer: false,
    });
    this.rt.texture.colorSpace = THREE.NoColorSpace;
    this.rt.texture.generateMipmaps = false;
    this.scene = new THREE.Scene();
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.uniforms = {
      tScene: { value: this.rt.texture },
      uRes: { value: new THREE.Vector2(4, 4) },
      uTime: { value: 0 },
      uBloom: { value: 0.60 },     // 번짐 세기
      uThresh: { value: 0.40 },    // 번짐 문턱 (linear)
      uSat: { value: 1.16 },       // 채도
      uContrast: { value: 0.22 },  // S 곡선
      uWarm: { value: 1.0 },       // 색온도 (1=중성, >1 따뜻)
      uGrain: { value: 0.010 },
      uVig: { value: 0.82 },
      uSoft: { value: 1.0 },
      uSheen: { value: 0.55 },     // 밝은 곳 스스로 빛나는 느낌
    };
    this.mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, depthTest: false, depthWrite: false,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: `
        uniform sampler2D tScene; uniform vec2 uRes; uniform float uTime;
        uniform float uBloom, uThresh, uSat, uContrast, uWarm, uGrain, uVig, uSoft, uSheen;
        varying vec2 vUv;
        vec3 tap(vec2 uv){ return texture2D(tScene, clamp(uv, vec2(0.0), vec2(1.0))).rgb; }
        float luma(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
        void main(){
          vec2 px = 1.0 / max(uRes, vec2(1.0));
          vec3 c = tap(vUv);
          // ── 빛을 머금은 번짐: 밝은 부분(구름·꽃·빛 입자)이 안에서 빛나듯 두 고리 16탭 ──
          vec3 glow = vec3(0.0);
          float wsum = 0.0;
          float rs = uSoft * (uRes.y / 780.0);
          for (int i = 0; i < 16; i++) {
            float a = float(i) * 0.3926991;
            float rad = (mod(float(i), 2.0) < 0.5) ? 5.5 : 17.0;
            vec2 o = vec2(cos(a), sin(a)) * px * rad * rs;
            vec3 s = tap(vUv + o);
            float b = max(0.0, luma(s) - uThresh);
            glow += s * b;
            wsum += 1.0;
          }
          glow /= wsum;
          c += glow * uBloom * 1.3;
          // ── 쨍한 색: 채도 ↑ · 깊은 남색 그림자 · 밝은 곳은 스스로 빛남 ──
          float l = luma(c);
          c = mix(vec3(l), c, uSat);
          c *= mix(vec3(0.94, 0.97, 1.0), vec3(1.03, 1.0, 0.965), clamp(uWarm - 0.5, 0.0, 1.0) * 2.0);
          c += vec3(0.006, 0.012, 0.030) * (1.0 - clamp(l, 0.0, 1.0));
          c = clamp(c, 0.0, 1.0);
          c = mix(c, c * c * (3.0 - 2.0 * c), uContrast);
          c += vec3(0.030, 0.045, 0.060) * (c * (1.0 - c)) * 2.0 * uSheen;
          // ── 부드러운 비네트 ──
          vec2 q = (vUv - 0.5) * vec2(1.06, 1.0);
          float v = smoothstep(0.95, 0.28, length(q));
          c *= mix(uVig, 1.0, v);
          // ── 아주 옅은 물감 입자 ──
          float n = fract(sin(dot(floor(vUv * uRes * 0.5), vec2(12.9898, 78.233))) * 43758.5453);
          c += (n - 0.5) * uGrain;
          gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
          #include <colorspace_fragment>
        }`,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  setSize(w, h, dpr) {
    const W = Math.max(2, Math.round(w * dpr)), H = Math.max(2, Math.round(h * dpr));
    this.rt.setSize(W, H);
    this.uniforms.uRes.value.set(W, H);
  }

  setMood(o = {}) {
    const map = { bloom: 'uBloom', soft: 'uSoft', thresh: 'uThresh', sat: 'uSat', contrast: 'uContrast', warm: 'uWarm', grain: 'uGrain', vig: 'uVig', sheen: 'uSheen' };
    for (const k in map) if (o[k] != null) this.uniforms[map[k]].value = o[k];
  }

  render(scene, camera, time) {
    const r = this.renderer;
    if (!this.enabled) { r.setRenderTarget(null); r.render(scene, camera); return; }
    this.uniforms.uTime.value = time || 0;
    try {
      r.setRenderTarget(this.rt);
      r.render(scene, camera);
      r.setRenderTarget(null);
      r.render(this.scene, this.cam);
    } catch (e) {
      this.enabled = false;
      r.setRenderTarget(null);
      r.render(scene, camera);
    }
  }
}
