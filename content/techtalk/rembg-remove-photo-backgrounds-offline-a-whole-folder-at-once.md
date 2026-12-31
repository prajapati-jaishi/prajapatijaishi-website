---
title: rembg: remove photo backgrounds offline, a whole folder at once
summary: Still uploading photos to some website one at a time just to cut out the background? A free open source tool called rembg does it on your own PC, and it can clear a whole folder in one go.
date: 2026-12-31
time: 01:37
category: AI
status: published
format: post
image: /img/techtalk/rembg-remove-photo-backgrounds-offline-a-whole-folder-at-once.jpg
image_alt: Text card: Erase backgrounds, rembg p in out, Free and offline, TECH TALK
facebook: https://www.facebook.com/1833525682114158/posts/1857086336424759
---
Still uploading photos to some website one at a time just to cut out the background? A free open source tool called rembg does it on your own PC, and it can clear a whole folder in one go.
It's MIT licensed and runs on Windows, Mac and Linux with Python 3.11 to 3.13. Install it with pip install "rembg[cpu,cli]"
One photo: rembg i photo.jpg photo.png. A whole folder: rembg p input output. Add -w and it keeps watching that folder, so every new photo you drop in gets cut out by itself.
The AI models download once on first use, after that it all runs offline and your photos never leave the computer.
Pick the model for the job with -m. birefnet-portrait is made for people, isnet-anime for drawn characters, and u2net is smaller and faster on old laptops.
Seeing a green or blue rim around hair? Add -dc and it cleans up that colour fringe.
What would you run through it first, product shots or profile pictures?
There's an AI tip or tool here every afternoon, give us a follow if you want tomorrow's.

## More details

Selling stuff online? Read this first. The default model, bria-rmbg, is about 1 GB and its license needs a paid agreement with BRIA for commercial use. For shop photos pass a different model with -m and check that model's own license.

Prefer clicking to typing? Run rembg s --port 7000 and open localhost:7000 in your browser, you get a simple upload page running on your own PC.

Got an NVIDIA card? Install "rembg[gpu,cli]" instead and the bigger models run a lot faster.
