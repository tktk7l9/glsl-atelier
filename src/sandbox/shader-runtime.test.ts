// @vitest-environment jsdom
//
// The live shader preview after a resize. jsdom has no WebGL, so the canvas
// gets a stand-in context that accepts every call and counts the draws; the
// canvas's CSS box is set by hand. Resizing a canvas clears it, and with
// reduced motion there is no animation loop to paint it again, so the preview
// must redraw on its own.

import { afterEach, describe, expect, it, vi } from "vitest";
import { createShaderGrader, createShaderPreview, type ShaderPreview } from "./shader-runtime.js";

const SHADER = "void main() { gl_FragColor = vec4(1.0); }";

/** A WebGL context that succeeds at everything; constants are numbers. */
function fakeGl(state = { lost: false }): { gl: WebGLRenderingContext; draws: () => number; extensions: string[] } {
  let draws = 0;
  const extensions: string[] = [];
  const gl = new Proxy({} as Record<string, unknown>, {
    get(_target, prop) {
      if (typeof prop !== "string") return undefined;
      if (/^[A-Z_0-9]+$/.test(prop)) return 1;
      return (...args: unknown[]) => {
        if (prop === "isContextLost") return state.lost;
        if (prop === "drawArrays") draws++;
        if (prop === "getExtension") {
          extensions.push(String(args[0]));
          return null;
        }
        if (prop === "getShaderParameter" || prop === "getProgramParameter") return true;
        if (prop.startsWith("create") || prop === "getUniformLocation") return {};
        return 0;
      };
    },
  });
  return { gl: gl as unknown as WebGLRenderingContext, draws: () => draws, extensions };
}

const previews: ShaderPreview[] = [];

function setup(width: number, height: number, reducedMotion = true) {
  const canvas = document.createElement("canvas");
  const context = { lost: false };
  const { gl, draws, extensions } = fakeGl(context);
  canvas.getContext = (() => gl) as unknown as HTMLCanvasElement["getContext"];
  const box = { width, height };
  Object.defineProperty(canvas, "clientWidth", { get: () => box.width });
  Object.defineProperty(canvas, "clientHeight", { get: () => box.height });
  const preview = createShaderPreview(canvas, reducedMotion);
  previews.push(preview);
  return { canvas, box, context, draws, extensions, preview };
}

afterEach(() => {
  previews.splice(0).forEach((p) => p.dispose());
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("screen-space derivatives (fwidth)", () => {
  it("the preview enables OES_standard_derivatives so `#extension` shaders compile", () => {
    const { extensions } = setup(300, 300);
    expect(extensions).toContain("OES_standard_derivatives");
  });

  it("the grader enables it on its own offscreen context too", () => {
    const { gl, extensions } = fakeGl();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(gl as unknown as RenderingContext);
    createShaderGrader().dispose();
    expect(extensions).toContain("OES_standard_derivatives");
  });

  it("still grades (as not compiled) where WebGL is missing", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    const snap = createShaderGrader().grade(SHADER);
    expect(snap.compiled).toBe(false);
  });
});

describe("createShaderPreview: resizing", () => {
  it("redraws at once when the window resize changes the canvas size", () => {
    const { canvas, box, draws, preview } = setup(300, 300);
    expect(preview.setSource(SHADER)).toBe("");
    expect(draws()).toBe(1);
    expect([canvas.width, canvas.height]).toEqual([300, 300]);

    // A rotated phone: the preview turns 16:9.
    box.width = 400;
    box.height = 225;
    window.dispatchEvent(new Event("resize"));
    expect([canvas.width, canvas.height]).toEqual([400, 225]);
    expect(draws()).toBe(2);
  });

  it("leaves a canvas that already fits alone (setting its size would clear it)", () => {
    const { canvas, draws, preview } = setup(300, 300);
    preview.setSource(SHADER);
    const before = canvas.width;
    preview.resize();
    window.dispatchEvent(new Event("resize"));
    expect(canvas.width).toBe(before);
    expect(draws()).toBe(1);
  });

  it("only fits the canvas while no shader has compiled", () => {
    const { canvas, box, draws, preview } = setup(300, 300);
    box.width = 200;
    preview.resize();
    expect(canvas.width).toBe(200);
    expect(draws()).toBe(0);
  });

  it("follows the canvas box with a ResizeObserver (layout changes, being shown again)", () => {
    const observed: Array<{ target: Element; callback: () => void; connected: boolean }> = [];
    vi.stubGlobal(
      "ResizeObserver",
      class {
        private readonly entry: { target: Element; callback: () => void; connected: boolean };
        constructor(callback: () => void) {
          this.entry = { target: document.body, callback, connected: true };
          observed.push(this.entry);
        }
        observe(target: Element) {
          this.entry.target = target;
        }
        disconnect() {
          this.entry.connected = false;
        }
      },
    );
    const { canvas, box, draws, preview } = setup(300, 300);
    expect(observed.map((o) => o.target)).toEqual([canvas]);
    preview.setSource(SHADER);

    // The preview is shown again after a Three.js lesson hid it (nothing is drawn meanwhile).
    box.width = 0;
    box.height = 0;
    observed[0].callback();
    expect(draws()).toBe(1);
    box.width = 320;
    box.height = 180;
    observed[0].callback();
    expect([canvas.width, canvas.height]).toEqual([320, 180]);
    expect(draws()).toBe(2);

    // A plain size change redraws too.
    box.width = 400;
    observed[0].callback();
    expect(draws()).toBe(3);

    preview.dispose();
    expect(observed[0].connected).toBe(false);
  });

  it("stops the animation while the canvas is hidden", async () => {
    let boxChanged = (): void => undefined;
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback: () => void) {
          boxChanged = callback;
        }
        observe(): void {}
        disconnect(): void {}
      },
    );
    const frames = async (): Promise<void> => {
      for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(r));
    };
    const { box, draws, preview } = setup(300, 300, false);
    preview.setSource(SHADER);
    await frames();
    const playing = draws();
    expect(playing).toBeGreaterThan(1);

    box.width = 0;
    boxChanged();
    await frames();
    expect(draws()).toBe(playing);
    preview.setSource(SHADER); // compiled while hidden, drawn once shown
    expect(draws()).toBe(playing);

    box.width = 300;
    boxChanged();
    await frames();
    expect(draws()).toBeGreaterThan(playing);
  });

  it("stops listening once disposed", () => {
    const { box, draws, preview } = setup(300, 300);
    preview.setSource(SHADER);
    preview.dispose();
    box.width = 500;
    window.dispatchEvent(new Event("resize"));
    expect(draws()).toBe(1);
  });
});

describe("a WebGL context the browser took away", () => {
  it("the preview comes back with the shader typed last, without reporting an error meanwhile", () => {
    const { canvas, context, draws, extensions, preview } = setup(300, 300);
    preview.setSource(SHADER);
    expect(draws()).toBe(1);

    context.lost = true;
    const lost = new Event("webglcontextlost", { cancelable: true });
    canvas.dispatchEvent(lost);
    // Without preventDefault the browser never restores the context.
    expect(lost.defaultPrevented).toBe(true);
    expect(preview.setSource(`${SHADER} // edited`)).toBe("");
    expect(draws()).toBe(1);

    context.lost = false;
    extensions.length = 0;
    canvas.dispatchEvent(new Event("webglcontextrestored"));
    expect(extensions).toEqual(["OES_standard_derivatives"]);
    expect(draws()).toBe(2);
  });

  it("has nothing to draw when no shader was shown before", () => {
    const { canvas, draws } = setup(300, 300);
    canvas.dispatchEvent(new Event("webglcontextrestored"));
    expect(draws()).toBe(0);
  });

  it("the grader starts a new context instead of failing every answer", () => {
    const first = { lost: false };
    const spy = vi
      .spyOn(HTMLCanvasElement.prototype, "getContext")
      .mockReturnValueOnce(fakeGl(first).gl as unknown as RenderingContext)
      .mockReturnValue(fakeGl().gl as unknown as RenderingContext);
    const grader = createShaderGrader();
    expect(grader.grade(SHADER).compiled).toBe(true);
    expect(spy).toHaveBeenCalledTimes(1);
    first.lost = true;
    expect(grader.grade(SHADER).compiled).toBe(true);
    expect(spy).toHaveBeenCalledTimes(2);
    grader.dispose();
  });
});
