import fs from 'node:fs';
import path from 'node:path';

const distHtmlPath = path.resolve('dist/index.html');
const gasOutPath = path.resolve('gas/Index.html');

if (!fs.existsSync(distHtmlPath)) {
  console.error('ERROR: dist/index.html not found. Run vite build first.');
  process.exit(1);
}

const html = fs.readFileSync(distHtmlPath, 'utf8');
fs.mkdirSync(path.dirname(gasOutPath), { recursive: true });
fs.writeFileSync(gasOutPath, html, 'utf8');

const kb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
console.log(`Packaged compiled React bundle into gas/Index.html (${kb} KB)`);
