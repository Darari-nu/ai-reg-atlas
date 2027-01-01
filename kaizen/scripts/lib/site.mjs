// データ（事例・今週の話）とサイトの元（site/）を合わせて、公開する形を public/ に作る
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import yaml from 'js-yaml';
import { injectCases } from './rooms.mjs';
import { CaseSchema, EvidenceSchema } from './schema.mjs';
import { load } from './store.mjs';
import { validateWeeks } from './week.mjs';

export const conf = (root) => ({ ...JSON.parse(fs.readFileSync(path.join(root, 'config.json'), 'utf8')), ...yaml.load(fs.readFileSync(path.join(root, 'sources.yaml'), 'utf8')) });
export const cards = (root) => ['props', 'rules'].map((n) => JSON.parse(fs.readFileSync(path.join(root, `${n}.json`), 'utf8')));

export function validate(root) {
  const errors = [];
  const ng = conf(root).ng_words;
  const cases = load(root, 'cases.json', []);
  const each = (list, schema, label) => list.forEach((c, i) => {
    const r = schema.safeParse(c);
    if (!r.success) errors.push(`${label} ${i} ${c?.n ?? ''}：${r.error.issues.map((x) => `${x.path.join('.')} ${x.message}`).join('、')}`);
  });
  if (cases.length < 40) errors.push(`事例が減りすぎている：${cases.length}件`);
  each(cases, CaseSchema, '事例');
  each(load(root, 'evidence.json', []), EvidenceSchema, '裏づけ');
  for (const k of ['y', 'n']) {
    const all = cases.map((c) => c[k]);
    for (const v of new Set(all.filter((v, i) => all.indexOf(v) !== i))) errors.push(`${k} が重なっている：${v}`);
  }
  for (const c of cases) for (const w of ng) if (JSON.stringify(c).includes(w)) errors.push(`${c.n}：入れない言葉「${w}」`);
  errors.push(...validateWeeks(load(root, 'weeks.json', []), { ngWords: ng, hasImg: (f) => f && fs.existsSync(path.join(root, 'site', f)) }));
  return errors;
}

export function build(root) {
  const errors = validate(root);
  if (errors.length) throw new Error(`検査に落ちた：\n${errors.join('\n')}`);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kaizen-'));
  fs.cpSync(path.join(root, 'site'), tmp, { recursive: true });
  const rooms = path.join(tmp, 'build/rooms.js');
  fs.writeFileSync(rooms, injectCases(fs.readFileSync(rooms, 'utf8'), load(root, 'cases.json', [])));
  // 画面のプログラムの中に入るので、< を逃がしておく
  fs.writeFileSync(path.join(tmp, 'build/weeks.json'), JSON.stringify(load(root, 'weeks.json', []), null, 1).replaceAll('<', '\\u003c'));
  execFileSync('python3', [path.join(tmp, 'build/build.py')], { stdio: 'pipe' });
  execFileSync('python3', [path.join(tmp, 'build/to_hp.py'), tmp], { stdio: 'pipe' });
  const made = path.join(tmp, 'public/kaizen');
  if (fs.statSync(path.join(made, 'index.html')).size < 80_000) throw new Error('できたページが小さすぎる');
  const out = path.join(root, 'public');
  fs.rmSync(out, { recursive: true, force: true });
  fs.cpSync(made, out, { recursive: true });
  fs.rmSync(tmp, { recursive: true, force: true });
  return out;
}
