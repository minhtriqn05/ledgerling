// The ready-made avatars a user can pick; only the id is stored. scenes: a landscape of the savings goals, objects: a glass thing,
// drawings: an SVG drawn for the app, letters: the first letter of the name on one of eight colors.
// The client keeps the same groups in client/src/utils/avatarCatalog.ts; a test checks that both stay the same.
export const AVATAR_GROUPS = {
  scenes: ["beach", "bay", "blossom", "tea", "snow", "lavender", "city", "autumn", "aurora", "pines", "balloons", "terraces", "hillside", "farmhouse"],
  objects: [
    "coin", "piggy", "wallet", "compass", "shield", "bell", "rings", "tiles", "coffee", "plane", "sprout", "star", "motorbike", "car", "bike", "gamepad-2",
    "music", "clapperboard", "book-open", "graduation-cap", "dumbbell", "paw-print", "luggage", "house", "coins", "apple", "pizza", "utensils", "beer",
    "train-front", "sofa", "zap",
  ],
  drawings: [
    "cat", "dog", "fox", "bear", "panda", "tiger", "rabbit", "penguin", "dino", "alien", "astronaut", "robot", "rocket", "ghost", "gamepad", "boba", "milk",
    "onigiri", "pancake", "donut", "cupcake", "avocado", "strawberry", "mushroom", "cactus", "flower", "tree", "cloud", "rainbow", "sun", "moon", "blob",
  ],
  letters: ["letter-1", "letter-2", "letter-3", "letter-4", "letter-5", "letter-6", "letter-7", "letter-8"],
} as const;

export const PRESET_AVATAR_IDS = Object.values(AVATAR_GROUPS).flat();
export type PresetAvatarId = (typeof PRESET_AVATAR_IDS)[number];

// A new account gets one of the ready-made avatars at random
export const randomPresetAvatar = () =>
  ({ type: "preset", value: PRESET_AVATAR_IDS[Math.floor(Math.random() * PRESET_AVATAR_IDS.length)]! }) as const;

// An uploaded photo is a data URL. The app shrinks it to a 256x256 WebP of about 100 kB before sending it; the server
// accepts a little more than that and looks at what the file really is.
const MAX_BYTES = 120 * 1024;
// The JSON body of PATCH /users/me/avatar: the base64 text of MAX_BYTES is a third bigger, plus the JSON around it
export const AVATAR_BODY_LIMIT = "200kb";

// What a photo must start with, whatever its data URL says: the first bytes of a real WebP, PNG or JPEG file
const startsWith = (bytes: Buffer, start: number[], at = 0) => bytes.length > at + start.length && start.every((byte, i) => bytes[at + i] === byte);
const letters = (text: string) => [...text].map((letter) => letter.charCodeAt(0));
const SIGNATURES: Record<string, (bytes: Buffer) => boolean> = {
  png: (bytes) => startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  jpeg: (bytes) => startsWith(bytes, [0xff, 0xd8, 0xff]),
  webp: (bytes) => startsWith(bytes, letters("RIFF")) && startsWith(bytes, letters("WEBP"), 8),
};
const DATA_URL = /^data:image\/(webp|png|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/;

export function checkPhoto(dataUrl: string): "fine" | "not a photo" | "too big" {
  const [, kind = "", base64 = ""] = DATA_URL.exec(dataUrl) ?? [];
  const bytes = Buffer.from(base64, "base64");
  if (bytes.length > MAX_BYTES) return "too big";
  return SIGNATURES[kind]?.(bytes) ? "fine" : "not a photo";
}
