/*!
 * Pattern Waves for the portfolio hero, adapted from React Bits.
 * https://reactbits.dev/backgrounds/pattern-waves
 *
 * MIT + Commons Clause License Condition v1.0
 * 
 * Copyright (c) 2026 David Haz
 * 
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, and distribute the Software **as part of an application, website, or product**, subject to the following conditions:
 * 
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 * 
 * ## Commons Clause Restriction
 * 
 * You may use this Software, including for any commercial purpose, **so long as you do not sell, sublicense, or redistribute the components themselves-whether alone, in a bundle, or as a ported version.**
 * 
 * The same restriction covers the React Bits tools (Background Studio, Texture Lab, Shape Magic, Center Stage, Sound Lab and any tools added later) and the sounds in the sound library. **You may not sell, sublicense, or redistribute the tools or the sounds themselves, or offer the tools or a substantially similar copy of them as a hosted service-whether alone, in a bundle, or as a ported version.**
 * 
 * What you make with the tools is yours to use. You can use exported code, images, videos, and audio files in any personal or commercial application, website, or product, including paid ones. **You may not sell or redistribute the exports on their own, either individually or as the product itself, such as a sound, texture, background, or template pack.**
 * 
 * ## No Warranty
 * 
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

const vertexSource = `#version 300 es
precision highp float;
precision highp int;

uniform vec2 uSize;
uniform int uColumns;
uniform float uRatio;
uniform float uTime;
uniform float uIntro;
uniform vec3 uPointer;
out float vOpacity;
out float vRadius;

const float PITCH = 9.0;
const float UNIT = 520.0;
const float FOLDS = 5.5;
const float DEPTH = 0.95;
const vec2 HEADING = vec2(0.93969262, 0.34202014);
const vec3 LIGHT = vec3(-0.73296024, -0.26677571, 0.62);

uvec3 scramble(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z;
  v.y += v.z * v.x;
  v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z;
  v.y += v.z * v.x;
  v.z += v.x * v.y;
  return v;
}

vec3 lattice(vec3 corner) {
  uvec3 h = scramble(uvec3(ivec3(corner) + 4096));
  return vec3(h & 65535u) / 32767.5 - 1.0;
}

float gradientNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = p - i;
  vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float n000 = dot(lattice(i), f);
  float n100 = dot(lattice(i + vec3(1.0, 0.0, 0.0)), f - vec3(1.0, 0.0, 0.0));
  float n010 = dot(lattice(i + vec3(0.0, 1.0, 0.0)), f - vec3(0.0, 1.0, 0.0));
  float n110 = dot(lattice(i + vec3(1.0, 1.0, 0.0)), f - vec3(1.0, 1.0, 0.0));
  float n001 = dot(lattice(i + vec3(0.0, 0.0, 1.0)), f - vec3(0.0, 0.0, 1.0));
  float n101 = dot(lattice(i + vec3(1.0, 0.0, 1.0)), f - vec3(1.0, 0.0, 1.0));
  float n011 = dot(lattice(i + vec3(0.0, 1.0, 1.0)), f - vec3(0.0, 1.0, 1.0));
  float n111 = dot(lattice(i + vec3(1.0, 1.0, 1.0)), f - vec3(1.0, 1.0, 1.0));
  return mix(
    mix(mix(n000, n100, u.x), mix(n010, n110, u.x), u.y),
    mix(mix(n001, n101, u.x), mix(n011, n111, u.x), u.y),
    u.z
  );
}

float surface(vec2 p, float t) {
  vec2 side = vec2(-HEADING.y, HEADING.x);
  float u = dot(p, HEADING);
  float v = dot(p, side);
  float bend = gradientNoise(vec3(v * 0.85, u * 0.3, t * 0.05)) * 1.7 + 0.4 * sin(v * 1.6 + t * 0.2);
  float phase = u * FOLDS + bend - t * 0.45;
  float swell = 0.6 + 0.4 * gradientNoise(vec3(u * 0.55 + 3.0, v * 0.45, t * 0.04));
  float fold = sin(phase) + 0.32 * sin(2.0 * phase + 1.3);
  float ripple = 0.16 * sin(u * FOLDS * 2.5 + bend * 1.9 - t * 0.9 + 2.1);
  return (fold + ripple) * swell;
}

float heightAt(vec2 p) {
  float h = surface((p - 0.5 * uSize) / UNIT, uTime) * smoothstep(0.1, 1.0, uIntro);
  float d = distance(p, uPointer.xy) / 50.0;
  return h - uPointer.z * 0.6 * 0.32 * exp(-d * d * 2.0);
}

void main() {
  vec2 cell = vec2(float(gl_VertexID % uColumns), float(gl_VertexID / uColumns));
  vec2 grid = ceil(uSize / PITCH) + 2.0;
  vec2 p = (uSize - grid * PITCH) * 0.5 + (cell + 0.5) * PITCH;
  float h = heightAt(p);
  vec2 gradient = vec2(
    heightAt(p + vec2(PITCH, 0.0)) - heightAt(p - vec2(PITCH, 0.0)),
    heightAt(p + vec2(0.0, PITCH)) - heightAt(p - vec2(0.0, PITCH))
  ) / (2.0 * PITCH);
  vec3 normal = normalize(vec3(-gradient * UNIT * DEPTH * 0.4, 1.0));
  vec3 halfway = normalize(LIGHT + vec3(0.0, 0.0, 1.0));
  float spec = pow(clamp(dot(normal, halfway), 0.0, 1.0), 160.0) * 0.8 * 1.15;
  float hollow = 0.7 + 0.3 * clamp(h * 0.5 + 0.5, 0.0, 1.0);
  float tone = clamp(dot(normal, LIGHT), 0.0, 1.0) * hollow * 0.78 + spec;
  float level = pow(clamp((min(tone, 1.0) - 0.42) * 1.2 + 0.42, 0.0, 1.0), 2.2);
  vec2 centered = p / uSize * 2.0 - 1.0;
  float fade = 1.0 - smoothstep(0.5, 1.18, length(centered));
  float reach = length(p - 0.5 * uSize) / (0.5 * length(uSize));
  float intro = 1.0 - pow(1.0 - min(uIntro / 0.75, 1.0), 3.0);
  float appear = smoothstep(reach - 0.05, reach + 0.3, intro * 1.35);

  vOpacity = fade * appear * (0.22 + 0.78 * level);
  vRadius = PITCH * 0.95 * 0.5 * max(sqrt(level), 0.14) * uRatio;
  p.y += clamp(h * DEPTH * 0.42, -0.48, 0.48) * PITCH;
  gl_Position = vec4(p / uSize * 2.0 - 1.0, 0.0, 1.0);
  gl_PointSize = 2.0 * vRadius + 2.0;
}
`;

const fragmentSource = `#version 300 es
precision highp float;
in float vOpacity;
in float vRadius;
out vec4 color;

void main() {
  float distanceToEdge = length(gl_PointCoord - 0.5) * (2.0 * vRadius + 2.0) - vRadius;
  float alpha = clamp(0.5 - distanceToEdge, 0.0, 1.0) * vOpacity;
  color = vec4(vec3(alpha), alpha);
}
`;

function createProgram(gl) {
  const vertex = gl.createShader(gl.VERTEX_SHADER);
  const fragment = gl.createShader(gl.FRAGMENT_SHADER);
  gl.shaderSource(vertex, vertexSource);
  gl.shaderSource(fragment, fragmentSource);
  gl.compileShader(vertex);
  gl.compileShader(fragment);
  const program = gl.createProgram();
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
  gl.deleteProgram(program);
  return null;
}

function mountWaves(layer) {
  const hero = layer.closest('section');
  const canvas = layer.querySelector('canvas');
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, preserveDrawingBuffer: true });
  if (!gl || !hero) return;

  const compact=matchMedia('(max-width: 700px), (pointer: coarse)');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = { x: 0, y: 0, active: false, strength: 0 };
  let program, uniforms;
  let frame = 0, last = 0, elapsed = 0, visible = false;
  let firstFrameAt=null;

  function prepare() {
    program = createProgram(gl);
    if (!program) return;
    uniforms = Object.fromEntries(
      ['Size', 'Columns', 'Ratio', 'Time', 'Intro', 'Pointer'].map(name => [name, gl.getUniformLocation(program, 'u' + name)])
    );
    gl.useProgram(program);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    schedule();
  }

  function schedule() {
    if (!(document.documentElement.classList.contains('performance-mode')||document.documentElement.classList.contains('page-morph-active')) && !frame && visible && !document.hidden && program) frame = requestAnimationFrame(draw);
  }

  function pause() {
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
    pointer.active = false;
    pointer.strength = 0;
  }

  function draw(now) {
    frame = 0;
    if ((document.documentElement.classList.contains('performance-mode')||document.documentElement.classList.contains('page-morph-active'))) return;
    if(!motion.matches && last && now-last < (compact.matches ? 32 : 16)-0.5){
      schedule();
      return;
    }
    const width = layer.clientWidth;
    const height = layer.clientHeight;
    if (!program || !width || !height) return;

    const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
    last = now;
    if(firstFrameAt===null)firstFrameAt=now;
    if (!motion.matches && now-firstFrameAt>=900) elapsed += dt;
    const ratio = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt((compact.matches ? 520000 : 1800000) / (width * height)));
    const pixelWidth = Math.round(width * ratio);
    const pixelHeight = Math.round(height * ratio);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
      gl.viewport(0, 0, pixelWidth, pixelHeight);
    }

    const columns = Math.ceil(width / 9) + 2;
    const rows = Math.ceil(height / 9) + 2;
    const target = pointer.active && !motion.matches ? 1 : 0;
    pointer.strength += (target - pointer.strength) * Math.min(1, dt * 8);

    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(uniforms.Size, width, height);
    gl.uniform1i(uniforms.Columns, columns);
    gl.uniform1f(uniforms.Ratio, ratio);
    gl.uniform1f(uniforms.Time, motion.matches ? 0 : elapsed * 0.35);
    gl.uniform1f(uniforms.Intro, 1);
    gl.uniform3f(uniforms.Pointer, pointer.x, pointer.y, motion.matches ? 0 : pointer.strength);
    gl.drawArrays(gl.POINTS, 0, columns * rows);
    layer.classList.add('is-rendered');
    if (!motion.matches) schedule();
  }

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) schedule();
    else pause();
  }).observe(layer);

  new ResizeObserver(schedule).observe(layer);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
    else schedule();
  });
  document.addEventListener('gustavo:performance', () => { pause(); schedule(); });
  document.addEventListener('gustavo:morph', () => { pause(); schedule(); });
  motion.addEventListener('change', () => {
    pause();
    schedule();
  });

  hero.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || motion.matches) return;
    const bounds = layer.getBoundingClientRect();
    pointer.x = event.clientX - bounds.left;
    pointer.y = bounds.bottom - event.clientY;
    pointer.active = pointer.x >= 0 && pointer.x <= bounds.width &&
      pointer.y >= 0 && pointer.y <= bounds.height;
  }, { passive: true });
  hero.addEventListener('pointerleave', () => { pointer.active = false; });
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    pause();
    program = null;
    layer.classList.remove('is-rendered');
  });
  canvas.addEventListener('webglcontextrestored', prepare);

  prepare();
}

const layer = document.querySelector('.home-pattern-waves');
if(layer){if(window.GustavoMorph)window.GustavoMorph.whenIdle(()=>mountWaves(layer));else mountWaves(layer);}
