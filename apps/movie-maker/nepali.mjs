import { model } from './voice-model.mjs';
// Turns Nepali (or Hindi) text in Devanagari into the sounds the voice model was trained on (espeak-ng's phonemes).
// Written for this page, so visitors do not have to download espeak-ng and its data.
const CONS = { क: 'k', ख: 'kʰ', ग: 'ɡ', घ: 'ɡʰ', ङ: 'ŋ', च: 'c', छ: 'cʰ', ज: 'ɟ', झ: 'ɟʰ', ञ: 'ɲ', ट: 'ʈ', ठ: 'ʈʰ', ड: 'ɖ', ढ: 'ɖʰ', ण: 'n', त: 't', थ: 'tʰ', द: 'd', ध: 'dʰ', न: 'n', प: 'p', फ: 'pʰ', ब: 'b', भ: 'bʰ', म: 'm', य: 'j', र: 'ɾ', ल: 'l', ळ: 'l', व: 'w', श: 'ʃ', ष: 'ʂ', स: 's', ह: 'h', 'क़': 'k', 'ख़': 'kʰ', 'ग़': 'ɡ', 'ज़': 'z', 'ड़': 'ɽ', 'ढ़': 'ɽ', 'फ़': 'f' };
const SIGN = { 'ा': 'aː', 'ि': 'ɪ', 'ी': 'i', 'ु': 'u', 'ू': 'uː', 'ृ': 'ɾɪ', 'े': 'eː', 'ै': 'ɛː', 'ो': 'oː', 'ौ': 'ɔː', 'ॉ': 'ɔː', 'ॅ': 'ɛː' };
const FULL = { अ: 'ʌ', आ: 'aː', इ: 'ɪ', ई: 'i', उ: 'ʊ', ऊ: 'uː', ऋ: 'ɾɪ', ए: 'eː', ऐ: 'ɛː', ओ: 'oː', औ: 'ɔː', ऑ: 'ɔː' };
const DIGIT = ['शून्य', 'एक', 'दुई', 'तीन', 'चार', 'पाँच', 'छ', 'सात', 'आठ', 'नौ'];
// Short words and verb forms whose last vowel is spoken: gara, chha, hoina.
const KEEP = /^(म|न|र|छ|त|गर|हेर|सुन|बस|भन|जान|आऊ|होइन|छैन|किन|आज|तर)$|[छ]$|ेन$|दैन$/;

function word(w, hindi) {
  const parts = []; // { c: consonants, v: vowel, own: the vowel is the unwritten one }
  let c = '';
  for (const ch of w.normalize('NFC').replace(/([कखगजडढफ])़/g, '$1़').match(/[कखगजडढफ]़|./gu) || []) {
    const last = parts[parts.length - 1];
    if (CONS[ch]) { if (last && last.open) { last.open = false; } parts.push({ c: c + CONS[ch], v: '', own: true, open: true }); c = ''; }
    else if (SIGN[ch] && last) { last.v = SIGN[ch]; last.own = last.open = false; }
    else if (ch === '्' && last) { c = last.c; parts.pop(); }
    else if (FULL[ch]) parts.push({ c: '', v: FULL[ch], own: false });
    else if ((ch === 'ँ' || ch === 'ं') && last) { if (ch === 'ं' && !hindi) last.n = 1; else last.z = 1; }
    else if (ch === 'ः' && last) last.v = last.v || 'ʌ';
  }
  if (c) parts.push({ c, v: '', own: false }); // the word ends in a consonant with no vowel
  const joined = p => /[^ʰː][^ʰː]/.test(p.c); // two consonants together need their vowel
  const end = parts[parts.length - 1];
  if (end && end.own && parts.length > 1 && !end.z && !end.n && !joined(end) && (hindi || !KEEP.test(w))) end.own = false;
  for (let i = parts.length - 2; i > 0; i--) { // gharamaa is said gharmaa, usako is said usko
    const p = parts[i], a = parts[i - 1], b = parts[i + 1];
    if (p.own && (a.v || a.own) && b.c && !joined(b) && !joined(p) && b.v && !p.z && !p.n) p.own = false;
  }
  const beats = parts.filter(p => p.v || p.own);
  const heavy = beats.slice(0, -1).reverse().find(p => /ː/.test(p.v)) || beats[0];
  return parts.map((p, i) => {
    let v = p.own ? (p === heavy || i === 0 ? 'ʌ' : 'ə') : p.v;
    if (p.z) v = v.replace('ː', '') + '̃';
    if (p.n) v += /^[kɡ]/.test((parts[i + 1] || {}).c || '') ? 'ŋ' : /^[pb]/.test((parts[i + 1] || {}).c || '') ? 'm' : 'n';
    return p.c + (v && p === heavy && beats.length ? 'ˈ' : '') + v;
  }).join('');
}
export function sounds(text, hindi) {
  return text.replace(/[A-Za-z]+/g, '').replace(/[०-९]/g, d => '०१२३४५६७८९'.indexOf(d)).replace(/\d/g, d => ' ' + DIGIT[d] + ' ')
    .replace(/[।॥]/g, '.').replace(/[“”"'‘’()]/g, '').replace(/\s*[-–—…]+\s*/g, ', ')
    .replace(/[\u0900-\u0963\u0970-\u097f]+/g, w => word(w, hindi)).replace(/\s+([,.!?])/g, '$1').replace(/\s+/g, ' ').trim();
}

// ---- The voice: Piper's "google x_low" Nepali model (OpenSLR 43, CC BY-SA 4.0), run by ONNX Runtime Web (MIT) ----
const MODEL = 'https://huggingface.co/rhasspy/piper-voices/resolve/main/ne/ne_NP/google/x_low/ne_NP-google-x_low.onnx';
export const RATE = 16000;
let ready = null;
export function load(progress, opts) { return ready ||= model(MODEL, 27693157, progress, opts).catch(e => { ready = null; throw e; }); }
// The phoneme numbers from the model's own settings file.
const IDS = {" ":3,"!":4,"'":5,"(":6,")":7,",":8,"-":9,".":10,":":11,";":12,"?":13,"a":14,"b":15,"c":16,"d":17,"e":18,"f":19,"h":20,"i":21,"j":22,"k":23,"l":24,"m":25,"n":26,"o":27,"p":28,"q":29,"r":30,"s":31,"t":32,"u":33,"v":34,"w":35,"x":36,"y":37,"z":38,"æ":39,"ç":40,"ð":41,"ø":42,"ħ":43,"ŋ":44,"œ":45,"ǀ":46,"ǁ":47,"ǂ":48,"ǃ":49,"ɐ":50,"ɑ":51,"ɒ":52,"ɓ":53,"ɔ":54,"ɕ":55,"ɖ":56,"ɗ":57,"ɘ":58,"ə":59,"ɚ":60,"ɛ":61,"ɜ":62,"ɞ":63,"ɟ":64,"ɠ":65,"ɡ":66,"ɢ":67,"ɣ":68,"ɤ":69,"ɥ":70,"ɦ":71,"ɧ":72,"ɨ":73,"ɪ":74,"ɫ":75,"ɬ":76,"ɭ":77,"ɮ":78,"ɯ":79,"ɰ":80,"ɱ":81,"ɲ":82,"ɳ":83,"ɴ":84,"ɵ":85,"ɶ":86,"ɸ":87,"ɹ":88,"ɺ":89,"ɻ":90,"ɽ":91,"ɾ":92,"ʀ":93,"ʁ":94,"ʂ":95,"ʃ":96,"ʄ":97,"ʈ":98,"ʉ":99,"ʊ":100,"ʋ":101,"ʌ":102,"ʍ":103,"ʎ":104,"ʏ":105,"ʐ":106,"ʑ":107,"ʒ":108,"ʔ":109,"ʕ":110,"ʘ":111,"ʙ":112,"ʛ":113,"ʜ":114,"ʝ":115,"ʟ":116,"ʡ":117,"ʢ":118,"ʲ":119,"ˈ":120,"ˌ":121,"ː":122,"ˑ":123,"˞":124,"β":125,"θ":126,"χ":127,"ᵻ":128,"ⱱ":129};
export async function speak(text, { speaker = 0, pace = 1, hindi = false } = {}) {
  const { ort, session } = await load();
  const ids = [1, 0]; for (const ch of sounds(text, hindi).normalize('NFD')) if (IDS[ch]) ids.push(IDS[ch], 0); ids.push(2);
  if (ids.length < 5) return null;
  const big = a => new ort.Tensor('int64', BigInt64Array.from(a, BigInt), a.length > 1 ? [1, a.length] : [1]);
  const out = await session.run({ input: big(ids), input_lengths: big([ids.length]), scales: new ort.Tensor('float32', Float32Array.from([.667, pace, .8]), [3]), sid: big([speaker]) });
  return Float32Array.from(out[session.outputNames[0]].data);
}
