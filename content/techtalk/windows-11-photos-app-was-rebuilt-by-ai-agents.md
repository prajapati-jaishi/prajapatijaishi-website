---
title: Windows 11 Photos app was rebuilt by AI agents
summary: If you opened the Photos app on Windows 11 lately, the Gallery you scrolled through was mostly written by AI agents, not people.
date: 2026-12-28
time: 07:51
category: AI
status: published
format: post
image: /img/techtalk/windows-11-photos-app-was-rebuilt-by-ai-agents.jpg
image_alt: Text card: Windows 11 Photos, rebuilt by AI agents, 1,021 commits, TECH TALK
facebook: https://www.facebook.com/1833525682114158/posts/1853726813427378
---
If you opened the Photos app on Windows 11 lately, the Gallery you scrolled through was mostly written by AI agents, not people.
Microsoft's Jeff Teper said on X on 23 December that his OneDrive team rewrote Photos from scratch with 1,021 commits in 5 weeks, and it now ships as the default on hundreds of millions of Windows 11 PCs.
They started with Anthropic's Claude Code, then moved to GitHub Copilot in May using both Anthropic and OpenAI models. Microsoft later clarified that the 1,021 commits were for the prototype.
The same team now uses agents across OneDrive and SharePoint to find bugs, write fixes and test them, but a human still has to approve every change before it ships.
Microsoft hasn't said what share of OneDrive or SharePoint code is AI written.
Does it bother you that apps on your PC are now built this way, or only the result matters?

## More details

Fun detail from Windows Latest's own testing. The new Gallery is actually a web app running inside WebView2, and it uses WebGL to draw your photos. When you edit a local photo, it hands you over to the native Photo Viewer app instead.

The agents even built their own test that scrolls through about 47,000 photos and counts how many thumbnails never load, because smooth scrolling means nothing if you're just seeing grey boxes.

It's not all perfect though. In a test Microsoft shared in September, GitHub Copilot running Claude Sonnet 4.6 upgraded a SharePoint Framework project five times. Every run built and worked, yet it passed only 30 of 80 configuration checks. So checking AI written code is now the real bottleneck.
