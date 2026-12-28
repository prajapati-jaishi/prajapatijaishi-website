// Line drawings on the three home page cards. Decoration only: the card's own link and text carry the meaning.
import { terrain, cabinet, turntable } from './vendor/hairline.mjs';
const figures = { terrain, cabinet, turntable };
for (const box of document.querySelectorAll('.discover-figure')) {
  figures[box.dataset.figure](box, { theme: 'dark' });
  // The drawings can take keyboard focus by themselves; inside a link that would be a second, empty stop.
  for (const el of [box, ...box.querySelectorAll('[tabindex]')]) el.removeAttribute('tabindex');
}
