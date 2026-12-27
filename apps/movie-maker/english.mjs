// Turns English text into the sounds the voice model was trained on, using the CMU Pronouncing Dictionary.
import { model } from './voice-model.mjs';
const SOUND = { AA: 'ɑː', AE: 'æ', AH: 'ʌ', AO: 'ɔː', AW: 'aʊ', AY: 'aɪ', B: 'b', CH: 'tʃ', D: 'd', DH: 'ð', EH: 'ɛ', ER: 'ɜː', EY: 'eɪ', F: 'f', G: 'ɡ', HH: 'h', IH: 'ɪ', IY: 'iː', JH: 'dʒ', K: 'k', L: 'l', M: 'm', N: 'n', NG: 'ŋ', OW: 'oʊ', OY: 'ɔɪ', P: 'p', R: 'ɹ', S: 's', SH: 'ʃ', T: 't', TH: 'θ', UH: 'ʊ', UW: 'uː', V: 'v', W: 'w', Y: 'j', Z: 'z', ZH: 'ʒ' };
// Little words are said quickly inside a sentence, not the way a dictionary gives them.
const LIGHT = { a: 'ɐ', an: 'ɐn', the: 'ðə', and: 'ænd', of: 'ʌv', to: 'tə', in: 'ɪn', is: 'ɪz', it: 'ɪt', "it's": 'ɪts', are: 'ɑːɹ', was: 'wʌz', be: 'biː', for: 'fɔːɹ', from: 'fɹʌm', with: 'wɪð', at: 'æt', on: 'ɔn', or: 'ɔːɹ', as: 'æz', you: 'juː', your: 'jʊɹ', he: 'hiː', she: 'ʃiː', we: 'wiː', they: 'ðeɪ', them: 'ðɛm', him: 'hɪm', her: 'hɜː', his: 'hɪz', my: 'maɪ', me: 'miː', our: 'aʊɚ', can: 'kæn', will: 'wɪl', have: 'hæv', has: 'hɐz', had: 'hɐd', do: 'duː', but: 'bʌt', that: 'ðæt', this: 'ðɪs', if: 'ɪf', i: 'aɪ', "i'm": 'aɪm', "i'll": 'aɪl' };
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = ',,twenty,thirty,forty,fifty,sixty,seventy,eighty,ninety'.split(',');
function count(n) {
  return n < 20 ? ONES[n] : n < 100 ? TENS[n / 10 | 0] + (n % 10 ? ' ' + ONES[n % 10] : '') : n < 1000 ? ONES[n / 100 | 0] + ' hundred' + (n % 100 ? ' and ' + count(n % 100) : '') :
    n < 1e6 ? count(n / 1000 | 0) + ' thousand' + (n % 1000 ? ' ' + count(n % 1000) : '') : String(n).split('').map(d => ONES[d]).join(' ');
}
let words = null;
export function useWords(text) { words = new Map(text.split('\n').map(r => { const i = r.indexOf(' '); return [r.slice(0, i), r.slice(i + 1).trim()]; })); }

function listed(codes) {
  const p = codes.match(/[A-Z]+?\d|[A-Z]+/g).flatMap(split);
  let out = '';
  p.forEach((c, i) => {
    const s = c.slice(-1), k = /\d/.test(s) ? c.slice(0, -1) : c, next = p[i + 1] || '';
    let v = SOUND[k];
    if (k !== c) {
      if (s === '0') { if (k === 'AH') v = 'ə'; if (k === 'ER') v = 'ɚ'; if (k === 'IY') v = 'i'; }
      if (k === 'ER' && /\d$/.test(next)) v = v + 'ɹ';
      out += (s === '1' ? 'ˈ' : s === '2' ? 'ˌ' : '') + v;
    } else if (k === 'R' && /^IY/.test(p[i - 1] || '')) out = out.replace(/iː?$/, 'ɪ') + v; // hear, near
    else if (k === 'T' && /\d$/.test(p[i - 1] || '') && /0$/.test(next)) out += 'ɾ'; // water, city
    else out += v;
  });
  return out;
}
const CODES = Object.keys(SOUND).sort((a, b) => b.length - a.length);
function split(run) { // "HHAH0" is HH and AH0
  const out = []; while (run) { const c = CODES.find(k => run.startsWith(k)) || run[0], n = run.slice(c.length).match(/^\d?/)[0]; if (SOUND[c]) out.push(c + n); run = run.slice(c.length + n.length); } return out;
}
// Names the dictionary does not have, many of them Nepali: read the letters the way such names are usually spelt.
const SPELT = [['chh', 'tʃ'], ['tch', 'tʃ'], ['ch', 'tʃ'], ['sh', 'ʃ'], ['th', 't'], ['dh', 'd'], ['bh', 'b'], ['ph', 'f'], ['kh', 'k'], ['gh', 'ɡ'], ['jh', 'dʒ'], ['ck', 'k'], ['ng', 'ŋ'], ['qu', 'kw'], ['aa', 'ɑː'], ['ee', 'iː'], ['oo', 'uː'], ['ai', 'aɪ'], ['ay', 'eɪ'], ['au', 'aʊ'], ['ou', 'uː'], ['a', 'ɑː'], ['e', 'ɛ'], ['i', 'ɪ'], ['o', 'oʊ'], ['u', 'ʊ'], ['y', 'j'], ['c', 'k'], ['j', 'dʒ'], ['q', 'k'], ['r', 'ɹ'], ['x', 'ks'], ['g', 'ɡ']];
function spelt(w) {
  let out = '', first = true, whole = w.replace(/(.)\1/g, (m, c) => 'aeo'.includes(c) ? m : c).replace(/([bcdfgklmnprstvz])e$/, '$1');
  while (whole) {
    const hit = SPELT.find(r => whole.startsWith(r[0])) || [whole[0], /[a-z]/.test(whole[0]) ? whole[0] : ''], rest = whole.slice(hit[0].length); let v = hit[1];
    if (/^[aeiou]/.test(hit[0])) { if (!rest) v = { a: 'ə', i: 'i', y: 'i' }[hit[0]] || v; if (first) { v = 'ˈ' + v; first = false; } }
    else if (hit[0] === 'y' && !rest) v = 'i';
    out += v; whole = rest;
  }
  return out;
}
function word(w) {
  if (LIGHT[w]) return LIGHT[w];
  const known = words.get(w); if (known) return listed(known);
  const s = w.match(/^(.+?)('s|s|ed|ing|ly)$/); // forms of a word that is listed
  if (s && words.get(s[1])) { const base = listed(words.get(s[1])), last = base.slice(-1); return base + (s[2] === 'ing' ? 'ɪŋ' : s[2] === 'ly' ? 'li' : s[2] === 'ed' ? /[td]/.test(last) ? 'ᵻd' : /[ptkfθsʃ]/.test(last) ? 't' : 'd' : /[szʃʒ]/.test(last) ? 'ᵻz' : /[ptkfθ]/.test(last) ? 's' : 'z'); }
  for (let i = w.length - 3; i > 2; i--) if (words.get(w.slice(0, i)) && words.get(w.slice(i))) return listed(words.get(w.slice(0, i))) + listed(words.get(w.slice(i))).replace('ˈ', 'ˌ');
  return spelt(w.replace(/'/g, ''));
}
export function sounds(text) {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’‘]/g, "'").replace(/(\d),(?=\d{3})/g, '$1').replace(/\d+/g, d => ' ' + count(+d) + ' ')
    .replace(/["“”()]/g, '').replace(/\s*(?:--+|[–—…]|\.{2,})\s*/g, ', ').replace(/-/g, ' ')
    .replace(/[a-z][a-z']*/g, w => word(w.replace(/'+$/, ''))).replace(/ðə(?= [ˈˌ]?[aeiouæɐɑɔəɛɜɪʊʌ])/g, 'ði').replace(/[^\p{L}\p{M}ˈˌː,.!?;: ]/gu, '').replace(/\s+([,.!?;:])/g, '$1').replace(/\s+/g, ' ').trim();
}

// ---- The voice: Kitten TTS Nano 0.2 (KittenML, Apache 2.0) ----
const MODEL = 'https://huggingface.co/KittenML/kitten-tts-nano-0.2/resolve/9c81564aa56c6fb79f83780e87099357b88d6617/kitten_tts_nano_v0_2.onnx';
export const RATE = 24000;
let ready = null;
export function load(progress, opts) {
  return ready ||= Promise.all([model(MODEL, 23804156, progress, opts), words || fetch(new URL('./english-words.txt', import.meta.url)).then(r => { if (!r.ok) throw new Error('words ' + r.status); return r.text(); }).then(useWords)])
    .then(r => r[0]).catch(e => { ready = null; throw e; });
}
const SIGNS = [...'$;:,.!?¡¿—…"«»"" ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyzɑɐɒæɓʙβɔɕçɗɖðʤəɘɚɛɜɝɞɟʄɡɠɢʛɦɧħɥʜɨɪʝɭɬɫɮʟɱɯɰŋɳɲɴøɵɸθœɶʘɹɺɾɻʀʁɽʂʃʈʧʉʊʋⱱʌɣɤʍχʎʏʑʐʒʔʡʕʢǀǁǂǃˈˌːˑʼʴʰʱʲʷˠˤ˞↓↑→↗↘\'̩\'ᵻ'];
const IDS = new Map(SIGNS.map((c, i) => [c, i]));
// The eight voices that come with the model, four men and four women, as the numbers it expects.
const STYLES = {
  v2m: 'ZUsNPWndHb6wfZG733ehvYhQLjwRy8c9oBqLvcaZjT1ipLU9UP79PQDy9zygVIC7FbQDvWis4zycJ4G9NgOqPU89sT3usHk98h47vXfTYj2E0bc99+L3vUza8TyVjwC+ONISPMYXL76n7to9aarpvbXr0D3kdlG+rCL5veyOTz0cD5k8XPeOvL+nW71u0qA9HHIEPhLugLy4M4O93sm3vN6DEr3G8em952W5vTlDlr14Juc7RPsDv/q3vb3fYt09LgqnvUNnHD0LshS9BxDAvOasV71qvXy9olEGvrc8zL34pH49JqQSvpiEuTz2qmm9qM7PPrAvEL7k1B2+Sj4fvX2nhj3Z6mM+QLXCPXOSTD3w1Xu7xITbvZShl72iDZ69RU3NvZWxab0IPS68wB7qvfojoL111Tk+DKPJvZzKHD77GGQ9DdWdvEytjDz0/AA9jp4bPmRmGD4g+4A84NMivDBsRD2Ej9E9BntovpXk472qB+29xhXqvU53xz3Ygn68uESwvIn9n73YT0e+u9Uovl6ZDL2Klgu9GoEbPlyWoj2FIBA9pIXsPSJaWT4Wxp09asRKvhz5Hjyfe6g9ciJxvaTkgT5UDkY9LNa7vFR2lLzEvVY9tHrSPICXc7uwx4I9shMyvVr2F745Ejq9PcEAPY2wUD5eLEu9WAA7PPSrVb10ifk9Hn5CvXCU7T1GxEU9PMq8Pc6aUz3wTZ08L3uAPohZYD0+DiQ+jqQAvsgZjT2caOA9Qv2sPawB/7z6A2A+Id82vMPf6D3THXQ+9C0KProXFz5cWIw8kKaYPBRvPz60r5C9MCkovXBqVLxjH7i+SmeGPQ6uP714PrC9ci2VvWS+lTx8rrY8bm2QviAVCbzeVRG9toaKvVS1Bz2UdlY+TI+LvKa1nr2G3Za+7Eh7viCgkDxdfjq+5yifvbyykL04RhK/kBDjuyb5W7101J+83PGAPYh45D2XkEu+KPUvPqOQFD8mw1q+rHbNPkv8Ob6fv6E+ISC8vUX2Sj6qsa09kBtzPT3Yqr1c2he9XyOOvVcYDD7jSlI+1L35vMMwO71aGpe9d5uyvcjutD3fIsK+7T0Jvt7lEz/sLQS+5YkePrbpzT5gtTi7UumTPSQKDT4+Z849eveZPCd7gzxwFHS9BOluvbRyxT1nvBS+hJE+vr+T/D2oafS+on+JvcBIn7uV8su+Dj0YPp48Jb4C5NE9TsgYPsJmCD5Iyks8bgVGPgdBi71eBwS+qrUtPkSboL3qDbC9RCgdvWcZQj6vYPE9xJWMPnJ35b3bHzi+C8sdvgDh772A7t29gJooPirplD7nefE94xvJPQpaiz1cCIE+5dBEPv8KEz7Mwbq83M/9vA==',
  v2f: 'Bg/uvEPrJ7403EA8PXDVvcBVdb3kXys+DLahvdTFxD2koIA9ns4XPbthAT5E8KU9luzyvZx2lj0Q4Uy9B4PvPTr6Qj0wXna8lQzkvc+VMD2OjtA9qvA7vhSTKL6UYwi+V6OqvWOiGL5RgLA92QtgvV7VAD5eEyO+iyO4vaX30jyQmNQ7T1UIPaDV/bt+Dks9at7JPaKGdL2ivxW+IObbuj5kOb3naRC+cLgJvH1W072swjW8vJP4vrTh1z0yAQU+wMPKPFzEBT3QM8Q9DGePPUSA6z0sDfW9GXbcvAXjKr7OFB496LqBvXB0UTxtpP69DuTUPkASC75IxXq8bsrTvcIg7b1Ot30+COZnPDyVfzym+JW8+hQ9vnQ9kr3gZLs71G+zvKb6Eb3ooHU8qpfIvNhCtLzcD6U8GBztO7pDTD5Mdtg8YIg9O+zjrbwiPRM+RGiPPHh12T28TQO8ujikvcg1gD1U6jg+KXM2vu8pxb07Fxa+NoE/vcS1Yb3k8JY8mEarvKTV5L2Ehzm+vxAZvuSX/ry4h3A9I4zxPSAHCD29BG69zPDHPdVmXj5Ae387EDnsvRi2xr34gBA+0jl6vUk3Bz6coam8XHmNPDg4e7y4VZ491Q/qPQ60gT3ctQI9lo5jvSzEiL3zIhK+AV4PPps6NT5zFvi8ZBCePbSp+bzBAzs99t4avpp1Dj6fhlU+2AfUPEyYtj5ThtK9agqXPghRDD71GbK9Z5YZPp4kkD6fgjA+zgKAvaj1T76idC4+qFvKPQeuPr44o0q9cLhAvbg+OD4AGKa+ULRpvnJqGTyJnly+9IQ8PWSAhzziOHQ9Fhw8vTy4krw8IO+8RrTJvOaxUL5LkH++dJQ5vtjkc735D529jTkDvtJ+LL5xv209deB6vsxuhDx8w7G+F1Sxve56+b0JDDi+czHVvfZutb2O4lS+sDafux0xxT7jKxY9rL3MPrjHljyhIAG+Pr3+vQhR+j4WLi2+PeHOPsi2XT1uIGo+bu7mvcKG1jwEHxa9iI92PHG2Lj0AfVi9GEQ5PWKb4r3rowK+RDcBvnpg9D0yh7S9ILW3u8hwZ70BVYS+8HR2PP68iT6N+hy+xzEfPtaKXD6gBXK+KMImvSTmuT51iQM+MH35O5/4Cr60tNk94M1jPY6Gkz4mA5294o+7vdiJCT7KFk++Rs3kPXMBQD7kmZq+TC6XvIVMKL6kkUy+HKn2PaQ0sj7WDZg9ExHjPWLi2r34c6c+ZqQnPkAMZT4+MCu+mZLgveC50z00QPO8dsA5PiIJsjxe1I+9FM4qvl0wyj1OZtE8jAhpvUyUxD5Er0a+4cZnPXRTi7xckI8+Bpk1PnaYKz4KfVs9dvyHvQ==',
  v3m: 'nIndvNwMEr5lfmE9NLr5vFAG37uVL/s9AOAnOwwxHr1WBNg9sNFCPZcFXj2WYq494JOtPOQplryMPaq82oKjPZ7TLj22zXo9BfubvWVeED1ephA95NNZvFPLe71Y7s693RqmvRIi0L1YNPU8hg8ovtpuRz1cNQW+ZltyvdCamzywAoo9j4edvSqh5b3cDHU9Rf/GPfiPu70sT4e9EjA7vdIHOb2QOzK+LYnqvep6HL4yRQu+KMMav9Kmm72rh5M9cuQtvtTWMD2r9Em9n5qdPcD6wDrgaEy9ahpmvQYM+r1C1eI9n1oHvmD0+D17UDO90m/4PkNBzr1gisq95ELiPJlZH70HVKw8YPNAO7Z4yb3AVpA9Dk+DvZRpzzsQMoa8geykPTCNWT3wRNo7nFLOvLngxr3WbwU+1goCvgA2+boH1iA9gjn1vK4MD70XO/c9wvKZPS7EvD0fttq8mVgBvjivND6qfCM+Z7CkvsUrJL483lm+YWKhvTPQID4WfR+90G3/vXmSBr61KRu+4VLHvciAhzxGgoQ91upqPX34kTzXMxe9KrJZPcFzOT6MJrE80hBWvk27Lb58qqc9sLdnvYq3vj40Nca88Ic+vbZ7K77kFeC9hISivCArxzzI/pm87BenPGYVj71lHK29jd2APWyk1z08Bf27p6uZPa6mH74xaeK9ALa6vfZ4Ez6S+xg9KvZiPjlcPj7KGF69sLk3vdisBT7iDyI99HqpvMLr97228Y0+ApurPIAs2rvBCas+VoPEvV0F/D2bHoU9wqt5PNV1rD1g4ec7pE3TvEDdkT5ud7G9ADH+PA/cqj0e76a+CF0yvkAQpr0YOtg8mFzkvYDm8zyQ6e+97ZwQvvB/6T0I6Ve8EjUFPoD4k7o4qqy84/LkvQPT3z20ydO+R6R+viTTGr4qb4y96Uc3vSw3r71ApG+/oJFIuwlewD0albo9mp5tPSAEVT2oeiS+0Nt8PQTtCj/9usW99g6RPjDVY70n7y0+kaWJvfF5ej3d304+CGWJvU3B6r6lsga+IIaovRsTXj5dheQ+IOnMujGfHD7CedG8M0WRPab1ab3Ihqm+YKXFu5BJ4z5WhR6+FnmVPSLaRD6oIKK+iP3YPNAjpj7rCQA+uLN0PKUUnD3NqCm+ZWlaPttNtT2d4Wi+bAjAPI+w3j1Qc3m+nyVQPszB8j30u7++9HIBPWy/HD5ETMq8xhbwPUCBWz7FKh4+3w/dPIYxOz3UMIi+ONSGvbYF/b00ci69wOMoPmpiOT5fIPc9SIrgPgCNlLkswP+9zadgvl82or51YRK+37VQPtiLjDxGPEg+E/yrPaACPz3QHPy8NvPgPe/g1T4iUHU9QJiNvg==',
  v3f: 'KBDUOoSA+71Dwxo9CrwxvoacOL0o8C09kl9jvftlmz2vjP08KtPJPY16Gz6Eo/Y8hoswvRRABrx+bgq+vZe6PXBzSz2ExDc9TOcKPr7LPrxs35M989UbviNhmb3HcO+9oczMvQoEN77Avlo8rrZave0YAj6HDR6+4jdWvYhWgT0aVKA96N7uPEh747wbvgo+5Bm2PM7u+L30Fry98jxmvV6APb10K5S9skoAvtxf9r1a5pC9I7rKvtk4ej0tErw9CNJ8PHDEfT1QnyI9fMbGPTqboj1+czW+zvogvbp9073y/BU9rM6qvTmRQj0g6Pi9Rh/JPlJtHr5ELXC9vmvHvbg/RLwaNmI+z5W6PeMMID3FZQS9cpx5vVui07002XG7hv9lvRV3Q724DUI8OiPFvOKnlz1AmhO7o90svWCPHD7d/XC9uOrqPHKC8D0jRS8+jWt9Pf6QPT7wXZM9BLSGvb6pxD1E8x4+Gn94vgcG7LywXjW+F16KvYQVhDvodMy7mH4tvcDafLw9pRG+T4LzvUBnzTqOjxo9s/brPdJHkD04tEE9QsFgPYIgnT5HCDA97ho5vgetd73eTwQ+2O1WPIKPNj7A/ia9UJfWO4IfX70R/x4+OJ01vBA9lb3AGY68hmM+verS3L36j9S9DO+gvaVi5j2Ew/E9JptXvTkdSb2AJKG8wLU8O+tgWT5ClA+95zpBPgO5yjx2CB69nYEpPmIQNb04bxm9qOwZPTDC/jvJdnm9nteivSAvaTwkwEE+j4kvvj5Yz7253HY+gF0+PX9DxT44oxu9yIUOPSRWNz4Qppu9mgoxvSgEN7xciJm914EdPQAdzTrqn3q9YyFrPbjOsLwg0io76yquvWy7Jj4Ulpw8MA0xvLDyd7w82k48SlYnvmojCT3ogvK+pP3AvnhZJb54nrw7GDEWviZKnL4u6ta+fYTrvdde9D5ngcw99tpQPv4Pxb3n7Eo9qHqCPR4MUT/OLcy9AnnPPjBWLz2cdnw+9ZePvVM9ET1pyHG9MCAhPSrhrL1khZG+4PaKOnUGYr7fSze9MkZ/vUh4ijso6bg98M3eO9Bw/zzwd9S+Fp+rPebLRT4rhK49ftB9PhCNaT0ZeLi9MgRIvhhXxT4yjzY+HJhoPnqXATxKuNc9UO6DPSCOQj7GTda9v2fNPVjPa7xqYqu+5p6AvPAGjjxPZfC+j+aWPjRFWr7QW1E8cPryu2YZPD1gYxO9Hs0XPvZlD73gSWi7zwPQPqjsGr3jn4m9kCEGOzinMj7Sfgk9+pGwPjUrPT1U3wy9wPAPvCDOS7xYiVs9FMlhvRQAsz4aCK08LdQXPcdjyb372kU9M0fRPV+rmD4AhwM9dLO/vA==',
  v4m: 'Gu23OyGkGb7w4lU8XI6xvACF9Tvrc849MEhGPILFkz2qKAo+sjQ3PtiffD19jFQ92tWave42yz1sov68FN6LPdXouz1/b5s9AOyQvX+iNr1mpdk9PJ3DvVC52bt2kAO+YKFjPeBHwb1EwVA+wwwcvipT2D1NJtS9Kk6NvaCFIbxAZb+6t7uEvfq+2b3O6GA96g7aPbg/QbxWj7m9Zg0ivcqaBr7rXH+94DTavALTLL6IF4u9Q7z7vlg7t72UmPw9ZL72vNpbXD0EmgM9eK7NPf+8dD16+jK9v5OivfUVbb1G64I9s1Envl3ghT3RbLC9Bn6OPh3WTb6GPTS+ptUWvRg2brzgwWw+5syfPWbsCLwaCrk8yD4TvMfeT7wslRG+OMMzvagIYDwAvvs6gFflvQhhrDzwXBU+CJdrvCww9z1o4KG9dKykPPCH+Ts2ioI94UPMPQdSOj5s5bS7TxHCvSqqiT0WigY++56Bvgre/r2+g0e+TMITvrKf6z0thiG9/h2TvXj/Zr2+UUe+immnvYCjIzp1z969MuI8PmeMQb1QqXG78ljdPH/GYj43eqk9b04Uvg5eh70kWLg9mk1+vS/Rkj446Uu9qQOEvU1tab2MVEc9+6MMPcYpID2fU609zB68PFDe8r2k8gS+H8aAPM6NpD3E+Zs9eF59PMTx57wDPO89FGSAvnRitLwH/W8+VOYTvXBZyz00+RU9pIh5PixcWD4AHnY+p6ynvpYUHT5i6xU+rS2PPt7fCb4NZRU+EgXXu5ixiLxqg7W9nYixvVMF/z0u+6C96L+APPxG0T20Zcc9hOD8PcjcJr3Q2XW+QQ/mPeomJT7w9Ai8Qji2PJUhsb100wi+JFtyvqiLpz2+RVe9ES43vnB6MDzOb3i9ZCwIvspG6715tDq+vDjVvRZxPb4ecr29yD4pvnwlOb26yM2+JCfrvAadFD4f6T4+IX3OPWiMSD2K2s+9wDKnvM5gND/Qmpq+Dz6sPmL1kD1rbgc+UTq6vdT+Jb5CVXa9oI76PfENQr2X8QO+n7HdPdnCLj5/YXY+QEAJu14Fu734mS+8PtUmvazEzr0clki+7O8EvSSLuT6Alhe842wiPs51bz4SHUW90K6ou62Akj40SBY+0TkvPrPTjL5IG3w+ADIwPiDrLDvWOqO9yjV7vXZlWr1cxfa+ZlKVPQDEAD3dlNy+aGutvJKVTr60TyY9bMYgPoKfLT4ApOY9znWnPTIAnz30AMU8/g9aPc501j2oXIa+qvWwPNPFLz2Qp1Y9QFmMPpJ9k71IO4S+HhadvmXIlr7VHFa+QOHsPHTM/z5gY7U+t12qPfDOPTwwO7y7iA1KvYqsdz7w7yA8iAQsvg==',
  v4f: 'e8NwvPQmSb5g2XA7TkcdvnK+h72+EKc80MNvvRRvozwhIaY9Ei/tPVowSz7mCpy9apkEvnhCgD1qkTO9UPYaPhRGIT0WiaI8slKQvEVFmLwIU2g9YgAdvs5qJr74WCK+F+6zvdeFBL7ogZC86EMHvrn2Bz0Lsye+2/d5vUPMtT2w+Mk8CEbzO5zfXb2eIO09rYWXPdrrGr0BmiK+CONbPFIUCr6gyMq9IwFivc41S74V3VA9TiPAvmSjtz1bJa49jBFKPehGw7zFPgg+LjQMPtjhFT1RsUa+9lMWvUfZ272QjyI8qES8vWyaAD18PZi8VkS1PiYpZr40IZ29TDWJvelM/71xDjg+CQnFvbB0Ezv4qY29X+jFvWWGD76qMd885EIBvdJfhr0Qyss8IPm/u9DiuzvMtZQ8DiRmvTxx4z0AsIa9sDUSPPhSMDzSZTQ+3jhAPSam0z10elc9+ESBve6DBD5Qwf89i0eAvnI5K70Epoi+w5D/ve72DLy0z588dROkvZRU+b35B+29pMkHvqb8fL2cTZe9cYglPZuyJz0UYUU9mEQ0PQxZZz7EEmM8/sAvvqxwFb7j1Qs+mm6RvVwXFj66GQg9otpWPeG14r1qbFw9eKHVPKD36rxgeUA7x2yPvXgKe72+DES+KP3QO6w7AT6Vpdw9Mc2xvQle0L2WsJE9ilofvvxDFz7Ainw9bMrRvYqiwj38e5K+JepRPlpvAz7JQV89y9/MPZp75D1Dggu94AEyPAjC/TyVDFc+DbLXvRnFC76okPC8Pn1LPvqLRD626yC+2iy2vgmXZ70TqE2+KHravBQtPr0fkha+QOWcOg+dDb4MJYk9Pk7WPCAASjtonu09Ph3xvdpBKD6wHxw8gGw3vhTG1b24Mt29WSBpvhADQz7275m+PV9YvpgKG77WTui9o3qQvER65L1h4yy+HnkPvVm38j7Zt1A+7IG1vLw8fj2URLc9ybUOvZsxAz8iyQO+rm68PlTJjTx2fA8+II0MvElkLT0457G9TLhePeQ9hzxi7K++vAesvQbMq73i8rq8T76fvjPFYD4WPJM8gqliveO73b021Ke+0FkAvEdrbj5fleQ9yjC4PexSST4WW1i+vpBBvoSJrj5FpKI9PD0DPRHO6b2+4f09o1M0PlI1bj3NwMm+cEmevgzqZr6KKeq+tscrPgCkvboA8Ki+nDJ5PVFipL24Ceg8cJF3PUIDVj24bTS9rQYTPu31ir2mLwi+OKdBPuL4cT2Zud29E3yEPXKDFD3Awky8dTMIPvMqNr7gUr+7Yrk8vbbyHL3IkYW8uH2RPGLp1j7udwM+/osoPtTB/r0gIIS7YIt4vOrgbz6c3Um+0vc/vg==',
  v5m: 'lMiQvT7lK76y9Jo84A3lveBPrb1C2zQ+TJU/vVj37DxHpjg9ZAMtPvBSmD0YqeI9iZpMvZQ/mzx0A9M8y3hmPY/a0DwKffs8TlmOveq1a716mXk9wnPivZpLmr3mwKa8kKa9O0w/PL2g69U940vSvfjKoT0KkfW9AIRvuQDqgTpwvpc7YvSTPNeIl70I87I9eiPGPVLDhL2QliK8BDd8PRoUr7ycQjS+PEhkvU6tIb7+58G8mjMZv/pao70+SB494NS7O0JPwj32qZU99DMCPuitZTzqVK+9beAVvjKKFr5xHcs9uEs2vuSBhj2Yq+29qgSyPnI2Fb5CmxS+y5iLvZ4Qxr39i04+8hg2PriIaDyUHaK7MK/LO0pas7yisNs89s5QvR1pAr1g0HM8tnSJvXbSlL1hNxg+Cpn/vfzEtj2wsak8ALrKuswF5byopKo94adNPZXL+z1x05Y8NKPZvR7HtT0abyI+3jOHvnFXpL1uu9a9/BWKvUqKFz7Abo26UB/dPAhr+LywUTK+vFdKvrAiOL04enE9zbIXPmTWsL05qQi95A+vPYyjSz74Ngg+WIsTvucEd75rHjk9ULv0vQqwgT6wIMo9CgcIvbDYNb5wXEC9CLvIvPjDEDwtnA49Lgg4vViB7r2myL69Alb/vFmPxD1seR09KBAHvPfPXr2oG/i9EQbQvXS8IT776H0+1OqkvCA3uz6Qv7e9yLnPvLjhNz70sM49el0LPQK7gz1qR6U8VAi/PdhWCT3ix1I+I68gvpBRfzy4kOS70aaivFkIiT3C6LO+khHFvbS78j5gh8693nJAPnyPbT7dI0O+KgJEvio8Lr2Qu6i7u6Q0vdLT3T0IbMC9WC+Avhg6gzwg5iq+fNQGvhRcJT0M/rk++9epvf4Opb4AWqO+F2tSvqBa3jtNYNm+HjtPvqwJRb1S1N2+tDuNvIhmRD66ZkA+3+o8PuBgF70EaPC9aE/kvC7HNT9+Inm+gaWRPolcLr78UFM+QG1SvqsiCr5oxTM9UEI1vJfvrb1Io+C9clnKPaaToj2fQQE+LJOpPQCgs7k5aQC9cGKwvTgAwbykgIW+7GH0vM5n0D5p2Ge9vr+nPbx5oD5y8vW9RGWgPI48KD4JzcM9xBIIPtVd7T0Y+389cGuvvGpfNj4AEuM9OFLevJc8pT7Q6We+bLLHPSD3kD3BToy+tNAAPfFUiL6A2Hm8xmIOPqmyiD6g+sa8mdoKvkQfHL7OXhU9UUqCPqV4Nj0Oat69XHxkvqupdD5H88e9Rj/CPm+XAT6rvhi+bGtyvpUMmb7X0wK+/Ps+vdDrnz4w4808pZwxPdQraT381Vw9yA59vCjcfz5Awpe6An6PvQ==',
  v5f: 'BJ0XPQzKX77nJ+I9IulovvToGDyw+Ss8wI9lu+jZ7jxeuuE9dwJ4Pshs2z2i9qw8as+7vaSULz2YpTw8ZdcJPrRPZD54e6Q9tKWzPVhJiL00U7c8Jmtdvfp/H71I3Ym994EyPZZ0Qr4u4dY8A3TGvYIYdz2w6nm+wRLrvcCfV7qgLFc9nntDPSg6VbwMKYQ+jM3lPD8bQr1MKbe9Xh9dvA/rmr3AQ928z3EUvoZDNb3d9xu9x4eJvkDDIDxAOjc+8h/YPcQXfj3C4bI8kLmYO8mAET1Yy/y9TiUovfO7sr0Q6XE9Bn3AvRT6h7xpFYq9PRyNPskqwb3cO5+9GNoWvijrfbzkxqs+8RDePXgss7xsgR28EDY7PRdkFL4yxwK+1ruEvUA03zu4Qqm9qqhTPQCp9Ltqjyg+6rYVvjcNuD35Rw++2FZnPIxeCj7JTA8+mwLcPYtqtz1JKt486xeGvaJFIT5y6Vk+yvvZvRCBgbxvt+692AihPAAbhzg2T209dgJ9vfSkF778kzm+4VWhvRATS7u9isG8TJHdPbuY9jx45MA9cIxFPSL/lj4oI7U9y0AXvmBAE7y+5j0+Bo2RPb0bDT7IsyA8PMMPvWA9hL27awE+bI4KvRCwqjuA0LC9OQrevcqV1b2YqNW9YCigPbx7Pz78KMk8rPvavAAuPTvn7kI+XmFlvjz8hz7Hjp+9uuAHvqwCED2QlxA+8mWjPpyDXD6i5yo90iwsPrDpIj42BAM+aQZzvZzeeD04eWg+QechPg7FPT1K/gk/JCbGvf5GYD4UpQy+y7Givezbg70+aBg+sDpkvMC3BDycQBG++/OPPlElH75jafe9mYsfPlaqX76GJsa9KHG/vsTn/D3s9DQ+wPauvZQiybyMVQQ+6TH5vf5sgr6CNqa+IqEMvWzsgb6cMtS925aRvDCfN76EA9c+MEyqPRwJkD42xEY+o2Gsvbhbgz6Awl46v6QwvQ+SHT8TPpm9E7rFPuNJR74y9Y4+PoZlvYSFFr5ntNS9MpfBvVPLpz4qjJw+INswu6I1+L02+Lo9kAsVOxRNxL3qEAK+ssJGPWn3P76U1Kq+NK7zvfXvAD/iIk49dNUhPQ0+mT48k7m9ZIcnviShRD0y78w9YBDTPR8i4L1IdF4+8O0BvOxtiD4gzIW9iOZsvjKClr58N6C+AtsTvvtFB77Y3gu/1BukvTZhVL4aL7U9kF5AuzFns71kFau9nY8mPdINjD0qFnG9Iq1tPgD5FLzcpAo9/jwCvmERcD606KY9nLqYPsK5B74A+EU6waOvvfBbKD5PGk++0UlePmI8/j4wCnk8bpKCvAG85r1Puwg+WI1ivMrzIj6UQNc9fPdtvg=='
};
export async function speak(text, { speaker = 'v2f', pace = 1 } = {}) {
  const { ort, session } = await load();
  const said = (sounds(text).match(/[\p{L}\p{M}ˈˌː]+|[^\s]/gu) || []).join(' ').slice(0, 480); // the model reads marks as words of their own
  const ids = [0, ...[...said].map(c => IDS.get(c)).filter(i => i !== undefined), 0]; if (ids.length < 4) return null;
  const style = new Float32Array(Uint8Array.from(atob(STYLES[speaker]), c => c.charCodeAt(0)).buffer);
  const out = await session.run({ input_ids: new ort.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, ids.length]), style: new ort.Tensor('float32', style, [1, 256]), speed: new ort.Tensor('float32', Float32Array.from([pace]), [1]) });
  return trimmed(out[session.outputNames[0]].data);
}
function trimmed(d) { // the model leaves silence, and sometimes a click, at both ends
  const step = 240, loud = i => { let s = 0; for (let k = i; k < i + step; k++) s += d[k] * d[k]; return Math.sqrt(s / step) > .012; };
  let a = 0, b = d.length - step; while (a < b && !(loud(a) && loud(a + step) && loud(a + 2 * step))) a += step; while (b > a && !(loud(b) && loud(b - step) && loud(b - 2 * step))) b -= step;
  const out = Float32Array.from(d.subarray(Math.max(0, a - 720), Math.min(d.length, b + 2400)));
  for (let i = 0; i < 480 && i < out.length; i++) { out[i] *= i / 480; out[out.length - 1 - i] *= i / 480; }
  return out;
}
