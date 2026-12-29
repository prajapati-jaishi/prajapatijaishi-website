---
title: Buzz: free offline transcription and subtitles on your PC
summary: Recorded a one hour meeting or class and now need it typed out? There's a free open source app called Buzz that does it fully offline on your own PC.
date: 2026-12-25
time: 12:51
category: AI
status: published
format: post
image: /img/techtalk/buzz-free-offline-transcription-and-subtitles-on-your-pc.jpg
image_alt: Text card: Offline transcription, Free with Buzz, Audio to subtitles, TECH TALK
facebook: https://www.facebook.com/1833525682114158/posts/1850489387084454
---
Recorded a one hour meeting or class and now need it typed out? There's a free open source app called Buzz that does it fully offline on your own PC.
It runs OpenAI's Whisper model locally, so your audio never gets uploaded anywhere. Works on Windows, Mac and Linux.
Drop in an audio or video file, or even paste a YouTube link, then export as TXT or as SRT/VTT subtitles ready for your videos.
The power user part is the command line. buzz add --task translate --model-type whispercpp --model-size small --srt interview.mp3 gives you English subtitles from audio in another language.
It also has a watch folder, so any new recording you drop in there gets transcribed by itself.
What would you transcribe first, meetings, lectures or YouTube videos?

## More details

Whisper understands Nepali too, add -l ne to the command or pick Nepali in the app. Accuracy depends a lot on model size, tiny is fast but makes more mistakes, medium or large does much better if your PC can handle it.

Windows shows a warning when you install because the app isn't signed. Click More info and then Run anyway. On Mac the newest versions need an Apple silicon Mac, the last one for Intel Macs is 1.4.5.

No Nvidia card? The Whisper.cpp option can still use most GPUs through Vulkan, even the integrated graphics in normal laptops. And for interviews there's speaker identification, so the transcript shows who said what.
