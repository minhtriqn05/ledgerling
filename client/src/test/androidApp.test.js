import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import vercel from '../../vercel.json';

const LINKS = '.well-known/assetlinks.json';

// The Android app shows the site without an address bar because the site says here that the app belongs to it: by its name and the
// fingerprint of the key that signs it. With another fingerprint every installed app gets the address bar back, so a change has to
// be meant.
describe('the link to the Android app', () => {
  it('names the app and the key that signs it', () => {
    const links = JSON.parse(readFileSync(`public/${LINKS}`, 'utf8'));
    expect(links).toEqual([
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: 'io.github.minhtriqn05.ledgerling',
          sha256_cert_fingerprints: ['56:BD:82:CD:16:86:8B:A3:91:BC:23:5C:4E:AF:60:5F:71:53:A0:FE:68:5A:B9:E0:C0:EE:F9:EF:8C:3A:4C:9B'],
        },
      },
    ]);
  });

  it('is not sent to another place: Vercel looks for a file before it reads "rewrites", but "redirects" come first', () => {
    expect(vercel.redirects).toBeUndefined();
  });
});
