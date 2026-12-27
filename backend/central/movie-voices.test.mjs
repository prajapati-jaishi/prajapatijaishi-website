import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as english from '../../apps/movie-maker/english.mjs';
import { sounds as nepali } from '../../apps/movie-maker/nepali.mjs';

test('English lines become the sounds the voice model knows', async () => {
  english.useWords(await readFile(new URL('../../apps/movie-maker/english-words.txt', import.meta.url), 'utf8'));
  assert.equal(english.sounds('Hello, little robot!'), 'həlˈoʊ, lˈɪɾəl ɹˈoʊbˌɑːt!');
  assert.equal(english.sounds('25 goats'), 'twˈɛnti fˈaɪv ɡˈoʊts');
  assert.match(english.sounds('Prajwal, wait'), /^pɹˈɑːdʒwɑːl, wˈeɪt$/); // a name the dictionary does not have
});

test('Nepali lines become the sounds the voice model knows', () => {
  const said = nepali('मेरो कुकुर हरायो।');
  assert.doesNotMatch(said, /[\u0900-\u097f]/);
  assert.equal(said.split(' ').length, 3);
});
