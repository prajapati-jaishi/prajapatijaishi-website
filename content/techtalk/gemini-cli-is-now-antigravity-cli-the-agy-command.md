---
title: Gemini CLI is now Antigravity CLI: the agy command
summary: Still typing gemini in your terminal? For free accounts Google retired Gemini CLI back on 18 June and replaced it with Antigravity CLI. The command is now agy.
date: 2026-12-29
time: 12:52
category: AI
status: published
format: post
image: /img/techtalk/gemini-cli-is-now-antigravity-cli-the-agy-command.jpg
image_alt: Text card: Gemini CLI moved, to Antigravity CLI, agy -p "prompt", TECH TALK
facebook: https://www.facebook.com/1833525682114158/posts/1855155423284517
---
Still typing gemini in your terminal? For free accounts Google retired Gemini CLI back on 18 June and replaced it with Antigravity CLI. The command is now agy.
On Windows install it with winget install Google.AntigravityCLI, then run agy inside your project folder.
No need to set everything up again. Type /migrate-agent-settings and it pulls your MCP servers, custom commands and instruction files over from Gemini CLI. Your old GEMINI.md still works, but Google suggests renaming it to AGENTS.md.
The best part for automation is agy -p "your prompt". It runs one prompt without opening the chat screen and just prints the answer, so you can drop it inside a script. Add --output-format json if another program needs to read the result.
Two slash commands worth knowing. /btw asks a side question while the agent keeps working, and /grill-me makes it interview you one question at a time before it starts the job.
Still on Gemini CLI, or already moved?

## More details

Mac or Linux? Use the install script from antigravity.google instead of winget, then check it worked with agy --version. Later updates are just agy update.

Press Shift + Tab to switch modes, for example plan mode, where it researches and writes a plan before editing anything. If it goes the wrong way, /rewind rolls the conversation back to an earlier message.

Careful with --dangerously-skip-permissions. It approves every action the agent wants without asking, so only use it in a throwaway folder or together with --sandbox. And to see how much model quota you have left without opening the chat, run agy usage.
