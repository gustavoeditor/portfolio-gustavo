// A small, self-contained renderer for the Creative Hub hero.
const vertexSource = `#version 300 es
void main() {
  vec2 corners = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(corners * 2.0 - 1.0, 0.0, 1.0);
}`;

const fragmentSource = `#version 300 es
precision highp float;
uniform vec2 uSize;
uniform vec3 uPointer;
uniform float uTime;
out vec4 pixel;

const vec3 CAMERA = vec3(4.8, 5.0, 6.3);
const vec3 TILE_HALF = vec3(0.374, 0.078, 0.374);
const float RADIUS = 0.075;
const float TILE_CENTER = 0.145;
const vec3 COBALT = vec3(0.10, 0.25, 0.63);
const vec3 ICE = vec3(0.79, 0.90, 1.0);

vec3 rayFor(vec2 paper) {
  vec3 forward = normalize(vec3(-0.18, 0.0, 0.12) - CAMERA);
  vec3 right = normalize(cross(forward, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(right, forward);
  return normalize(forward * 3.22 + right * paper.x + up * paper.y);
}

vec3 tileLocal(vec3 p) {
  return vec3(fract(p.x) - 0.5, p.y - TILE_CENTER, fract(p.z) - 0.5);
}

float distanceToTile(vec3 p) {
  vec3 q = abs(tileLocal(p)) - TILE_HALF;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - RADIUS;
}

vec3 normalAt(vec3 p) {
  vec3 local = tileLocal(p);
  vec3 rounded = max(abs(local) - TILE_HALF, 0.0);
  return normalize(rounded * sign(local) + vec3(0.0, 0.00001, 0.0));
}

float trace(vec3 ray) {
  float t = (0.299 - CAMERA.y) / ray.y;
  float end = (-0.006 - CAMERA.y) / ray.y;
  for (int step = 0; step < 64; ++step) {
    vec3 p = CAMERA + ray * t;
    float d = distanceToTile(p);
    if (d < 0.00055) return t;
    t += max(d * 0.78, 0.0006);
    if (t >= end) break;
  }
  return -1.0;
}

vec2 lightAt(vec2 screen) {
  vec3 ray = rayFor(screen);
  return (CAMERA + ray * ((0.04 - CAMERA.y) / ray.y)).xz;
}

float falloff(vec2 point, vec2 light, float sharpness) {
  vec2 delta = point - light;
  return exp(-dot(delta, delta) * sharpness);
}

vec3 shadeLight(vec3 p, vec3 n, vec3 view, vec2 light, float strength, float bevel) {
  float broad = falloff(p.xz, light, 1.55) * strength;
  float core = falloff(p.xz, light, 5.8) * strength;
  vec3 direction = normalize(vec3(light.x - p.x, 0.24, light.y - p.z));
  vec3 halfway = normalize(direction + view);
  float specular = pow(max(dot(n, halfway), 0.0), 66.0);
  float rimFacing = abs(dot(n, vec3(direction.x, 0.0, direction.z)));
  float transmission = broad * (0.17 + max(0.0, n.y) * 0.18);
  float hotEdge = bevel * (0.15 + 0.85 * rimFacing) * pow(core, 1.55);
  float grazing = pow(1.0 - max(0.0, dot(n, view)), 3.0);
  return COBALT * (transmission + broad * bevel * (0.34 + grazing * 0.28))
       + ICE * (specular * core * 0.30 + hotEdge * 1.55);
}

vec3 renderTile(vec2 pixelCoord) {
  vec2 uv = pixelCoord / uSize;
  float aspect = uSize.x / uSize.y;
  vec2 point = (uv - 0.5) * vec2(aspect, 1.0);
  vec3 ray = rayFor(point);

  float drift = uTime * 0.56;
  vec2 left = lightAt(vec2(-aspect * 0.30 + sin(drift) * 0.16, -0.12 + cos(drift) * 0.10));
  vec2 middle = lightAt(vec2(aspect * 0.07 + sin(drift * 0.81 + 0.3) * 0.19, 0.18));
  vec2 right = lightAt(vec2(aspect * 0.36 + cos(drift * 0.57) * 0.14, -0.21 + sin(drift) * 0.07));
  vec2 cursor = lightAt((uPointer.xy - 0.5) * vec2(aspect, 1.0));

  vec3 floorPoint = CAMERA + ray * ((-0.027 - CAMERA.y) / ray.y);
  float floorGlow = falloff(floorPoint.xz, left, 2.5) + falloff(floorPoint.xz, middle, 2.5)
                  + falloff(floorPoint.xz, right, 2.5) + falloff(floorPoint.xz, cursor, 2.6) * uPointer.z;
  vec3 color = vec3(0.018, 0.021, 0.029) + COBALT * floorGlow * 0.18;
  float depth = trace(ray);
  if (depth > 0.0) {
    vec3 p = CAMERA + depth * ray;
    vec3 n = normalAt(p);
    vec3 local = tileLocal(p);
    float edge = max(abs(local.x), abs(local.z));
    float rounded = smoothstep(0.36, 0.445, edge);
    float side = 1.0 - max(n.y, 0.0);
    float sheen = pow(1.0 - max(dot(n, -ray), 0.0), 3.0) * 0.08;
    color = vec3(0.029, 0.044, 0.084) * (0.51 + 0.49 * max(n.y, 0.0))
          + COBALT * (rounded * 0.11 + sheen);
    color += shadeLight(p, n, -ray, left, 0.89, rounded) * (1.0 - side * 0.21);
    color += shadeLight(p, n, -ray, middle, 1.03, rounded);
    color += shadeLight(p, n, -ray, right, 1.2, rounded);
    color += shadeLight(p, n, -ray, cursor, uPointer.z * 0.85, rounded);
    // Snell-law transmission: bend incoming rays through the glass into the illuminated substrate.
    vec3 bent = refract(ray,n,1.0/1.46);
    float travel = max(0.0, (p.y + 0.027) / max(0.14,-bent.y));
    vec3 through = p + bent * travel;
    vec2 cell = abs(fract(through.xz)-0.5);
    float seam = smoothstep(0.39,0.48,max(cell.x,cell.y));
    float lit = falloff(through.xz,left,2.1)*0.89 + falloff(through.xz,middle,2.1)*1.03 + falloff(through.xz,right,2.1)*1.2 + falloff(through.xz,cursor,2.1)*uPointer.z;
    float fresnel = 0.045 + 0.955 * pow(1.0-clamp(dot(n,-ray),0.0,1.0),5.0);
    vec3 transmission = (vec3(0.018,0.028,0.052)+COBALT*lit*0.42)*(1.0-seam*0.65);
    color = mix(color, transmission + color*0.48, (1.0-fresnel)*0.62);
    color += ICE * fresnel * rounded * (0.035+lit*0.18);
  }
  color += COBALT * pow(floorGlow, 2.2) * 0.063;
  vec2 frame = abs(uv - 0.5) * 2.0;
  float vignette = 1.0 - smoothstep(0.62, 1.39, length(frame * vec2(0.8, 0.77)));
  return mix(vec3(0.024, 0.03, 0.04), min(color, 1.0), vignette);
}
void main() {
  // Two rotated subpixel samples retain antialiasing at half the raymarch cost.
  vec2 p = gl_FragCoord.xy;
  vec3 c = renderTile(p+vec2(-0.25,-0.25)) + renderTile(p+vec2(0.25,0.25));
  pixel=vec4(c*0.5,1.0);
}`;

function createProgram(gl) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){console.warn('Creative glass shader:',gl.getShaderInfoLog(shader));gl.deleteShader(shader);gl.deleteProgram(program);return null;}
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
  gl.deleteProgram(program);
  return null;
}

function mountCreativeGlass(){
const stage = document.querySelector('.glass-stage');
const hero = stage?.closest('.hero');
const canvas = stage?.querySelector('canvas');
const gl = canvas?.getContext('webgl2', { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: true });
if (gl && hero) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = { x: 0, y: 0, target: 0, strength: 0 };
  let program, sizeUniform, pointerUniform, timeUniform;
  let frame = 0, time = 0, last = 0, visible = false;
  let firstFrameAt=null;
  const compact=matchMedia('(max-width: 700px), (pointer: coarse)');
  let budget=compact.matches?520000:1000000, slow=0, fast=0;

  function queue() {
    if (!(document.documentElement.classList.contains('performance-mode')||document.documentElement.classList.contains('page-morph-active')) && program && visible && !document.hidden && !frame) frame = requestAnimationFrame(draw);
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
    pointer.strength = pointer.target = 0;
  }

  function draw(now) {
    frame = 0;
    if ((document.documentElement.classList.contains('performance-mode')||document.documentElement.classList.contains('page-morph-active'))) return;
    const dt = last ? (now - last) / 1000 : 0;
    if (!motion.matches && dt > 0 && dt < 0.026) {
      queue();
      return;
    }
    // Adapt resolution only after sustained slow frames, never while changing page.
    if(last && !motion.matches){if(dt>.052){slow++;fast=0;}else if(dt<.035){fast++;slow=Math.max(0,slow-1);}else{slow=Math.max(0,slow-1);fast=0;}
      if(slow>=12){budget=Math.max(440000,Math.round(budget*.82));slow=0;}
      if(fast>=180){budget=Math.min(1200000,Math.round(budget*1.10));fast=0;}}
    last = now;
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    if (!width || !height) return;
    const dpr = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(Math.min(budget,compact.matches?650000:1200000) / (width * height)));
    const drawingWidth = Math.round(width * dpr);
    const drawingHeight = Math.round(height * dpr);
    if (canvas.width !== drawingWidth || canvas.height !== drawingHeight) {
      canvas.width = drawingWidth;
      canvas.height = drawingHeight;
    }

    if(firstFrameAt===null)firstFrameAt=now;
    if (!motion.matches && now-firstFrameAt>=900) {
      time += Math.min(dt, 0.05);
      pointer.strength += (pointer.target - pointer.strength) * Math.min(1, dt * 6);
    }
    gl.viewport(0, 0, drawingWidth, drawingHeight);
    gl.uniform2f(sizeUniform, drawingWidth, drawingHeight);
    gl.uniform3f(pointerUniform, pointer.x, pointer.y, motion.matches ? 0 : pointer.strength);
    gl.uniform1f(timeUniform, motion.matches ? 0 : time);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    stage.classList.add('is-rendered');
    if (!motion.matches) queue();
  }

  function prepare() {
    program = createProgram(gl);
    if (!program) return;
    gl.useProgram(program);
    sizeUniform = gl.getUniformLocation(program, 'uSize');
    pointerUniform = gl.getUniformLocation(program, 'uPointer');
    timeUniform = gl.getUniformLocation(program, 'uTime');
    queue();
  }

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) queue();
    else stop();
  }).observe(stage);
  new ResizeObserver(queue).observe(stage);
  document.addEventListener('visibilitychange', () => document.hidden ? stop() : queue());
  document.addEventListener('gustavo:performance', () => { stop(); queue(); });
  document.addEventListener('gustavo:morph', () => { stop(); queue(); });
  motion.addEventListener('change', () => { stop(); queue(); });
  hero.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || motion.matches) return;
    const box = stage.getBoundingClientRect();
    pointer.x = (event.clientX - box.left) / box.width;
    pointer.y = (box.bottom - event.clientY) / box.height;
    pointer.target = 1;
  }, { passive: true });
  hero.addEventListener('pointerleave', () => { pointer.target = 0; });
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    stop();
    program = null;
    stage.classList.remove('is-rendered');
  });
  canvas.addEventListener('webglcontextrestored', prepare);
  prepare();
}

}
if(window.GustavoMorph)window.GustavoMorph.whenIdle(mountCreativeGlass);else mountCreativeGlass();
