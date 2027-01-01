// 取得したHTMLの文字コード判定と、文字化けの検知（collect・summarize・explain で共有）
// 日本の官公庁サイトはShift_JIS配信が残っているため、HTTPヘッダ→<meta charset>の順で検出しデコードする（§8-2: 生HTMLは保存せず即テキスト化）
export function detectCharset(contentTypeHeader, headBytes) {
  const headerMatch = /charset=([\w-]+)/i.exec(contentTypeHeader || '');
  if (headerMatch) return headerMatch[1].toLowerCase();
  const headSample = Buffer.from(headBytes).toString('latin1');
  const metaMatch = /<meta[^>]+charset=["']?([\w-]+)/i.exec(headSample);
  if (metaMatch) return metaMatch[1].toLowerCase();
  return 'utf-8';
}

export async function decodeHtmlResponse(res) {
  const buf = Buffer.from(await res.arrayBuffer());
  const charset = detectCharset(res.headers.get('content-type'), buf.subarray(0, 2000));
  try {
    return new TextDecoder(charset).decode(buf);
  } catch {
    return new TextDecoder('utf-8').decode(buf); // 未知のcharset値はUTF-8にフォールバック
  }
}

// 読めなかった文字（U+FFFD）がこの割合以上なら文字化けとみなす。文字の途中で切れた程度の数個では落とさない
const GARBLED_MIN_COUNT = 10;
const GARBLED_MIN_RATIO = 0.01;

export function looksGarbled(text) {
  const body = String(text ?? '');
  const bad = (body.match(/\uFFFD/g) || []).length;
  return bad >= GARBLED_MIN_COUNT && bad / body.length >= GARBLED_MIN_RATIO;
}
