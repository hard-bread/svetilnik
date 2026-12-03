import { mkdir, readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const assets = [
  ['index.html', 'text/html; charset=utf-8'],
  ['styles.css', 'text/css; charset=utf-8'],
  ...['data', 'sverdlovsk-catalog', 'pasler-data', 'pasler-archive', 'research', 'insights', 'xlsx', 'workflows', 'research-chat', 'app'].map(name => [name + '.js', 'text/javascript; charset=utf-8']),
  ['torch.png', 'image/png'],
];
const content = await Promise.all(assets.map(async ([name, type]) => {
  const bytes = await readFile(new URL('dist/' + name, root));
  return ['/' + name, [type, bytes.toString(type.startsWith('image/') ? 'base64' : 'utf8')]];
}));
const modules = await Promise.all(['data', 'pasler-data', 'research', 'workflows'].map(name => readFile(new URL('dist/' + name + '.js', root), 'utf8')));
const worker = await readFile(new URL('worker/index.js', root), 'utf8');
await mkdir(new URL('dist/server/', root), { recursive: true });
await writeFile(new URL('dist/server/index.js', root), 'const siteAssets = new Map(' + JSON.stringify(content) + ');\n' + modules.join('\n') + '\n' + worker);
