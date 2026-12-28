import { openOnCard } from '../../utils/graphicsCard.ts';
import { FRAGMENT, VERTEX } from './coinShader.ts';
import valley from './valley.webp?url&no-inline';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// The graphics card translates the program beside the page: it is only asked now and then whether it is done
async function translated(gl: WebGLRenderingContext, program: WebGLProgram) {
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  for (let i = 0; parallel && i < 120 && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR); i += 1) await wait(25);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('The coin could not be translated');
}

async function loadValley(gl: WebGLRenderingContext) {
  const picture = new Image();
  picture.src = valley;
  await picture.decode();
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, picture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
}

export interface CoinCanvas {
  canvas: HTMLCanvasElement;
  draw: (turned: number, tilted: number, fine: boolean) => void;
  // share: how much of the full sharpness, less on a slow device
  fit: (share: number) => void;
}

// A canvas that can draw the coin at any angle. It fails where there is no graphics card: the picture of the coin stays there then.
export async function openCoinCanvas(): Promise<CoinCanvas> {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const gl = openOnCard(canvas, 'webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
  if (!gl) throw new Error('No WebGL');

  const program = gl.createProgram();
  for (const [kind, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  await translated(gl, program);

  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, 'a');
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  const view = gl.getUniformLocation(program, 'view');
  await loadValley(gl);

  return {
    canvas,
    // One pass while it turns. Standing still it is four passes, each half a point aside, laid over each other: the edge of the
    // glass is smooth then.
    draw(turned, tilted, fine) {
      gl[fine ? 'enable' : 'disable'](gl.BLEND);
      for (let pass = 0; pass < (fine ? 4 : 1); pass += 1) {
        gl.blendColor(0, 0, 0, 1 / (pass + 1));
        gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA);
        gl.uniform4f(view, turned, tilted, 0.6 / 1.32 / canvas.width, fine ? pass : -1);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    },
    fit(share) {
      const wide = (canvas.clientWidth || 130) * Math.max(2, Math.min(3, window.devicePixelRatio));
      const points = Math.round(Math.min(760, wide) * share);
      if (canvas.width === points) return;
      canvas.width = points;
      canvas.height = points;
      gl.viewport(0, 0, points, points);
    },
  };
}
