// The pictures: how large, in which lights, and where the camera looks. It always stands on the same spot, so the lights
// of one view lie exactly on each other and the page can turn one hour into the next.

export const VIEWS = {
  wide: { width: 2560, height: 1440, angle: 47, tilt: -0.118, lights: ['night', 'dawn', 'noon', 'dusk'], hasMap: true },
  tall: { width: 1080, height: 1920, angle: 54, tilt: -0.12, lights: ['night', 'dawn', 'noon', 'dusk'], hasMap: true },
  // Looks up more than the others, or the high moon would be outside of the picture
  late: { width: 1080, height: 1240, angle: 60, tilt: 0.03, lights: ['late'], suffix: 'panel', hasMap: false },
};

// Even numbers, because the map has half the size of its picture
export function sizeOf(view, scale) {
  const even = (pixels) => Math.max(2, Math.round((pixels * scale) / 2) * 2);
  return { width: even(view.width), height: even(view.height) };
}
