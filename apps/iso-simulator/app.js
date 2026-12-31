// The page around the ISO 8583 engine: builds the chosen message, hands it to the pretend host and shows both sides.
import * as I from './iso8583.js';

const $ = id => document.getElementById(id);
const host = new I.MockHost();
const NAMES = { 'balance-enquiry': 'Balance enquiry', 'cash-withdrawal': 'Cash withdrawal', 'fund-transfer': 'Fund transfer',
  'mini-statement': 'Mini statement', reversal: 'Reversal of the last withdrawal or transfer', echo: 'Echo test', signon: 'Sign on', signoff: 'Sign off' };
const ORDER = ['balance-enquiry', 'cash-withdrawal', 'fund-transfer', 'mini-statement', 'reversal', 'echo', 'signon', 'signoff'];
let lastMoney = null, history = [];

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const opt = () => ({ header: $('header').value, bitmapBinary: $('bitmap').value === 'binary' });

$('tpl').innerHTML = ORDER.map(n => `<option value="${n}">${I.TEMPLATES[n].mti} ${NAMES[n]}</option>`).join('');
const ABOUT = { 'balance-enquiry': 'The reply carries the balances in field 54.', 'cash-withdrawal': 'Takes the amount from the from account.',
  'fund-transfer': 'Moves the amount from field 102 to field 103.', 'mini-statement': 'The reply carries the last entries in field 62.',
  reversal: 'Undoes the last approved withdrawal or transfer. Field 90 points to the original.', echo: 'Checks that the host is answering.',
  signon: 'Opens the session with the host.', signoff: 'Closes the session with the host.' };
const showAbout = () => { $('about').textContent = ABOUT[$('tpl').value]; };
$('tpl').addEventListener('change', showAbout); showAbout();

function table(m) {
  const rows = [['MTI', 'Message type', m.mti], ['Bitmap', '', m.bitmap]]
    .concat(Object.keys(m.fields).map(Number).sort((a, b) => a - b).map(n => [n, I.FIELDS[n]?.[0] || '?', m.fields[n], I.FIELDS[n]?.[4]]));
  return '<table class="fl">' + rows.map(r => `<tr${r[3] ? ` class="guess" title="${esc(r[3])}"` : ''}><td>${r[0]}</td><td>${esc(r[1])}</td><td class="v">${esc(r[2])}</td></tr>`).join('') + '</table>';
}
const side = (wire, m) => `<pre class="hex">${esc(I.hexdump(wire))}</pre>` + table(m);

function extraFields() {
  const out = { 32: $('acq').value.trim(), 41: $('term').value, 49: $('cur').value.trim() };
  for (const line of $('sets').value.split('\n')) {
    const m = line.match(/^\s*(\d{1,3})\s*=(.*)$/);
    if (m) out[m[1]] = m[2].trim();
  }
  return out;
}

function exchange(name, amount) {
  const d = { pan: $('pan').value.trim(), from_account: $('from').value.trim(), to_account: $('to').value.trim(), amount,
    acquirer_id: $('acq').value.trim(), terminal_id: $('term').value, currency: $('cur').value.trim(), delivery_channel: $('chan').value.trim() };
  const o = opt(), msg = I.build(name, d, name.match(/echo|sign/) ? {} : extraFields(), lastMoney);
  const body = I.pack(msg.mti, msg.fields, o), wire = I.frame(body, o.header), sent = I.unpack(body, o);
  host.force = $('force').value;
  const back = host.receive(wire, o), got = I.unpack(I.unframe(back, o.header), o);
  const code = got.fields[39];
  if (sent.mti === '0200' && code === '00' && /^(01|40)/.test(sent.fields[3])) lastMoney = sent;
  if (sent.mti === '0420' && code === '00') lastMoney = null;
  return { name, wire, sent, back, got, code };
}

function show(x) {
  $('sentTitle').textContent = `Sent ${x.sent.mti}, ${x.wire.length} bytes`;
  $('recvTitle').textContent = `Received ${x.got.mti}, ${x.back.length} bytes`;
  $('sent').innerHTML = side(x.wire, x.sent);
  $('recv').innerHTML = side(x.back, x.got);
  $('res').innerHTML = summary(x);
}
function summary(x) {
  const ok = x.code === '00', bal = I.balances(x.got.fields[54]);
  return `${esc(NAMES[x.name])}: response code <b class="${ok ? 'ok' : 'no'}">${esc(x.code)}</b> (${esc(I.CODES[x.code] || 'see your code list')})` +
    (bal.length ? `. ${esc(bal.join(', '))} (${esc(x.got.fields[49] || '')})` : '') + '.';
}
function remember(x) {
  history.push(x);
  $('logBox').hidden = false;
  const li = document.createElement('li'), b = document.createElement('button');
  b.type = 'button'; b.textContent = `${x.sent.mti} ${NAMES[x.name]}, STAN ${x.sent.fields[11] || ''}: ${x.code}`;
  b.addEventListener('click', () => show(x));
  li.append(b); $('log').append(li);
}
function fail(e) { $('res').innerHTML = `<b class="no">Couldn't send:</b> ${esc(e.message)}`; }

$('f').addEventListener('submit', e => {
  e.preventDefault();
  try { const x = exchange($('tpl').value, $('amount').value); show(x); remember(x); } catch (err) { fail(err); }
});
$('demo').addEventListener('click', () => {
  try {
    const steps = [['echo'], ['signon'], ['balance-enquiry'], ['cash-withdrawal', '2500'], ['fund-transfer', '1000.50'], ['reversal'], ['balance-enquiry'], ['cash-withdrawal', '999999'], ['mini-statement'], ['signoff']];
    let x;
    for (const [n, a] of steps) { x = exchange(n, a || ''); remember(x); }
    show(x);
    $('res').innerHTML = `Ran ${steps.length} messages: echo, sign-on, balance, withdrawal, transfer, its reversal, balance, a declined withdrawal, mini statement and sign-off. Pick any of them under This session to see it.`;
  } catch (err) { fail(err); }
});
$('reset').addEventListener('click', () => {
  host.reset(); lastMoney = null; history = []; $('log').innerHTML = ''; $('logBox').hidden = true;
  $('sent').innerHTML = $('recv').innerHTML = ''; $('res').textContent = 'The host is back to its starting balances.';
});

$('dgo').addEventListener('click', () => {
  $('dmsg').textContent = ''; $('dout').innerHTML = '';
  let data;
  try { data = I.bytesFromHex($('dhex').value); } catch (e) { $('dmsg').textContent = e.message; return; }
  const tries = [];
  for (const header of ['none', '2-byte-binary', '4-byte-ascii']) for (const bitmapBinary of [false, true]) tries.push({ header, bitmapBinary });
  for (const o of tries) {
    try {
      const body = I.unframe(data, o.header), m = I.unpack(body, o);
      $('dmsg').textContent = `Read as ${o.header === 'none' ? 'no length header' : o.header + ' header'}, ${o.bitmapBinary ? 'raw' : 'hex'} bitmap.` +
        (m.fields[54] ? ' Balances: ' + I.balances(m.fields[54]).join(', ') + '.' : '');
      $('dout').innerHTML = table(m);
      return;
    } catch (e) { /* try the next layout */ }
  }
  $('dmsg').textContent = "Couldn't read it with this page's field layout. Check that it's the whole message in hex.";
});
