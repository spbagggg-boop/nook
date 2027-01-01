/* Nook 3D · SKY5 그림체 포스트프로세싱 — 부드러운 빛 번짐(bloom) + 파스텔 따뜻한 색보정 + 옅은 안개·비네트·종이 입자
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
      uBloom: { value: 0.85 },
      uWarm: { value: 1.0 },
      uFog: { value: 0.0 },
      uSoft: { value: 1.0 },
    };
    this.mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, depthTest: false, depthWrite: false,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: `
        uniform sampler2D tScene; uniform vec2 uRes; uniform float uTime; uniform float uBloom; uniform float uWarm; uniform float uSoft;
        varying vec2 vUv;
        vec3 tap(vec2 uv){ return texture2D(tScene, clamp(uv, vec2(0.0), vec2(1.0))).rgb; }
        void main(){
          vec2 px = 1.0 / max(uRes, vec2(1.0));
          vec3 c = tap(vUv);
          // ── 부드러운 빛 번짐: 밝은 부분만 고리 모양 12탭으로 모아 더한다 (물감 번짐) ──
          vec3 glow = vec3(0.0);
          float wsum = 0.0;
          for (int i = 0; i < 12; i++) {
            float a = float(i) * 0.5235988;
            float rad = (mod(float(i), 2.0) < 0.5) ? 5.0 : 11.0;
            vec2 o = vec2(cos(a), sin(a)) * px * rad * 1.9 * uSoft;
            vec3 s = tap(vUv + o);
            float b = max(0.0, (s.r * 0.3 + s.g * 0.55 + s.b * 0.15) - 0.86);
            glow += s * b;
            wsum += 1.0;
          }
          glow /= wsum;
          c += glow * uBloom * 2.4;
          // ── 파스텔 색보정: 채도 살짝 낮게, 따뜻한 종이빛, 들뜬 그림자, 낮은 대비 ──
          float l = dot(c, vec3(0.299, 0.587, 0.114));
          c = mix(vec3(l), c, 1.24);
          c *= mix(vec3(1.0), vec3(1.035, 1.008, 0.962), uWarm);
          c += vec3(0.010, 0.014, 0.026) * (1.0 - clamp(l, 0.0, 1.0)) * uWarm;
          c = clamp(c, 0.0, 1.0);
          c = mix(c, c * c * (3.0 - 2.0 * c), 0.14);                 // 부드러운 S 곡선 (대비 낮춤)
          c = c + vec3(0.02, 0.035, 0.05) * (c * (1.0 - c)) * 2.0;      // 밝은 곳이 은은히 스스로 빛나는 느낌                 // 아주 옅은 크림빛 베일
          // ── 부드러운 비네트 ──
          vec2 q = (vUv - 0.5) * vec2(1.06, 1.0);
          float v = smoothstep(0.92, 0.30, length(q));
          c *= mix(0.92, 1.0, v);
          // ── 아주 옅은 종이 입자 (물감 캔버스) ──
          float n = fract(sin(dot(floor(vUv * uRes * 0.5), vec2(12.9898, 78.233))) * 43758.5453);
          c += (n - 0.5) * 0.014;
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

  setMood(o = {}) {   // 방(밤/낮)별로 번짐·색온도 조절
    if (o.bloom != null) this.uniforms.uBloom.value = o.bloom;
    if (o.warm != null) this.uniforms.uWarm.value = o.warm;
    if (o.soft != null) this.uniforms.uSoft.value = o.soft;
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
