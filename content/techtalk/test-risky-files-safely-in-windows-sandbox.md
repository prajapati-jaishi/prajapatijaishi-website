---
title: Test risky files safely in Windows Sandbox
summary: Before you run that cracked software or some random file someone sent you on Messenger, open it inside Windows Sandbox first.
date: 2026-12-24
time: 19:52
category: Security and privacy
status: published
format: post
image: /img/techtalk/test-risky-files-safely-in-windows-sandbox.jpg
image_alt: Text card: Open risky files, in Windows Sandbox, Close it, all gone, TECH TALK
facebook: https://www.facebook.com/1833525682114158/posts/1849627027170690
---
Before you run that cracked software or some random file someone sent you on Messenger, open it inside Windows Sandbox first.
It's a throwaway copy of Windows already built into Pro, Enterprise and Education. Search "Turn Windows features on or off", tick Windows Sandbox and restart.
The real trick is a config file. Make a text file called test.wsb, put <Configuration><Networking>Disable</Networking></Configuration> in it and double-click it. Now the sandbox has no internet, so nothing inside can send your data anywhere.
Add a MappedFolder block pointing to your Downloads folder with <ReadOnly>true</ReadOnly>, and you can open the file inside while it can't touch anything on your real PC.
Close the window and everything in there is deleted. Next launch is a clean Windows again.
What's the first file you'd test in it?

## More details

Windows Home doesn't have Sandbox. You also need virtualization turned on in BIOS, at least 4GB RAM (8GB is better) and 2 CPU cores. If you like commands, open PowerShell as admin and run Enable-WindowsOptionalFeature -FeatureName "Containers-DisposableClientVM" -All -Online

Keep in mind networking is ON by default when you open Sandbox from the Start menu. Only the .wsb file with Networking set to Disable cuts the internet, so always launch it that way for suspicious stuff.

A few limits: only one sandbox can run at a time, and on Windows 11 24H2 built-in apps like Notepad and Calculator don't open inside it. If an installer asks to restart, go ahead, since Windows 11 22H2 the sandbox keeps its data through a restart and only wipes when you close it.
