// The three sections' line drawings, on the home page cards and beside each section's own title. Decoration only: the text carries the meaning.
import { terrain, cabinet, turntable } from './vendor/hairline.mjs';
const figures = { terrain, cabinet, turntable };
for (const box of document.querySelectorAll('[data-figure]')) {
  figures[box.dataset.figure](box, { theme: 'dark' });
  // The drawings can take keyboard focus by themselves; inside a link that would be a second, empty stop.
  for (const el of [box, ...box.querySelectorAll('[tabindex]')]) el.removeAttribute('tabindex');
}
