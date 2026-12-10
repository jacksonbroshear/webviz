// A WebGL feedback loop, the technique behind the Geiss, MilkDrop and AVS plug-ins:
// every frame the previous picture is warped (zoomed, turned, rippled), faded, and new drawing is laid on top.

const VERTEX = `
attribute vec2 position;
varying vec2 uv;
void main() {
  uv = position * 0.5 + 0.5;
  gl_Position = vec4(position, 0.0, 1.0);
}`;

const WARP = `
precision highp float;
uniform sampler2D previous;
uniform sampler2D overlay;
uniform vec2 texel;
uniform float aspect;
uniform float zoom;
uniform float turn;
uniform float ripple;
uniform float time;
uniform float decay;
uniform float blur;
uniform float hue;
uniform float flash;
uniform vec2 drift;
varying vec2 uv;

vec3 rotateHue(vec3 c, float a) {
  const mat3 toYIQ = mat3(0.299, 0.596, 0.211, 0.587, -0.274, -0.523, 0.114, -0.322, 0.312);
  const mat3 toRGB = mat3(1.0, 1.0, 1.0, 0.956, -0.272, -1.106, 0.621, -0.647, 1.703);
  vec3 yiq = toYIQ * c;
  float s = sin(a), k = cos(a);
  yiq.yz = vec2(yiq.y * k - yiq.z * s, yiq.y * s + yiq.z * k);
  return toRGB * yiq;
}

void main() {
  vec2 p = uv - 0.5;
  p.x *= aspect;
  float r = length(p);
  p += ripple * vec2(sin(p.y * 9.0 + time * 1.3), cos(p.x * 9.0 + time * 1.1)) * (0.6 + r);
  p /= zoom;
  float s = sin(turn), c = cos(turn);
  p = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
  p.x /= aspect;
  vec2 q = p + 0.5 + drift;

  vec3 col = texture2D(previous, q).rgb;
  if (blur > 0.0) {
    vec3 around = texture2D(previous, q + vec2(texel.x, 0.0)).rgb + texture2D(previous, q - vec2(texel.x, 0.0)).rgb
                + texture2D(previous, q + vec2(0.0, texel.y)).rgb + texture2D(previous, q - vec2(0.0, texel.y)).rgb;
    col = mix(col, around * 0.25, blur);
  }
  if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) col = vec3(0.0);
  col = rotateHue(col, hue) * decay - 1.5 / 255.0;
  vec4 o = texture2D(overlay, uv);
  col = max(col, 0.0) + o.rgb + flash;
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

const SHOW = `
precision highp float;
uniform sampler2D image;
varying vec2 uv;
void main() {
  vec3 c = texture2D(image, uv).rgb;
  gl_FragColor = vec4(pow(c, vec3(0.92)), 1.0);
}`;

export class Feedback {
  constructor() {
    this.canvas = document.createElement('canvas');
    const gl = this.canvas.getContext('webgl', { alpha: false, antialias: false, preserveDrawingBuffer: true });
    if (!gl) throw new Error('WebGL is not available');
    this.gl = gl;
    this.warp = this.program(WARP);
    this.show = this.program(SHOW);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    this.overlayTexture = this.texture();
    this.targets = [];
    this.width = 0;
    this.height = 0;
    this.current = 0;
    /// The 2D canvas a mode draws its new material into each frame.
    this.overlay = document.createElement('canvas');
    this.overlayCtx = this.overlay.getContext('2d');
  }

  program(fragment) {
    const gl = this.gl;
    const compile = (type, source) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      return shader;
    };
    const program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragment));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    const uniforms = {};
    const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < count; i++) {
      const name = gl.getActiveUniform(program, i).name;
      uniforms[name] = gl.getUniformLocation(program, name);
    }
    return { program, uniforms, position: gl.getAttribLocation(program, 'position') };
  }

  texture() {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }

  /// Sizes the simulation. It runs below screen resolution: the soft look suits it and it keeps it fast.
  resize(cssWidth, cssHeight) {
    const scale = Math.min(1, 1100 / Math.max(cssWidth, cssHeight));
    const w = Math.max(64, Math.round(cssWidth * scale));
    const h = Math.max(64, Math.round(cssHeight * scale));
    if (w === this.width && h === this.height) return;
    const gl = this.gl;
    this.width = w;
    this.height = h;
    this.canvas.width = w;
    this.canvas.height = h;
    this.overlay.width = w;
    this.overlay.height = h;
    this.targets.forEach((t) => {
      gl.deleteTexture(t.texture);
      gl.deleteFramebuffer(t.framebuffer);
    });
    this.targets = [0, 1].map(() => {
      const texture = this.texture();
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      const framebuffer = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      return { texture, framebuffer };
    });
  }

  draw(shader) {
    const gl = this.gl;
    gl.useProgram(shader.program);
    gl.enableVertexAttribArray(shader.position);
    gl.vertexAttribPointer(shader.position, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /// Advances one frame: warp the last picture with `params`, add the overlay, and show the result.
  step(params, time) {
    const gl = this.gl;
    const from = this.targets[this.current];
    const to = this.targets[1 - this.current];

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.overlayTexture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.overlay);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);

    gl.bindFramebuffer(gl.FRAMEBUFFER, to.framebuffer);
    gl.viewport(0, 0, this.width, this.height);
    const u = this.warp.uniforms;
    gl.useProgram(this.warp.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, from.texture);
    gl.uniform1i(u.previous, 0);
    gl.uniform1i(u.overlay, 1);
    gl.uniform2f(u.texel, 1 / this.width, 1 / this.height);
    gl.uniform1f(u.aspect, this.width / this.height);
    gl.uniform1f(u.zoom, params.zoom ?? 1);
    gl.uniform1f(u.turn, params.turn ?? 0);
    gl.uniform1f(u.ripple, params.ripple ?? 0);
    gl.uniform1f(u.time, time);
    gl.uniform1f(u.decay, params.decay ?? 0.95);
    gl.uniform1f(u.blur, params.blur ?? 0);
    gl.uniform1f(u.hue, params.hue ?? 0);
    gl.uniform1f(u.flash, params.flash ?? 0);
    gl.uniform2f(u.drift, params.driftX ?? 0, params.driftY ?? 0);
    this.draw(this.warp);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.width, this.height);
    gl.useProgram(this.show.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, to.texture);
    gl.uniform1i(this.show.uniforms.image, 0);
    this.draw(this.show);
    this.current = 1 - this.current;

    this.overlayCtx.clearRect(0, 0, this.width, this.height);
  }
}
