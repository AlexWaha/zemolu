// Builds the Chrome Web Store upload package: node scripts/zip.ts (run via npm run zip, which builds first).
// Zips the contents of dist/ into release/zemolu-<version>.zip with manifest.json at the root and without "key"
// (the store rejects it). dist/ and public/manifest.json are left untouched, so the unpacked build keeps its ID.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, deflateRawSync } from 'node:zlib';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = join(root, 'dist');

let manifest: { version?: string; key?: string };
try {
  manifest = JSON.parse(readFileSync(join(dist, 'manifest.json'), 'utf8'));
} catch (e) {
  throw new Error('cannot read dist/manifest.json, run the build first (npm run zip does it)', { cause: e });
}
if (!manifest.version) throw new Error('dist/manifest.json has no version');
delete manifest.key;

const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));

const names = walk(dist).map((f) => relative(dist, f).split(sep).join('/'));
names.sort((a, b) => (a === 'manifest.json' ? -1 : b === 'manifest.json' ? 1 : a < b ? -1 : a > b ? 1 : 0));

const now = new Date();
const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();

const parts: Buffer[] = [];
const central: Buffer[] = [];
let offset = 0;

for (const name of names) {
  const data = name === 'manifest.json' ? Buffer.from(JSON.stringify(manifest, null, 2) + '\n') : readFileSync(join(dist, name));
  const packed = deflateRawSync(data, { level: 9 });
  const nameBuf = Buffer.from(name, 'utf8');
  const crc = crc32(data);

  // "version needed" through "extra length": the same 26 bytes in the local header and the central entry
  const shared = Buffer.alloc(26);
  shared.writeUInt16LE(20, 0); // version needed
  shared.writeUInt16LE(0x0800, 2); // flags: UTF-8 names
  shared.writeUInt16LE(8, 4); // method: deflate
  shared.writeUInt16LE(dosTime, 6);
  shared.writeUInt16LE(dosDate, 8);
  shared.writeUInt32LE(crc, 10);
  shared.writeUInt32LE(packed.length, 14);
  shared.writeUInt32LE(data.length, 18);
  shared.writeUInt16LE(nameBuf.length, 22);
  shared.writeUInt16LE(0, 24); // extra length

  const local = Buffer.concat([Buffer.from('PK\x03\x04', 'latin1'), shared, nameBuf, packed]);

  const head = Buffer.alloc(46);
  head.write('PK\x01\x02', 0, 'latin1');
  head.writeUInt16LE(20, 4); // version made by
  shared.copy(head, 6, 0, 26); // up to and including extra length; comment/disk/attrs stay 0
  head.writeUInt32LE(offset, 42);

  parts.push(local);
  central.push(head, nameBuf);
  offset += local.length;
}

const cd = Buffer.concat(central);
const end = Buffer.alloc(22);
end.write('PK\x05\x06', 0, 'latin1');
end.writeUInt16LE(names.length, 8);
end.writeUInt16LE(names.length, 10);
end.writeUInt32LE(cd.length, 12);
end.writeUInt32LE(offset, 16);

const out = join(root, 'release', `zemolu-${manifest.version}.zip`);
mkdirSync(join(root, 'release'), { recursive: true });
const zip = Buffer.concat([...parts, cd, end]);
writeFileSync(out, zip);
console.log(`${out}  ${(zip.length / 1024).toFixed(1)} KB (${names.length} files)`);
