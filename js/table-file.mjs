// Reads a CSV or Excel (.xlsx) file into rows of text, in the browser. Nothing is uploaded.
import {parseCsv} from '../apps/prazinvest/core.mjs?v=2';
const MAX_FILE = 5e6, MAX_TEXT = 4e7;
async function inflate(bytes, method) {
  if (method === 0) return bytes;
  if (method !== 8 || typeof DecompressionStream === 'undefined') throw Error('This browser cannot open Excel files. Save the file as CSV and try again.');
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), parts = []; let size = 0;
  for (;;) { const {done, value} = await reader.read(); if (done) break; size += value.length; if (size > MAX_TEXT) { await reader.cancel(); throw Error('This Excel file is too large.'); } parts.push(value); }
  const out = new Uint8Array(size); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
// An .xlsx file is a zip of XML files. Returns a function that reads one of them as text, or null.
function unzip(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), names = new Map(); let end = bytes.length - 22;
  while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw Error('This Excel file could not be read.');
  let at = v.getUint32(end + 16, true);
  for (let n = v.getUint16(end + 10, true); n > 0; n--) {
    if (v.getUint32(at, true) !== 0x02014b50) throw Error('This Excel file could not be read.');
    const len = v.getUint16(at + 28, true);
    names.set(new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + len)), {method: v.getUint16(at + 10, true), size: v.getUint32(at + 20, true), local: v.getUint32(at + 42, true)});
    at += 46 + len + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
  }
  return async name => {
    const f = names.get(name); if (!f) return null;
    const start = f.local + 30 + v.getUint16(f.local + 26, true) + v.getUint16(f.local + 28, true);
    return new TextDecoder().decode(await inflate(bytes.subarray(start, start + f.size), f.method));
  };
}
const ENTITY = {amp: '&', lt: '<', gt: '>', quot: '"', apos: "'"};
const plain = s => s.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (all, d, x, n) => d ? String.fromCodePoint(+d) : x ? String.fromCodePoint(parseInt(x, 16)) : ENTITY[n] ?? all);
const texts = xml => [...xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(m => plain(m[1])).join('');
const attr = (tag, name) => new RegExp('\\b' + name + '="([^"]*)"').exec(tag)?.[1];
export const excelDay = n => new Date(Math.round((n - 25569) * 864e5)).toISOString().slice(0, 10);
export async function readXlsx(bytes) {
  const file = unzip(bytes), book = await file('xl/workbook.xml'), rels = await file('xl/_rels/workbook.xml.rels');
  if (!book || !rels) throw Error('This Excel file could not be read.');
  const id = attr(/<sheet\s[^>]*>/.exec(book)?.[0] || '', 'r:id'), rel = [...rels.matchAll(/<Relationship\s[^>]*>/g)].map(m => m[0]).find(r => attr(r, 'Id') === id), target = attr(rel || '', 'Target') || '';
  const sheet = await file(target.startsWith('/') ? target.slice(1) : 'xl/' + target); if (!sheet) throw Error('This Excel file could not be read.');
  const shared = [...(await file('xl/sharedStrings.xml') || '').matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m => texts(m[1])), styles = await file('xl/styles.xml') || '';
  // Dates are plain numbers in Excel, so the number format of the cell says which ones they are.
  const custom = new Map([...styles.matchAll(/<numFmt\s[^>]*>/g)].map(m => [attr(m[0], 'numFmtId'), attr(m[0], 'formatCode') || '']));
  const dated = [...(/<cellXfs[\s\S]*?<\/cellXfs>/.exec(styles)?.[0] || '').matchAll(/<xf\s[^>]*>/g)].map(m => { const f = attr(m[0], 'numFmtId'); return (+f >= 14 && +f <= 22) || /[dy]/i.test((custom.get(f) || '').replace(/"[^"]*"|\[[^\]]*\]/g, '')); });
  const rows = [];
  for (const [, body] of sheet.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    const row = [];
    for (const [, head, inner = ''] of body.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const col = [...(/^[A-Z]+/.exec(attr(head, 'r') || '')?.[0] || '')].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1, type = attr(head, 't'), raw = plain(/<v>([\s\S]*?)<\/v>/.exec(inner)?.[1] ?? '');
      if (col > 200) continue;
      row[col < 0 ? row.length : col] = type === 's' ? shared[+raw] ?? '' : type === 'inlineStr' ? texts(inner) : raw && !type && dated[+attr(head, 's')] && +raw > 0 && +raw < 1e5 ? excelDay(+raw) : raw;
    }
    if (row.some(x => x && String(x).trim())) rows.push(Array.from(row, x => String(x ?? '').trim()));
    if (rows.length > 5000) throw Error('This file has more than 5,000 rows.');
  }
  return rows;
}
export async function readTable(file) {
  if (file.size > MAX_FILE) throw Error('The file is larger than 5 MB.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) return readXlsx(bytes);
  if (bytes[0] === 0x25 && bytes[1] === 0x50) throw Error('PDF files cannot be read yet. Download the CSV instead.');
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf) throw Error('This is an older Excel file. Save it as .xlsx or CSV and try again.');
  return parseCsv(new TextDecoder().decode(bytes));
}
