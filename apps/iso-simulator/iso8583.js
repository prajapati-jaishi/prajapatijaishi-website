// ISO 8583 (1987, ASCII) builder, reader and a pretend Finacle host that runs in the page.
// A web page can't open TCP connections, so "sending" here means handing the framed bytes
// to the pretend host below and reading its framed reply, exactly as the Python version does over TCP.
import { FIELDS, TEMPLATES } from './spec.js';
export { FIELDS, TEMPLATES };

const enc = s => new TextEncoder().encode(s);
const dec = b => new TextDecoder('latin1').decode(b);
const concat = parts => { const n = parts.reduce((a, p) => a + p.length, 0), o = new Uint8Array(n); let i = 0; for (const p of parts) { o.set(p, i); i += p.length; } return o; };
const hexOf = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('').toUpperCase();
export const bytesFromHex = h => { h = h.replace(/\s+/g, ''); if (!/^([0-9a-fA-F]{2})*$/.test(h)) throw new Error('That is not valid hex.'); return new Uint8Array(h.match(/../g)?.map(x => parseInt(x, 16)) || []); };

export class ISOError extends Error {}

const PREFIX = { llvar: 2, lllvar: 3, llllvar: 4 };

function packField(n, value, opt) {
  const f = FIELDS[n];
  if (!f) throw new ISOError(`Field ${n} is not in the field layout.`);
  const [, type, len, max] = f; value = String(value);
  let body, count;
  if (type === 'b') {
    if (!/^([0-9a-fA-F]{2})*$/.test(value)) throw new ISOError(`Field ${n} is binary and needs hex.`);
    count = value.length / 2;
    if (len === 'fixed' && count !== max) throw new ISOError(`Field ${n} needs exactly ${max} bytes.`);
    body = opt.binaryRaw ? bytesFromHex(value) : enc(value.toUpperCase());
  } else {
    if (type === 'n' && !/^\d*$/.test(value)) throw new ISOError(`Field ${n} takes digits only (got "${value}").`);
    if (type === 'xn' && !/^[CD]\d+$/.test(value)) throw new ISOError(`Field ${n} takes C or D then digits.`);
    const limit = type === 'xn' ? max + 1 : max;
    if (value.length > limit) throw new ISOError(`Field ${n} is longer than ${limit} characters.`);
    if (len === 'fixed') value = type === 'n' ? value.padStart(limit, '0') : type === 'xn' ? value[0] + value.slice(1).padStart(max, '0') : value.padEnd(limit, ' ');
    body = enc(value); count = value.length;
  }
  return len === 'fixed' ? body : concat([enc(String(count).padStart(PREFIX[len], '0')), body]);
}

export function pack(mti, fields, opt = {}) {
  if (!/^\d{4}$/.test(mti)) throw new ISOError('The message type must be 4 digits.');
  const nums = Object.keys(fields).map(Number).filter(n => n > 1).sort((a, b) => a - b);
  if (nums.some(n => n > 128)) throw new ISOError('Fields go up to 128.');
  const secondary = nums.some(n => n > 64), bits = new Uint8Array(secondary ? 16 : 8);
  if (secondary) bits[0] |= 0x80;
  for (const n of nums) bits[(n - 1) >> 3] |= 0x80 >> ((n - 1) & 7);
  const parts = [enc(mti), opt.bitmapBinary ? bits : enc(hexOf(bits))];
  for (const n of nums) parts.push(packField(n, fields[n], opt));
  return concat(parts);
}

export function unpack(data, opt = {}) {
  const mti = dec(data.slice(0, 4));
  if (!/^\d{4}$/.test(mti)) throw new ISOError(`Bad message type "${mti}".`);
  let pos = 4;
  const readBitmap = () => {
    if (opt.bitmapBinary) { const b = data.slice(pos, pos + 8); pos += 8; return b; }
    const h = dec(data.slice(pos, pos + 16)); pos += 16;
    if (!/^[0-9A-Fa-f]{16}$/.test(h)) throw new ISOError(`Bad bitmap "${h}".`);
    return bytesFromHex(h);
  };
  let bitmap = readBitmap();
  if (bitmap.length < 8) throw new ISOError('The message ends inside the bitmap.');
  if (bitmap[0] & 0x80) bitmap = concat([bitmap, readBitmap()]);
  const fields = {};
  for (let n = 2; n <= bitmap.length * 8; n++) {
    if (!(bitmap[(n - 1) >> 3] & (0x80 >> ((n - 1) & 7)))) continue;
    const f = FIELDS[n];
    if (!f) throw new ISOError(`The message has field ${n}, which is not in the field layout.`);
    const [, type, len, max] = f;
    let count;
    if (len === 'fixed') count = type === 'xn' ? max + 1 : max;
    else {
      const p = dec(data.slice(pos, pos + PREFIX[len]));
      if (!/^\d+$/.test(p)) throw new ISOError(`Field ${n} has a bad length "${p}".`);
      count = +p; pos += PREFIX[len];
    }
    const width = type === 'b' && !opt.binaryRaw ? count * 2 : count, chunk = data.slice(pos, pos + width);
    if (chunk.length < width) throw new ISOError(`The message ends inside field ${n}.`);
    fields[n] = type === 'b' ? (opt.binaryRaw ? hexOf(chunk) : dec(chunk).toUpperCase()) : dec(chunk);
    pos += width;
  }
  if (pos !== data.length) throw new ISOError(`${data.length - pos} extra bytes after the last field.`);
  return { mti, fields, bitmap: hexOf(bitmap) };
}

export function frame(body, header) {
  if (header === '2-byte-binary') return concat([new Uint8Array([body.length >> 8, body.length & 255]), body]);
  if (header === '4-byte-ascii') return concat([enc(String(body.length).padStart(4, '0')), body]);
  return body;
}

export function unframe(data, header) {
  const size = { '2-byte-binary': 2, '4-byte-ascii': 4 }[header] || 0;
  if (!size) return data;
  const want = header === '2-byte-binary' ? (data[0] << 8) | data[1] : +dec(data.slice(0, 4));
  if (Number.isNaN(want) || want !== data.length - size) throw new ISOError(`The length header says ${want} bytes but ${data.length - size} follow.`);
  return data.slice(size);
}

export function hexdump(b) {
  const out = [];
  for (let i = 0; i < b.length; i += 16) {
    const c = b.slice(i, i + 16);
    out.push(i.toString(16).padStart(4, '0').toUpperCase() + '  ' + Array.from(c, x => x.toString(16).padStart(2, '0').toUpperCase()).join(' ').padEnd(48) + ' ' + Array.from(c, x => x >= 32 && x < 127 ? String.fromCharCode(x) : '.').join(''));
  }
  return out.join('\n');
}

export function balances(f54 = '') {
  const out = [];
  for (let i = 0; i + 20 <= f54.length; i += 20) {
    const p = f54.slice(i, i + 20), amt = (+p.slice(8) / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 });
    out.push(`${{ '01': 'Ledger', '02': 'Available' }[p.slice(2, 4)] || p.slice(2, 4)} ${p[7] === 'D' ? '-' : ''}${amt}`);
  }
  return out;
}

export const CODES = { '00': 'approved', 12: 'invalid transaction', 14: 'invalid account', 25: 'original not found', 30: 'format error', 51: 'insufficient funds', 62: 'restricted (frozen) account', 91: 'issuer unavailable', 94: 'duplicate transaction' };

// ---------- filling a template ----------
let stan = 0;
const p2 = n => String(n).padStart(2, '0');
export function toMinor(a) {
  a = String(a || '').replace(/,/g, '').trim();
  if (!a) return '000000010000';
  if (!/^\d+(\.\d{1,2})?$/.test(a)) throw new ISOError('Write the amount like 1500 or 1500.50.');
  const [w, d = ''] = a.split('.');
  return (w + d.padEnd(2, '0')).padStart(12, '0');
}

export function build(name, d, extra = {}, original = null) {
  const t = TEMPLATES[name], now = new Date();
  stan = stan % 999999 + 1;
  const s = String(stan).padStart(6, '0'), doy = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 864e5);
  const v = {
    pan: d.pan, from_account: d.from_account, to_account: d.to_account, amount: toMinor(d.amount), stan: s,
    transmission_datetime: p2(now.getMonth() + 1) + p2(now.getDate()) + p2(now.getHours()) + p2(now.getMinutes()) + p2(now.getSeconds()),
    local_time: p2(now.getHours()) + p2(now.getMinutes()) + p2(now.getSeconds()), local_date: p2(now.getMonth() + 1) + p2(now.getDate()),
    rrn: String(now.getFullYear()).slice(-1) + String(doy).padStart(3, '0') + p2(now.getHours()) + s,
    acquirer_id: d.acquirer_id, forwarding_id: d.acquirer_id, terminal_id: d.terminal_id, card_acceptor_id: 'SIMULATOR000001',
    card_acceptor_name: 'ISO8583 SIMULATOR      KATHMANDU    NP', currency: d.currency, delivery_channel: d.delivery_channel,
    original_data_elements: '0'.repeat(42),
  };
  if (t.mti === '0420') {
    if (!original) throw new ISOError('Nothing to reverse yet. Send an approved withdrawal or transfer first.');
    const o = original.fields;
    v.original_data_elements = original.mti + o[11] + o[7] + String(o[32] || '').padStart(11, '0') + String(o[33] || '').padStart(11, '0');
  }
  const fields = {};
  for (const [k, val] of Object.entries(t.fields)) fields[k] = val.replace(/\{(\w+)\}/g, (_, x) => v[x]);
  if (t.mti === '0420') for (const k of [2, 3, 4, 37, 102, 103]) if (original.fields[k] != null) fields[k] = original.fields[k];
  for (const [k, val] of Object.entries(extra)) { if (val === '') delete fields[k]; else fields[k] = val; }
  return { mti: t.mti, fields };
}

// ---------- the pretend Finacle host ----------
export class MockHost {
  constructor() { this.reset(); }
  reset() {
    this.accounts = {
      '001010100000001': { name: 'TEST SAVINGS ONE', type: '10', balance: 5000000, status: 'active', history: [] },
      '001010100000002': { name: 'TEST SAVINGS TWO', type: '10', balance: 120000, status: 'active', history: [] },
      '001010100000003': { name: 'TEST FROZEN', type: '20', balance: 990000, status: 'frozen', history: [] },
    };
    this.done = new Map(); this.force = '';
  }
  bal54(a) { const s = a.balance < 0 ? 'D' : 'C', amt = String(Math.abs(a.balance)).padStart(12, '0'); return `${a.type}01524${s}${amt}${a.type}02524${s}${amt}`; }
  post(a, dc, amt, text) { const n = new Date(); a.history.push([String(n.getFullYear()).slice(2) + p2(n.getMonth() + 1) + p2(n.getDate()), dc, amt, text]); a.balance += dc === 'C' ? amt : -amt; }
  answer(mti, f) {
    const r = {};
    for (const [k, v] of Object.entries(f)) if (![14, 22, 23, 26, 35, 52, 64, 128].includes(+k)) r[k] = v;
    const rmti = mti.slice(0, 2) + (+mti[2] + 1) + '0';
    let code = this.force && !mti.startsWith('08') ? this.force : null;
    if (!code && f[4] === '000000099999') code = '91';
    if (mti.startsWith('08')) { for (const k of Object.keys(r)) if (![7, 11, 70].includes(+k)) delete r[k]; code = '00'; }
    else if (mti === '0200' || mti === '0201') code = code || this.financial(f, r);
    else if (mti === '0420' || mti === '0421') code = code || this.reverse(f);
    else code = code || '12';
    r[39] = code;
    if (code === '00' && mti.startsWith('02')) r[38] = String(Math.floor(Math.random() * 1e6)).padStart(6, '0');
    return { mti: rmti, fields: r };
  }
  financial(f, r) {
    const key = f[11] + '|' + f[37];
    if (this.done.has(key)) return '94';
    const proc = String(f[3] || '').slice(0, 2), no = String(f[102] || '').trim(), a = this.accounts[no], amt = +(f[4] || 0);
    if (!['31', '01', '40', '38'].includes(proc)) return '12';
    if (!a) return '14';
    if (a.status !== 'active') return '62';
    if (proc === '31') { r[54] = this.bal54(a); return '00'; }
    if (proc === '38') { r[62] = a.history.slice(-5).map(([d, dc, x, t]) => d + dc + String(x).padStart(12, '0') + t.slice(0, 21).padEnd(21)).join('') || 'NO TRANSACTIONS'; r[54] = this.bal54(a); return '00'; }
    let to = null, toNo = null;
    if (proc === '40') { toNo = String(f[103] || '').trim(); to = this.accounts[toNo]; if (!to) return '14'; if (to.status !== 'active') return '62'; }
    if (a.balance < amt) { r[54] = this.bal54(a); return '51'; }
    if (proc === '01') this.post(a, 'D', amt, 'ATM WDL ' + String(f[41] || '').trim());
    else { this.post(a, 'D', amt, 'TRF TO ' + toNo.slice(-8)); this.post(to, 'C', amt, 'TRF FROM ' + no.slice(-8)); }
    this.done.set(key, { stan: f[11], rrn: f[37], from: no, to: toNo, amt, reversed: false });
    r[54] = this.bal54(a);
    return '00';
  }
  reverse(f) {
    const os = String(f[90] || '').slice(4, 10);
    let m = null;
    for (const rec of this.done.values()) if (rec.stan === os || (!/[1-9]/.test(os) && rec.rrn === f[37])) m = rec;
    if (!m) return '25';
    if (!m.reversed) { this.post(this.accounts[m.from], 'C', m.amt, 'REVERSAL'); if (m.to) this.post(this.accounts[m.to], 'D', m.amt, 'REVERSAL'); m.reversed = true; }
    return '00';
  }
  // Takes framed bytes, as a TCP host would, and gives framed bytes back.
  receive(wire, opt) {
    const req = unpack(unframe(wire, opt.header), opt), res = this.answer(req.mti, req.fields);
    return frame(pack(res.mti, res.fields, opt), opt.header);
  }
}
