---
title: LLM: use ChatGPT, Claude and Gemini from your terminal
summary: Most people only use ChatGPT or Claude in the browser, but there's a free open source tool called LLM that puts all of them inside your terminal.
date: 2026-12-23
time: 12:51
category: AI
status: published
format: post
image: /img/techtalk/llm-use-chatgpt-claude-and-gemini-from-your-terminal.jpg
image_alt: Text card: AI in your terminal, pip install llm, cat file | llm -s, TECH TALK
facebook: https://www.facebook.com/1833525682114158/posts/1848013453998714
---
Most people only use ChatGPT or Claude in the browser, but there's a free open source tool called LLM that puts all of them inside your terminal.
Install it with pip install llm, then run llm keys set openai and paste your API key. Claude, Gemini and local Ollama models work too through plugins.
The useful part is piping. cat report.txt | llm -s "Summarize this in 5 points" sends the whole file straight to the model, no copy paste.
Every prompt and answer gets saved in a SQLite database on your PC, so llm logs -q 'invoice' finds that answer you got weeks ago.
Don't want one saved? Just add -n to that command.
What would you pipe into it first, logs, code or Excel exports?

## More details

Gemini and Claude need their plugins first. Run llm install llm-gemini then llm keys set gemini, or llm install llm-anthropic then llm keys set anthropic, and after that choose the model with -m.

Already running LM Studio? You can point LLM at its local server without an API key, like uvx llm openai endpoint http://localhost:1234/v1 -m followed by the model name, and add --chat to keep talking to it.

Run llm logs path to see where your history is stored, and llm logs off if you'd rather nothing gets saved by default (llm logs on brings it back). Just remember anything sent to OpenAI, Gemini or Claude still leaves your computer, only local models stay fully offline.
