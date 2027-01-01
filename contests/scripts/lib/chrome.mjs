// 中身がスクリプトで出るページを、Chrome で開いて読む。GitHub の機械に入っている Chrome を使うので、追加で入れるものはない（Node 22 以上の WebSocket を使う）
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const BIN = process.env.CHROME_BIN || 'google-chrome';
let browser = null;
async function start(args = []) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ct-chrome-'));
  const p = spawn(BIN, ['--headless=new', '--disable-gpu', '--no-first-run', '--mute-audio', '--remote-debugging-port=0', `--user-data-dir=${dir}`, ...args, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const ws = await new Promise((ok, ng) => { let s = ''; const t = setTimeout(() => ng(new Error('Chrome が始まらない')), 20_000); p.on('error', (e) => ng(new Error(`Chrome がない（${e.code}）`))); p.stderr.on('data', (d) => { s += d; const m = /DevTools listening on (ws:\S+)/.exec(s); if (m) { clearTimeout(t); ok(m[1]); } }); });
  const sock = new WebSocket(ws); await new Promise((ok, ng) => { sock.onopen = ok; sock.onerror = () => ng(new Error('Chrome とつながらない')); });
  let n = 0; const wait = new Map();
  sock.onmessage = (e) => { const m = JSON.parse(e.data); const w = m.id && wait.get(m.id); if (w) { wait.delete(m.id); if (m.error) w.ng(new Error(m.error.message)); else w.ok(m.result); } };
  const send = (method, params = {}, sessionId) => new Promise((ok, ng) => { const id = ++n; wait.set(id, { ok, ng }); setTimeout(() => { if (wait.delete(id)) ng(new Error(`Chrome の返事がない（${method}）`)); }, 30_000).unref(); sock.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) })); });
  return { send, close: () => { sock.close(); p.kill(); } };
}
/** ページを開き、文の長さが変わらなくなるまで待って（最大 limit ミリ秒）、できあがったHTMLをもらう。同じ出どころの枠の中もふくめる */
export async function chromeDom(url, { limit = 15_000, args } = {}) {
  browser ??= start(args); let b; try { b = await browser; } catch (e) { browser = null; throw e; }
  const { targetId } = await b.send('Target.createTarget', { url: 'about:blank' });
  try {
    const { sessionId } = await b.send('Target.attachToTarget', { targetId, flatten: true });
    const ev = async (expression) => (await b.send('Runtime.evaluate', { expression, returnByValue: true }, sessionId)).result.value;
    await b.send('Page.enable', {}, sessionId); await b.send('Browser.setDownloadBehavior', { behavior: 'deny' }).catch(() => {});
    const nav = await b.send('Page.navigate', { url }, sessionId); if (nav.errorText) throw new Error(`Chrome で開けない（${nav.errorText}）`);
    let last = -1; let still = 0; const end = Date.now() + limit;
    while (Date.now() < end && still < 3) { await new Promise((r) => setTimeout(r, 800)); const n = await ev('document.body ? document.body.innerText.length : 0').catch(() => 0); still = n === last && n > 200 ? still + 1 : 0; last = n; }
    const out = await ev('document.documentElement.outerHTML + [...document.querySelectorAll("iframe")].map((f) => { try { return f.contentDocument ? "<div>" + f.contentDocument.body.innerHTML + "</div>" : ""; } catch { return ""; } }).join("")');
    if (!out || out.length < 200) throw new Error('Chrome で開いても空');
    return out.slice(0, 4_000_000);
  } finally { await b.send('Target.closeTarget', { targetId }).catch(() => {}); }
}
export async function closeChrome() { if (browser) { const b = await browser.catch(() => null); b?.close(); browser = null; } }
