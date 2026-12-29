---
title: Fabric: get the key points of any YouTube video in your terminal
summary: Watching a 2 hour YouTube podcast just for the 5 useful points in it? There's a free open source tool called Fabric that does the watching for you, right in your terminal.
date: 2026-12-28
time: 12:51
category: AI
status: published
format: post
image: /img/techtalk/fabric-get-the-key-points-of-any-youtube-video-in-your-terminal.jpg
image_alt: Text card: AI on any YouTube, fabric -y URL, -p extract_wisdom, TECH TALK
facebook: https://www.facebook.com/1833525682114158/posts/1853968316736561
---
Watching a 2 hour YouTube podcast just for the 5 useful points in it? There's a free open source tool called Fabric that does the watching for you, right in your terminal.
On Windows install it with winget install danielmiessler.Fabric (on Mac, brew install fabric-ai), then run fabric --setup once to add your AI key. Ollama and LM Studio work too if you want it fully local.
Now run fabric -y "YouTube link" -p extract_wisdom and it pulls the transcript and gives you the main ideas, best quotes, habits and recommendations from the video.
The real trick is the patterns. Each one is a carefully written prompt for one job, and fabric -l lists all of them. Swap extract_wisdom for summarize, or analyze_claims to check if what someone says actually holds up.
Add -o notes.md and the result gets saved as a file, handy if you keep notes in Obsidian.
Which video would you run through it first?

## More details

Small catch on Mac and Arch Linux, the Homebrew and AUR packages install the command as fabric-ai. Either type fabric-ai, or add alias fabric='fabric-ai' to your shell file.

You can make your own patterns too. Run fabric --setup, pick Custom Patterns from the Tools menu and choose a folder. Inside it make a subfolder with a system.md file holding your prompt, and it shows up in fabric -l like the built-in ones. Updating Fabric never overwrites them.

Bonus for power users, fabric --serve starts a REST API on port 8080, and fabric --serve --serveOllama makes it act like an Ollama server, so any app that talks to Ollama can use your patterns as if they were models.
