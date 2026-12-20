import { cp, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const site = join(root, 'dist');
const adminSite = join(site, 'admin');
await mkdir(site, { recursive: true });
await mkdir(adminSite, { recursive: true });

for (const filename of ['index.html', 'app.js', 'native.js', 'home.js', 'install.js', 'entregar.html', 'entregar.js', 'produtos.html', 'produtos.js', 'styles.css', 'manifest.webmanifest', 'sw.js', 'logo.svg', 'logo-icon.svg', 'logo.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png']) {
  await cp(join(root, 'mobile', filename), join(site, filename), { force: true });
}
for (const filename of ['index.html', 'admin.js']) {
  await cp(join(root, 'admin', filename), join(adminSite, filename), { force: true });
}
console.log('VENDE preparado para publicar em dist/.');
