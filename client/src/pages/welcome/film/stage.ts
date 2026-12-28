import { openOnCard } from '../../../utils/graphicsCard.ts';
import { whenIdle } from '../../../utils/whenIdle.ts';
import { FRAGMENT, VERTEX } from './shader.ts';

export type Hour = 'night' | 'dawn' | 'noon' | 'dusk';
type Picture = Hour | 'map';
type Pair = [number, number];

// Everything one frame depends on. timeline.ts works it out, this file only draws it.
export interface Look {
  from: Hour; // two pictures of the valley, and how far the second one has come through
  to: Hour;
  mix: number;
  fog: number;
  zoom: number;
  shift: Pair; // where the pointer pulls the picture
  time: number; // moves the water, the mist and the lights of the tunnel
  coin: Pair; // the middle of the coin
  coinFar: number; // how far the eye is from it: below 0 it has gone through the hole
  coinShown: number;
  open: number; // how far the four L stand apart
  turn: number;
  tilt: number;
  sweep: number; // where the light that glides over the glass is
  halo: Pair; // gold, jade
  tunnel: number;
  white: number;
}

const NUMBERS: Record<string, keyof Look> = {
  uT: 'time', uMix: 'mix', uFog: 'fog', uZoom: 'zoom', uCz: 'coinFar', uOpen: 'open', uRy: 'turn', uRx: 'tilt', uShow: 'coinShown',
  uTun: 'tunnel', uWhite: 'white', uSweep: 'sweep',
};
const PAIRS: Record<string, keyof Look> = { uPar: 'shift', uC: 'coin', uHalo: 'halo' };
const SAMPLERS = ['uA', 'uB', 'uMap', 'uWipe'];

function compile(gl: WebGL2RenderingContext) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, 'a');
  gl.linkProgram(program);
  return program;
}

// Compiling can take a second on a slow graphics chip. With this extension the browser does it next to the page and says when it
// is ready; asking for the result before that would hold the page back.
async function finished(gl: WebGL2RenderingContext, program: WebGLProgram) {
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  while (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR) && !gl.isContextLost()) {
    await new Promise((resolve) => setTimeout(resolve, 30));
  }
  return Boolean(gl.getProgramParameter(program, gl.LINK_STATUS));
}

const idle = () => new Promise<void>((resolve) => void whenIdle(resolve));

// The picture is taken apart next to the page, not on it: a large one takes longer than a frame. Upside down, as WebGL wants it.
async function pictureFrom(url: string) {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`No picture at ${url}`);
  return createImageBitmap(await answer.blob(), { imageOrientation: 'flipY' });
}

function texture(gl: WebGL2RenderingContext, source: TexImageSource | null) {
  const made = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, made);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  if (source) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([5, 12, 18]));
  return made;
}

// What the pointer has wiped off the mist, on a canvas so small that its enlarged edges are soft
function makeWipe() {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 108;
  const context = canvas.getContext('2d')!;
  context.fillRect(0, 0, 192, 108);
  let changed = false;

  return {
    canvas,
    takeChange: () => {
      const was = changed;
      changed = false;
      return was;
    },
    // x, y: from 0 to 1, from the top left
    at(x: number, y: number) {
      const [left, top, radius] = [x * 192, y * 108, 21];
      const light = context.createRadialGradient(left, top, 0, left, top, radius);
      light.addColorStop(0, 'white');
      light.addColorStop(1, 'transparent');
      context.fillStyle = light;
      context.globalAlpha = 0.42;
      context.fillRect(0, 0, 192, 108);
      context.globalAlpha = 1;
      changed = true;
    },
  };
}

// The canvas behind the whole page. null when this device cannot draw it: the page then stays with its pictures.
export async function openStage(canvas: HTMLCanvasElement) {
  const gl = openOnCard(canvas, 'webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const program = compile(gl);
  if (!(await finished(gl, program))) return null;

  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  // One triangle that covers the whole canvas
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);

  const names = [...Object.keys(NUMBERS), ...Object.keys(PAIRS), 'uRes', 'uImg', ...SAMPLERS];
  const places = Object.fromEntries(names.map((name) => [name, gl.getUniformLocation(program, name)]));
  const wipe = makeWipe();
  const blank = texture(gl, null);
  const wiped = texture(gl, wipe.canvas);
  const pictures = new Map<Picture, WebGLTexture>();
  let pictureSize: Pair = [16, 9];
  SAMPLERS.forEach((name, unit) => gl.uniform1i(places[name]!, unit));

  function show(unit: number, picture?: WebGLTexture) {
    gl!.activeTexture(gl!.TEXTURE0 + unit);
    gl!.bindTexture(gl!.TEXTURE_2D, picture ?? blank);
  }

  return {
    wipe: wipe.at,
    has: (name: Picture) => pictures.has(name),
    // Takes the place of an earlier picture of that name: the upright ones come when a phone is turned
    async load(name: Picture, url: string) {
      const image = await pictureFrom(url);
      // Handing it to the graphics card holds the page back for a moment, so that waits for a quiet one
      await idle();
      const old = pictures.get(name);
      gl.activeTexture(gl.TEXTURE0);
      pictures.set(name, texture(gl, image));
      if (old) gl.deleteTexture(old);
      if (name !== 'map') pictureSize = [image.width, image.height];
      image.close();
    },
    size(width: number, height: number) {
      if (canvas.width === width && canvas.height === height) return;
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    },
    draw(look: Look) {
      [pictures.get(look.from), pictures.get(look.to), pictures.get('map'), wiped].forEach((picture, unit) => show(unit, picture));
      // The wiped mist is the last one, so it is the one that is still chosen
      if (wipe.takeChange()) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, wipe.canvas);
      gl.uniform2f(places.uRes!, canvas.width, canvas.height);
      gl.uniform2f(places.uImg!, ...pictureSize);
      for (const [name, key] of Object.entries(PAIRS)) gl.uniform2f(places[name]!, ...(look[key] as Pair));
      for (const [name, key] of Object.entries(NUMBERS)) gl.uniform1f(places[name]!, look[key] as number);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    close() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}

export type Stage = NonNullable<Awaited<ReturnType<typeof openStage>>>;
