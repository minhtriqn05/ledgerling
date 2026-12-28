import { cssVar } from '../../utils/cssVar.ts';

const WIDTH = 1080;
const HEIGHT = 720;
const MIDDLE = WIDTH / 2;

interface Words {
  title: string;
  code: string;
  email: string;
  note: string;
}

// The code as a picture for the photos of a phone, with the name of the app and the account it belongs to: found again in a year,
// it still says what it is for.
export async function recoveryPicture({ title, code, email, note }: Words) {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext('2d')!;
  const font = getComputedStyle(document.body).fontFamily;
  await document.fonts.load(`700 64px ${font}`, code);

  const write = (text: string, y: number, size: number, color: string, weight = 600) => {
    context.font = `${weight} ${size}px ${font}`;
    context.fillStyle = cssVar(color);
    context.fillText(text, MIDDLE, y, WIDTH - 120);
  };
  context.textAlign = 'center';
  context.fillStyle = cssVar('--color-surface');
  context.fillRect(0, 0, WIDTH, HEIGHT);
  context.fillStyle = cssVar('--color-surface-muted');
  context.beginPath();
  context.roundRect(60, 270, WIDTH - 120, 190, 48);
  context.fill();

  write('Ledgerling', 120, 44, '--color-primary-text', 700);
  write(title, 205, 52, '--color-text');
  write(code, 388, 74, '--color-text', 700);
  write(email, 555, 40, '--color-text');
  write(note, 620, 34, '--color-text-secondary', 500);
  return new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No picture'))), 'image/png'));
}
