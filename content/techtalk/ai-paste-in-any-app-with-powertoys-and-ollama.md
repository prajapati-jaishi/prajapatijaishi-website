---
title: AI paste in any app with PowerToys and Ollama
summary: What if every time you paste, AI could rewrite or translate the text first, in any app? Microsoft's free PowerToys already does this with Advanced Paste.
date: 2026-12-26
time: 12:51
category: Tips and how-to
status: published
format: post
image: /img/techtalk/ai-paste-in-any-app-with-powertoys-and-ollama.jpg
image_alt: Text card: AI paste anywhere, Win + Shift + V, PowerToys + Ollama, TECH TALK
facebook: https://www.facebook.com/1833525682114158/posts/1851662456967147
---
What if every time you paste, AI could rewrite or translate the text first, in any app? Microsoft's free PowerToys already does this with Advanced Paste.
Install Ollama and pull a model first. Then open PowerToys Settings, go to Advanced Paste, turn on Paste with AI, and under Model providers click Add model and pick Ollama. Your text never leaves your PC.
Now copy any text, press Win + Shift + V and type what you want, like "make this a polite email" or "summarize in 3 lines".
The real power move is Custom actions. Save the prompts you use every day and give each one its own shortcut, so one key combo fixes a whole paragraph.
Small bonus, Ctrl + Win + Alt + V pastes plain text with all formatting removed, no AI needed.
Which prompt would you turn into a shortcut first?

## More details

If you use OpenAI, Google, Mistral or Azure instead of Ollama, you need an API key with credits in that account. If you see the error "API key quota exceeded", it means the account has no credits left.

On a Copilot+ PC with an NPU you can pick Phi Silica as the provider, an on-device model Windows downloads through Windows Update. Foundry Local also works as another local option.

There is a command line too. PowerToys.AdvancedPaste.CLI.exe transform --action image-to-text --input image.png --stdout pulls text out of a screenshot using Windows OCR, fully offline, and you can use it inside your own scripts.
