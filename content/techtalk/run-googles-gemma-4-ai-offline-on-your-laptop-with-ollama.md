---
title: Run Google's Gemma 4 AI offline on your laptop with Ollama
summary: You can run a proper Google AI model on your own laptop with no internet and no subscription.
date: 2026-12-22
time: 12:51
category: AI
status: published
format: post
image: /img/techtalk/run-googles-gemma-4-ai-offline-on-your-laptop-with-ollama.jpg
image_alt: Text card: Offline AI for free, ollama run gemma4:e4b, TECH TALK
facebook: https://www.facebook.com/1833525682114158/posts/1846566514143408
---
You can run a proper Google AI model on your own laptop with no internet and no subscription.
It's called Gemma 4, Google DeepMind's open model, and the easiest way to run it is a free app called Ollama.
Install Ollama from ollama.com, open Terminal or Command Prompt and type ollama run gemma4:e4b
The first time it downloads the model (around 6.6 to 9.5GB), after that you can chat with it fully offline.
It reads images too and remembers up to 128K tokens of context, so you can paste in a long document and ask questions about it.
Nothing you type leaves your computer, which matters for office files you shouldn't upload anywhere.
What would you use a private offline AI for?

## More details

Which size to pick depends on your PC. gemma4:e2b is the smallest (about 4.6 to 7.5GB), e4b is the default, and if you have a strong GPU or a Mac with lots of memory, gemma4:26b is a mixture of experts model that only uses about 3.8B parameters at a time, with a 256K context window.

Ollama also runs a local server at localhost:11434 with an OpenAI compatible API, so scripts and apps written for ChatGPT can often be pointed at your own model by just changing the base URL.

To see what you've downloaded type ollama list, and to free up disk space later use ollama rm gemma4:e4b. Models are big, so check your free space before pulling the larger ones.
