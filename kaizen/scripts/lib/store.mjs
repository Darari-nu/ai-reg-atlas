import fs from 'node:fs';
import path from 'node:path';

export const load = (root, name, fallback) => {
  const f = path.join(root, 'data', name);
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : fallback;
};
export const save = (root, name, data) => {
  const f = path.join(root, 'data', name);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, `${JSON.stringify(data, null, 1)}\n`);
};
