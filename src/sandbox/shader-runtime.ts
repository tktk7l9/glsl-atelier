// The impure WebGL shader runtime. Two roles:
//  - createShaderPreview: a live, animated preview on the visible canvas.
//  - createShaderGrader: a persistent offscreen context that compiles + renders
//    the learner's fragment shader at a FIXED size & time and reads back a
//    deterministic pixel grid → ShaderSnapshot (consumed by the pure validators).
// Compiling/rendering a GLSL shader executes no arbitrary JS, so this safely
// runs on the main page under the strict CSP (no eval needed).

import type { ShaderSnapshot } from "../engine/validate/snapshot.js";
import { toGridSamples } from "./sample-grid.js";

const VERT = "attribute vec2 a_pos;\nvoid main() { gl_Position = vec4(a_pos, 0.0, 1.0); }";
// One big triangle that covers the whole clip space.
const TRI = new Float32Array([-1, -1, 3, -1, -1, 3]);

interface Compiled {
  program: WebGLProgram | null;
  log: string;
}

function makeProgram(gl: WebGLRenderingContext, fragSrc: string): Compiled {
  const vs = gl.createShader(gl.VERTEX_SHADER);
  const fs = gl.createShader(gl.FRAGMENT_SHADER);
  if (!vs || !fs) return { program: null, log: "シェーダーを作成できません" };
  gl.shaderSource(vs, VERT);
  gl.compileShader(vs);
  gl.shaderSource(fs, fragSrc);
  gl.compileShader(fs);
  if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(fs) ?? "コンパイルエラー";
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return { program: null, log };
  }
  const program = gl.createProgram();
  if (!program) return { program: null, log: "プログラムを作成できません" };
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program) ?? "リンクエラー";
    gl.deleteProgram(program);
    return { program: null, log };
  }
  return { program, log: "" };
}

/** WebGL 1 offers the screen-space derivatives (dFdx, dFdy, fwidth) only as
 *  an extension. A shader can turn them on with `#extension
 *  GL_OES_standard_derivatives : enable` only after the context has enabled
 *  the extension; until then the directive is ignored and fwidth is unknown. */
function enableDerivatives(gl: WebGLRenderingContext | null): void {
  gl?.getExtension("OES_standard_derivatives");
}

/** Everything a context needs before its first shader, also after it was lost and
 *  restored: the extension and the triangle's buffer. */
function prepare(gl: WebGLRenderingContext | null): WebGLBuffer | null {
  enableDerivatives(gl);
  const buffer = gl?.createBuffer() ?? null;
  if (gl && buffer) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, TRI, gl.STATIC_DRAW);
  }
  return buffer;
}

function bindTriangle(gl: WebGLRenderingContext, program: WebGLProgram, buffer: WebGLBuffer): void {
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  const loc = gl.getAttribLocation(program, "a_pos");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
}

function setUniforms(
  gl: WebGLRenderingContext,
  program: WebGLProgram,
  w: number,
  h: number,
  time: number,
  mouse: readonly [number, number],
): void {
  const res = gl.getUniformLocation(program, "u_resolution");
  if (res) gl.uniform2f(res, w, h);
  const t = gl.getUniformLocation(program, "u_time");
  if (t) gl.uniform1f(t, time);
  const m = gl.getUniformLocation(program, "u_mouse");
  if (m) gl.uniform2f(m, mouse[0], mouse[1]);
}

export interface ShaderGrader {
  grade(source: string, time?: number): ShaderSnapshot;
  dispose(): void;
}

export function createShaderGrader(size = 128, grid = 24): ShaderGrader {
  function createTarget() {
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const gl = canvas.getContext("webgl", { preserveDrawingBuffer: true, antialias: false });
    return { gl, buffer: prepare(gl) };
  }
  let target = createTarget();

  function grade(source: string, time = 1.0): ShaderSnapshot {
    // The browser took the GPU away (a phone back from another app). A lost context
    // fails every compile, so correct answers would be marked wrong: start a new one.
    if (target.gl?.isContextLost()) target = createTarget();
    const { gl, buffer } = target;
    const base = { kind: "shader" as const, resolution: { w: size, h: size }, time, source };
    if (!gl || !buffer) {
      return { ...base, compiled: false, log: "WebGL を初期化できません", samples: [] };
    }
    const { program, log } = makeProgram(gl, source);
    if (!program) return { ...base, compiled: false, log, samples: [] };
    gl.viewport(0, 0, size, size);
    gl.useProgram(program);
    bindTriangle(gl, program, buffer);
    setUniforms(gl, program, size, size, time, [size / 2, size / 2]);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const pixels = new Uint8Array(size * size * 4);
    gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    gl.deleteProgram(program);
    return { ...base, compiled: true, log: "", samples: toGridSamples(pixels, size, size, grid) };
  }

  return {
    grade,
    dispose() {
      const ext = target.gl?.getExtension("WEBGL_lose_context");
      ext?.loseContext();
    },
  };
}

export interface ShaderPreview {
  /** Recompile the user shader; returns the error log ("" on success). */
  setSource(source: string): string;
  /** Fit the drawing buffer to the canvas's box, redrawing if that changed it. */
  resize(): void;
  dispose(): void;
}

export function createShaderPreview(
  canvas: HTMLCanvasElement,
  reducedMotion: boolean,
): ShaderPreview {
  const gl = canvas.getContext("webgl", { antialias: true });
  let buffer = prepare(gl);
  let program: WebGLProgram | null = null;
  /** The shader on screen, kept to rebuild it after the context was lost. */
  let shown: string | null = null;
  let raf = 0;
  /** Not on screen: a Three.js lesson or the catalogue is open. */
  let hidden = false;
  const listeners = new AbortController();
  const { signal } = listeners;
  const start = performance.now();
  const mouse: [number, number] = [0, 0];

  function dpr(): number {
    return Math.min(window.devicePixelRatio || 1, 2);
  }

  /** Match the drawing buffer to the canvas's CSS box. True when it changed,
   *  which also cleared it. */
  function fit(): boolean {
    const w = Math.max(1, Math.floor(canvas.clientWidth * dpr()));
    const h = Math.max(1, Math.floor(canvas.clientHeight * dpr()));
    if (canvas.width === w && canvas.height === h) return false;
    canvas.width = w;
    canvas.height = h;
    return true;
  }

  function draw(): void {
    if (!gl || !buffer || !program) return;
    const time = reducedMotion ? 1.0 : (performance.now() - start) / 1000;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(program);
    bindTriangle(gl, program, buffer);
    setUniforms(gl, program, canvas.width, canvas.height, time, mouse);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function frame(): void {
    if (!gl || !buffer || !program || hidden) return;
    fit();
    draw();
    if (!reducedMotion) raf = requestAnimationFrame(frame);
  }

  /** A resize clears the canvas, and with reduced motion there is no
   *  animation loop to paint it again, so redraw right away. */
  function resize(): void {
    if (fit()) draw();
  }

  /** Stop the animation while the canvas is not shown, and take it up again after. */
  function onBoxChange(): void {
    const wasHidden = hidden;
    hidden = canvas.clientWidth === 0 || canvas.clientHeight === 0;
    if (hidden) cancelAnimationFrame(raf);
    else if (wasHidden) frame();
    else resize();
  }

  canvas.addEventListener(
    "pointermove",
    (e) => {
      const r = canvas.getBoundingClientRect();
      mouse[0] = ((e.clientX - r.left) / r.width) * canvas.width;
      mouse[1] = (1 - (e.clientY - r.top) / r.height) * canvas.height;
    },
    { signal },
  );

  // The browser may take the GPU away (a phone returning from another app). Without
  // preventDefault it never gives it back, and everything made on it is gone.
  canvas.addEventListener(
    "webglcontextlost",
    (e) => {
      e.preventDefault();
      cancelAnimationFrame(raf);
      program = null;
    },
    { signal },
  );
  canvas.addEventListener(
    "webglcontextrestored",
    () => {
      buffer = prepare(gl);
      if (shown !== null) setSource(shown);
    },
    { signal },
  );

  // The canvas's box changes with the window, a device rotation, the preview
  // switching between 1:1 and 16:9, or being shown again after a Three.js
  // lesson. A ResizeObserver sees all of these; the window event also catches
  // a changed devicePixelRatio (browser zoom) and stands in where there is no
  // ResizeObserver.
  const observer = typeof ResizeObserver === "function" ? new ResizeObserver(onBoxChange) : null;
  observer?.observe(canvas);
  window.addEventListener("resize", resize, { signal });

  function setSource(source: string): string {
    if (!gl || !buffer) return "WebGL を初期化できません";
    if (gl.isContextLost()) {
      shown = source; // drawn once the context is back
      return "";
    }
    const next = makeProgram(gl, source);
    if (!next.program) return next.log;
    shown = source;
    if (program) gl.deleteProgram(program);
    program = next.program;
    cancelAnimationFrame(raf);
    frame();
    return "";
  }

  return {
    setSource,
    resize,
    dispose() {
      cancelAnimationFrame(raf);
      observer?.disconnect();
      listeners.abort();
      if (gl && program) gl.deleteProgram(program);
    },
  };
}
