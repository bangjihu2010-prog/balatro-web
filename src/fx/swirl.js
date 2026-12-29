/**
 * ROYAL FLUSH — WebGL2 Domain-Warped Luxury Casino Swirl Background
 * Smooth 1.2s palette crossfade, brass highlight veins, vignette, film grain,
 * scoring pulse surge, DPR scaling cap, context-loss recovery & Canvas2D fallback.
 */

const PALETTES = {
  menu:     { a: '#5e0f1c', b: '#0f3d2e', c: '#160908', speed: 0.75, contrast: 3.1, spin: 0.24 },
  small:    { a: '#0f543d', b: '#0a3335', c: '#05120e', speed: 0.85, contrast: 3.1, spin: 0.20 },
  big:      { a: '#17488a', b: '#251d5c', c: '#050914', speed: 1.05, contrast: 3.3, spin: 0.28 },
  shop:     { a: '#6b3617', b: '#3d152e', c: '#100709', speed: 0.65, contrast: 2.9, spin: 0.16 },
  pvp:      { a: '#7f1625', b: '#133a7a', c: '#0a070f', speed: 1.25, contrast: 3.4, spin: 0.32 },
  gameover: { a: '#2e2929', b: '#1c181a', c: '#0b0a0c', speed: 0.28, contrast: 2.6, spin: 0.08 },
  victory:  { a: '#9e7019', b: '#521520', c: '#130b05', speed: 1.15, contrast: 3.3, spin: 0.30 }
};

function hexToVec3(hex) {
  const s = String(hex || '#112233').replace('#', '');
  const full = s.length === 3 ? s.split('').map(ch => ch + ch).join('') : s.padEnd(6, '0');
  const n = parseInt(full, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function darken(v, f = 0.22) {
  return [v[0] * f, v[1] * f, v[2] * f];
}

function lerpVec3(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

const VERT_SRC = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAG_SRC = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform vec2 uRes;
uniform float uTime;
uniform float uSpin;
uniform float uContrast;
uniform float uPulse;
uniform vec3 uC1;
uniform vec3 uC2;
uniform vec3 uC3;
uniform float uCRT;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  vec2 uv = vUv;
  vec2 res = max(uRes, vec2(1.0));
  vec2 p = (gl_FragCoord.xy - 0.5 * res) / min(res.x, res.y);
  p *= 1.85;

  // Domain-warped swirl rotation
  float len = length(p);
  float angle = atan(p.y, p.x) + uTime * uSpin * 0.14 - len * (0.92 + 0.25 * sin(uTime * 0.18));
  vec2 q = vec2(cos(angle), sin(angle)) * len;

  float t = uTime * 0.22;
  vec2 w = q;
  for (int i = 0; i < 4; i++) {
    float fi = float(i) + 1.0;
    w += 0.34 / fi * vec2(
      sin(fi * 1.9 * w.y + t + uPulse * 0.35),
      cos(fi * 1.85 * w.x - t * 0.85)
    );
  }

  float paint = sin(w.x * 1.65 + w.y * 1.35 + t * 0.4) * 0.5 + 0.5;
  float ridge = pow(max(0.0, 1.0 - abs(sin((w.x - w.y) * 2.1))), 5.5);

  float c1w = smoothstep(0.18, 0.88, paint);
  float c2w = smoothstep(0.0, 0.72, 1.0 - paint);
  float contrastMix = clamp(c1w * uContrast * 0.35, 0.0, 1.0);

  vec3 col = mix(uC3, uC2, c2w * 0.85);
  col = mix(col, uC1, contrastMix);

  // Subtle warm brass-gold luminous filament veins
  vec3 brass = vec3(0.86, 0.68, 0.31);
  col += brass * ridge * (0.14 + uPulse * 0.22);

  // Warm overhead chandelier spotlight + rich deep mahogany edge vignette
  float spot = exp(-dot(p * vec2(0.55, 0.68), p * vec2(0.55, 0.68)) * 0.85);
  col *= 0.62 + spot * 0.56;
  col += uC1 * uPulse * 0.18 * spot;

  float vig = smoothstep(1.95, 0.35, len);
  col *= 0.52 + 0.48 * vig;

  // Fine film grain
  float g = (hash21(gl_FragCoord.xy + fract(uTime) * 31.7) - 0.5) * 0.028;
  col += g;

  // Optional CRT scanline softness
  if (uCRT > 0.5) {
    float scan = sin(gl_FragCoord.y * 3.14159 * 0.85) * 0.032;
    col -= scan;
  }

  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

export class SwirlBG {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = null;
    this.ctx2d = null;
    this.program = null;
    this.uniforms = null;
    this.running = true;
    this.crt = 1.0;
    this.pulseVal = 0;
    this.reducedMotion = false;
    this.time = 0;
    this.lastTs = performance.now();

    const start = PALETTES.menu;
    this.cur = {
      c1: hexToVec3(start.a), c2: hexToVec3(start.b), c3: hexToVec3(start.c),
      speed: start.speed, contrast: start.contrast, spin: start.spin
    };
    this.target = structuredClone(this.cur);

    this.initGL();
    this.resize();
    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.gl = null;
    });
    canvas.addEventListener('webglcontextrestored', () => this.initGL());
  }

  initGL() {
    if (!this.canvas) return;
    try {
      const gl = this.canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
      if (!gl) {
        this.ctx2d = this.canvas.getContext('2d');
        return;
      }
      const compile = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        return s;
      };
      const prog = gl.createProgram();
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT_SRC));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG_SRC));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));

      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, 'aPos');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

      this.gl = gl;
      this.program = prog;
      this.uniforms = {
        res: gl.getUniformLocation(prog, 'uRes'),
        time: gl.getUniformLocation(prog, 'uTime'),
        spin: gl.getUniformLocation(prog, 'uSpin'),
        contrast: gl.getUniformLocation(prog, 'uContrast'),
        pulse: gl.getUniformLocation(prog, 'uPulse'),
        c1: gl.getUniformLocation(prog, 'uC1'),
        c2: gl.getUniformLocation(prog, 'uC2'),
        c3: gl.getUniformLocation(prog, 'uC3'),
        crt: gl.getUniformLocation(prog, 'uCRT')
      };
    } catch {
      this.gl = null;
      this.ctx2d = this.canvas.getContext('2d');
    }
  }

  resize() {
    if (!this.canvas) return;
    const scale = Math.min(window.devicePixelRatio || 1, 1.0) * (window.innerWidth < 768 ? 0.55 : 0.72);
    const w = Math.max(2, Math.floor(window.innerWidth * scale));
    const h = Math.max(2, Math.floor(window.innerHeight * scale));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      if (this.gl) this.gl.viewport(0, 0, w, h);
    }
  }

  setPalette(paletteOrObj, opts = {}) {
    if (typeof paletteOrObj === 'string' && PALETTES[paletteOrObj]) {
      const p = PALETTES[paletteOrObj];
      this.target = {
        c1: hexToVec3(p.a),
        c2: hexToVec3(p.b),
        c3: hexToVec3(p.c),
        speed: opts.speed ?? p.speed,
        contrast: p.contrast,
        spin: p.spin
      };
    } else if (paletteOrObj && typeof paletteOrObj === 'object') {
      const c1 = hexToVec3(paletteOrObj.a || '#7a1c28');
      const c2 = hexToVec3(paletteOrObj.b || '#1c1828');
      this.target = {
        c1,
        c2,
        c3: darken(c2, 0.25),
        speed: opts.speed ?? 1.25,
        contrast: 3.4,
        spin: 0.34
      };
    }
  }

  pulse(strength = 0.6) {
    this.pulseVal = Math.min(1.4, this.pulseVal + strength);
  }

  step(dt) {
    const rate = Math.min(1, dt * 1.9);
    this.cur.c1 = lerpVec3(this.cur.c1, this.target.c1, rate);
    this.cur.c2 = lerpVec3(this.cur.c2, this.target.c2, rate);
    this.cur.c3 = lerpVec3(this.cur.c3, this.target.c3, rate);
    this.cur.speed += (this.target.speed - this.cur.speed) * rate;
    this.cur.contrast += (this.target.contrast - this.cur.contrast) * rate;
    this.cur.spin += (this.target.spin - this.cur.spin) * rate;
    this.pulseVal = Math.max(0, this.pulseVal - dt * 1.8);

    const motion = this.reducedMotion ? 0.15 : 1.0;
    this.time += dt * motion * (this.cur.speed + this.pulseVal * 1.4);

    if (this.gl && this.program) {
      const gl = this.gl;
      gl.useProgram(this.program);
      gl.uniform2f(this.uniforms.res, this.canvas.width, this.canvas.height);
      gl.uniform1f(this.uniforms.time, this.time);
      gl.uniform1f(this.uniforms.spin, this.cur.spin);
      gl.uniform1f(this.uniforms.contrast, this.cur.contrast);
      gl.uniform1f(this.uniforms.pulse, this.pulseVal);
      gl.uniform3fv(this.uniforms.c1, this.cur.c1);
      gl.uniform3fv(this.uniforms.c2, this.cur.c2);
      gl.uniform3fv(this.uniforms.c3, this.cur.c3);
      gl.uniform1f(this.uniforms.crt, this.crt);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    } else if (this.ctx2d) {
      const ctx = this.ctx2d;
      const w = this.canvas.width;
      const h = this.canvas.height;
      const toCss = (v) => `rgb(${Math.round(v[0]*255)},${Math.round(v[1]*255)},${Math.round(v[2]*255)})`;
      const gr = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
      gr.addColorStop(0, toCss(this.cur.c1));
      gr.addColorStop(0.55, toCss(this.cur.c2));
      gr.addColorStop(1, toCss(this.cur.c3));
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, w, h);
    }
  }
}
