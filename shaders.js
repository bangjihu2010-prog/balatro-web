/**
 * BALATRO-WEB AAA — WebGL2 Swirl, Boss Atmosphere, CRT & Flame Shaders
 * 100% original procedural GLSL (precision highp float for iOS/iPad Safari stability).
 * Graceful Canvas2D fallback if WebGL2/WebGL is unavailable or context is lost.
 */
(function (global) {
  'use strict';

  const PALETTES = {
    title:         { c1: [0.85, 0.24, 0.26], c2: [0.16, 0.34, 0.62], c3: [0.06, 0.07, 0.12], speed: 1.0, contrast: 3.3, spin: 0.28 },
    small:         { c1: [0.11, 0.50, 0.37], c2: [0.06, 0.30, 0.33], c3: [0.04, 0.11, 0.10], speed: 0.9, contrast: 3.1, spin: 0.22 },
    big:           { c1: [0.14, 0.37, 0.72], c2: [0.22, 0.18, 0.52], c3: [0.04, 0.07, 0.15], speed: 1.15, contrast: 3.4, spin: 0.30 },
    shop:          { c1: [0.58, 0.28, 0.14], c2: [0.30, 0.14, 0.32], c3: [0.08, 0.05, 0.09], speed: 0.72, contrast: 3.0, spin: 0.18 },
    boss_crimson:  { c1: [0.78, 0.13, 0.22], c2: [0.36, 0.06, 0.14], c3: [0.07, 0.02, 0.04], speed: 1.55, contrast: 3.8, spin: 0.42 },
    boss_violet:   { c1: [0.50, 0.16, 0.72], c2: [0.20, 0.08, 0.42], c3: [0.05, 0.02, 0.10], speed: 1.45, contrast: 3.7, spin: 0.38 },
    boss_emerald:  { c1: [0.10, 0.54, 0.30], c2: [0.26, 0.38, 0.10], c3: [0.03, 0.09, 0.05], speed: 1.35, contrast: 3.6, spin: 0.34 },
    boss_amber:    { c1: [0.72, 0.42, 0.10], c2: [0.42, 0.18, 0.06], c3: [0.09, 0.05, 0.02], speed: 1.4, contrast: 3.6, spin: 0.35 },
    boss_abyss:    { c1: [0.06, 0.45, 0.55], c2: [0.08, 0.18, 0.40], c3: [0.02, 0.05, 0.09], speed: 1.5, contrast: 3.7, spin: 0.40 }
  };

  function getMoodForBoss(bossId) {
    if (!bossId) return 'boss_crimson';
    if (['wall', 'violet_vessel', 'mouth', 'arm'].includes(bossId)) return 'boss_violet';
    if (['club', 'goad', 'plant', 'serpent'].includes(bossId)) return 'boss_emerald';
    if (['suit_d', 'psychic', 'acorn', 'flint'].includes(bossId)) return 'boss_amber';
    if (['eye', 'water', 'needle'].includes(bossId)) return 'boss_abyss';
    return 'boss_crimson';
  }

  const VERT_SRC = `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main() {
      vUv = aPos * 0.5 + 0.5;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;

  const BG_FRAG_SRC = `
    precision highp float;
    varying vec2 vUv;
    uniform vec2 uRes;
    uniform float uTime;
    uniform float uSpin;
    uniform float uContrast;
    uniform float uFlash;
    uniform float uPulse;
    uniform float uCrt;
    uniform vec3 uC1;
    uniform vec3 uC2;
    uniform vec3 uC3;

    vec2 barrel(vec2 uv, float amt) {
      vec2 p = uv * 2.0 - 1.0;
      float r2 = dot(p, p);
      p *= 1.0 + amt * r2;
      return p * 0.5 + 0.5;
    }

    void main() {
      vec2 uv = uCrt > 0.5 ? barrel(vUv, 0.045) : vUv;
      vec2 screen = (uv - 0.5) * uRes;
      float minDim = min(uRes.x, uRes.y);

      // Subtle retro pixel quantization blended smooth so it reads sharp on Retina
      float pixelSize = max(1.0, minDim / 360.0);
      vec2 p = floor(screen / pixelSize) * pixelSize;
      float pLen = length(p) / (minDim * 0.55);

      // Polar domain warp vortex
      float ang = atan(p.y, p.x) + uTime * uSpin * 0.45 - 1.65 * pLen * (0.45 + 0.15 * sin(uTime * 0.35));
      vec2 w = vec2(cos(ang), sin(ang)) * pLen * 2.8;
      vec2 w2 = vec2(w.x + w.y);

      for (int i = 0; i < 5; i++) {
        float fi = float(i);
        w2 += sin(max(w.x, w.y) + fi * 0.25) + w;
        w += 0.48 * vec2(
          cos(4.7123 + 0.38 * w2.y + uTime * 0.16),
          sin(w2.x - 0.13 * uTime)
        );
        w -= 0.85 * cos(w.x + w.y) - 0.72 * sin(w.x * 0.69 - w.y);
      }

      float field = clamp(length(w) * 0.18 * (uContrast * 0.31), 0.0, 2.0);
      float c1p = max(0.0, 1.0 - uContrast * 0.58 * abs(1.0 - field));
      float c2p = max(0.0, 1.0 - uContrast * 0.58 * abs(field));
      float c3p = max(0.0, 1.0 - min(1.0, c1p + c2p));

      // Gentle radial illumination + pulse on scoring hits
      float light = (0.12 + uPulse * 0.24) * max(c1p * 3.0 - 2.0, 0.0)
                  + (0.10 + uPulse * 0.18) * max(c2p * 3.0 - 2.0, 0.0);

      vec3 col = uC1 * c1p + uC2 * c2p + uC3 * c3p + vec3(light * 0.9, light * 0.85, light);

      // Subtle CRT scanlines + vignette (keeps cards crisp & readable)
      if (uCrt > 0.5) {
        float scan = 0.96 + 0.04 * sin(vUv.y * uRes.y * 1.65);
        col *= scan;
        vec2 edge = (vUv - 0.5) * 2.0;
        float vig = 1.0 - smoothstep(0.68, 1.52, dot(edge, edge));
        col *= (0.58 + 0.42 * vig);
      }

      // Soft warm felt center spot so cards pop cleanly
      float spot = 1.0 - smoothstep(0.0, 0.92, length(vUv - vec2(0.5, 0.52)));
      col += vec3(0.04, 0.045, 0.055) * spot;

      // Big hand white-gold flash
      col = mix(col, vec3(1.0, 0.94, 0.82), clamp(uFlash, 0.0, 0.65));

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `;

  const FLAME_FRAG_SRC = `
    precision highp float;
    varying vec2 vUv;
    uniform float uTime;
    uniform float uIntensity;
    uniform float uOverkill;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
        u.y
      );
    }

    float fbm(vec2 p) {
      float v = 0.0;
      float a = 0.5;
      for (int i = 0; i < 4; i++) {
        v += a * noise(p);
        p *= 2.08;
        a *= 0.5;
      }
      return v;
    }

    void main() {
      if (uIntensity <= 0.01) {
        gl_FragColor = vec4(0.0);
        return;
      }
      vec2 uv = vUv;
      float y = uv.y;
      float cx = abs(uv.x - 0.5) * 2.0;

      // Dual-scrolling turbulent fire noise
      float n1 = fbm(vec2(uv.x * 4.5, y * 3.8 - uTime * (2.6 + uIntensity * 1.4)));
      float n2 = fbm(vec2(uv.x * 8.2 + 3.1, y * 6.0 - uTime * (3.8 + uIntensity * 2.0)));
      float n = n1 * 0.62 + n2 * 0.38;

      float taper = (1.0 - cx * 0.88) * (1.0 - smoothstep(0.05, 0.96, y));
      float shape = smoothstep(0.24 - uIntensity * 0.22, 0.72, n * 1.25 * taper + (1.0 - y) * 0.45 * uIntensity);

      // Normal fiery orange/gold -> Overkill electric blue-white core
      vec3 outerFire = mix(vec3(0.98, 0.22, 0.12), vec3(0.24, 0.52, 1.0), clamp(uOverkill, 0.0, 1.0));
      vec3 midFire   = mix(vec3(1.0, 0.62, 0.12), vec3(0.50, 0.86, 1.0), clamp(uOverkill, 0.0, 1.0));
      vec3 coreFire  = vec3(1.0, 0.96, 0.85);

      vec3 col = mix(outerFire, midFire, smoothstep(0.25, 0.68, shape));
      col = mix(col, coreFire, smoothstep(0.72, 0.98, shape * (1.0 - y * 0.45)));

      float alpha = clamp(shape * uIntensity * 1.05, 0.0, 0.92);
      // Soft side fade
      alpha *= smoothstep(1.0, 0.55, cx);
      gl_FragColor = vec4(col, alpha);
    }
  `;

  function compileShader(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.warn('Shader compile error:', gl.getShaderInfoLog(sh));
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  function createProgram(gl, vsSrc, fsSrc) {
    const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return null;
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.warn('Shader link error:', gl.getProgramInfoLog(prog));
      gl.deleteProgram(prog);
      return null;
    }
    return prog;
  }

  class SwirlEngine {
    constructor(canvas) {
      this.canvas = canvas;
      this.crtEnabled = true;
      this.reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.time = 12.0;
      this.flash = 0;
      this.pulse = 0;
      this.cur = { ...PALETTES.title, c1: [...PALETTES.title.c1], c2: [...PALETTES.title.c2], c3: [...PALETTES.title.c3] };
      this.target = { ...PALETTES.title, c1: [...PALETTES.title.c1], c2: [...PALETTES.title.c2], c3: [...PALETTES.title.c3] };
      this.gl = null;
      this.ctx2d = null;
      this.initGL();
      this.resize();
      window.addEventListener('resize', () => this.resize());
    }

    initGL() {
      try {
        const opts = { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' };
        this.gl = this.canvas.getContext('webgl2', opts) || this.canvas.getContext('webgl', opts) || this.canvas.getContext('experimental-webgl', opts);
        if (!this.gl) throw new Error('No WebGL');
        const gl = this.gl;
        this.prog = createProgram(gl, VERT_SRC, BG_FRAG_SRC);
        if (!this.prog) throw new Error('Program failed');
        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        const pos = gl.getAttribLocation(this.prog, 'aPos');
        gl.enableVertexAttribArray(pos);
        gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
        this.u = {
          res: gl.getUniformLocation(this.prog, 'uRes'),
          time: gl.getUniformLocation(this.prog, 'uTime'),
          spin: gl.getUniformLocation(this.prog, 'uSpin'),
          contrast: gl.getUniformLocation(this.prog, 'uContrast'),
          flash: gl.getUniformLocation(this.prog, 'uFlash'),
          pulse: gl.getUniformLocation(this.prog, 'uPulse'),
          crt: gl.getUniformLocation(this.prog, 'uCrt'),
          c1: gl.getUniformLocation(this.prog, 'uC1'),
          c2: gl.getUniformLocation(this.prog, 'uC2'),
          c3: gl.getUniformLocation(this.prog, 'uC3')
        };
        this.canvas.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
          this.gl = null;
          this.ctx2d = this.canvas.getContext('2d');
        });
      } catch (err) {
        this.gl = null;
        this.ctx2d = this.canvas.getContext('2d');
      }
    }

    resize() {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const isMobile = w <= 768;
      // Render swirl at 0.55–0.75 scale for buttery 60–120fps on iPad/mobile Retina
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const scale = isMobile ? 0.52 : 0.72;
      this.canvas.width = Math.max(320, Math.floor(w * dpr * scale));
      this.canvas.height = Math.max(240, Math.floor(h * dpr * scale));
      if (this.gl) {
        this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      }
    }

    setMood(moodKey) {
      const p = PALETTES[moodKey] || PALETTES.small;
      this.target = { ...p, c1: [...p.c1], c2: [...p.c2], c3: [...p.c3] };
    }

    setBossMood(bossId) {
      this.setMood(getMoodForBoss(bossId));
    }

    triggerFlash(strength = 0.32) {
      this.flash = Math.min(0.65, this.flash + strength);
      this.pulse = Math.min(1.0, this.pulse + strength * 2.2);
    }

    triggerPulse(strength = 0.45) {
      this.pulse = Math.min(1.0, this.pulse + strength);
    }

    tick(dt) {
      const k = Math.min(1, dt * 2.6);
      for (let i = 0; i < 3; i++) {
        this.cur.c1[i] += (this.target.c1[i] - this.cur.c1[i]) * k;
        this.cur.c2[i] += (this.target.c2[i] - this.cur.c2[i]) * k;
        this.cur.c3[i] += (this.target.c3[i] - this.cur.c3[i]) * k;
      }
      this.cur.speed += (this.target.speed - this.cur.speed) * k;
      this.cur.contrast += (this.target.contrast - this.cur.contrast) * k;
      this.cur.spin += (this.target.spin - this.cur.spin) * k;

      this.flash *= Math.pow(0.015, dt);
      this.pulse *= Math.pow(0.08, dt);

      if (!this.reducedMotion) {
        this.time += dt * (this.cur.speed + this.pulse * 0.65);
      }

      if (this.gl) {
        const gl = this.gl;
        gl.useProgram(this.prog);
        gl.uniform2f(this.u.res, this.canvas.width, this.canvas.height);
        gl.uniform1f(this.u.time, this.time);
        gl.uniform1f(this.u.spin, this.cur.spin);
        gl.uniform1f(this.u.contrast, this.cur.contrast);
        gl.uniform1f(this.u.flash, this.flash);
        gl.uniform1f(this.u.pulse, this.pulse);
        gl.uniform1f(this.u.crt, this.crtEnabled ? 1.0 : 0.0);
        gl.uniform3f(this.u.c1, this.cur.c1[0], this.cur.c1[1], this.cur.c1[2]);
        gl.uniform3f(this.u.c2, this.cur.c2[0], this.cur.c2[1], this.cur.c2[2]);
        gl.uniform3f(this.u.c3, this.cur.c3[0], this.cur.c3[1], this.cur.c3[2]);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      } else if (this.ctx2d) {
        const ctx = this.ctx2d;
        const w = this.canvas.width, h = this.canvas.height;
        const toRgb = (c) => `rgb(${Math.round(c[0]*255)},${Math.round(c[1]*255)},${Math.round(c[2]*255)})`;
        const g = ctx.createRadialGradient(w * 0.5, h * 0.45, w * 0.05, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
        g.addColorStop(0, toRgb(this.cur.c1));
        g.addColorStop(0.55, toRgb(this.cur.c2));
        g.addColorStop(1, toRgb(this.cur.c3));
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }
    }
  }

  class FlameRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.intensity = 0;
      this.targetIntensity = 0;
      this.overkill = 0;
      this.targetOverkill = 0;
      this.time = 0;
      this.gl = null;
      this.initGL();
    }

    initGL() {
      try {
        const opts = { alpha: true, premultipliedAlpha: false, antialias: false, depth: false };
        this.gl = this.canvas.getContext('webgl2', opts) || this.canvas.getContext('webgl', opts);
        if (!this.gl) return;
        const gl = this.gl;
        this.prog = createProgram(gl, VERT_SRC, FLAME_FRAG_SRC);
        if (!this.prog) { this.gl = null; return; }
        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        const pos = gl.getAttribLocation(this.prog, 'aPos');
        gl.enableVertexAttribArray(pos);
        gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
        this.u = {
          time: gl.getUniformLocation(this.prog, 'uTime'),
          intensity: gl.getUniformLocation(this.prog, 'uIntensity'),
          overkill: gl.getUniformLocation(this.prog, 'uOverkill')
        };
      } catch (e) {
        this.gl = null;
      }
    }

    setFlame(intensity, overkill = 0) {
      this.targetIntensity = Math.max(0, Math.min(1.25, intensity));
      this.targetOverkill = Math.max(0, Math.min(1.0, overkill));
    }

    tick(dt) {
      const k = Math.min(1, dt * 6);
      this.intensity += (this.targetIntensity - this.intensity) * k;
      this.overkill += (this.targetOverkill - this.overkill) * k;
      if (this.gl) {
        const gl = this.gl;
        if (this.intensity <= 0.01) {
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);
          return;
        }
        this.time += dt;
        gl.viewport(0, 0, this.canvas.width, this.canvas.height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.useProgram(this.prog);
        gl.uniform1f(this.u.time, this.time);
        gl.uniform1f(this.u.intensity, this.intensity);
        gl.uniform1f(this.u.overkill, this.overkill);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    }
  }

  global.AAAShaders = { SwirlEngine, FlameRenderer, PALETTES, getMoodForBoss };
})(window);
