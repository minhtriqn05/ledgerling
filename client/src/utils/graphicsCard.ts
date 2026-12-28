type Kinds = { webgl: WebGLRenderingContext; webgl2: WebGL2RenderingContext };

const PROCESSOR = /swiftshader|llvmpipe|softpipe|software|basic render/i;

// What draws for this page. Chrome has its own drawing program for a computer without a graphics card, and does not say so when it is
// asked with failIfMajorPerformanceCaveat.
function drawnByProcessor(gl: WebGLRenderingContext | WebGL2RenderingContext) {
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return PROCESSOR.test(String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)));
}

// A canvas a graphics card draws on. null without one: the processor would have to draw then, and the page would stand still for
// seconds. The still pictures stay there instead.
export function openOnCard<Kind extends keyof Kinds>(canvas: HTMLCanvasElement, kind: Kind, options: WebGLContextAttributes): Kinds[Kind] | null {
  const gl = canvas.getContext(kind, options) as Kinds[Kind] | null;
  if (!gl || !drawnByProcessor(gl)) return gl;
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return null;
}
