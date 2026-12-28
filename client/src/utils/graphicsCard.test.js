import { describe, expect, it, vi } from 'vitest';
import { openOnCard } from './graphicsCard.ts';

const canvasDrawnBy = (renderer) => {
  const loseContext = vi.fn();
  const gl = {
    getExtension: (name) => (name === 'WEBGL_lose_context' ? { loseContext } : { UNMASKED_RENDERER_WEBGL: 1 }),
    getParameter: () => renderer,
  };
  return { canvas: { getContext: () => gl }, gl, loseContext };
};

describe('openOnCard', () => {
  it('gives what a graphics card draws on', () => {
    const { canvas, gl, loseContext } = canvasDrawnBy('ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11)');
    expect(openOnCard(canvas, 'webgl2', {})).toBe(gl);
    expect(loseContext).not.toHaveBeenCalled();
  });

  it.each(['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)', 'llvmpipe (LLVM 15.0.7, 256 bits)', 'Microsoft Basic Render Driver'])(
    'leaves the picture where the processor would have to draw: %s',
    (renderer) => {
      const { canvas, loseContext } = canvasDrawnBy(renderer);
      expect(openOnCard(canvas, 'webgl', {})).toBeNull();
      expect(loseContext).toHaveBeenCalled();
    }
  );

  it('says nothing about a browser without WebGL', () => {
    expect(openOnCard({ getContext: () => null }, 'webgl', {})).toBeNull();
  });
});
