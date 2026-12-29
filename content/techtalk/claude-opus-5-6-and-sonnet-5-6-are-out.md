---
title: Claude Opus 5.6 and Sonnet 5.6 are out
summary: So Anthropic just released Claude Opus 5.6 and Sonnet 5.6, and free Claude users now get the new Sonnet 5.6 by default.
date: 2026-12-23
time: 07:51
category: AI
status: published
format: post
image: /img/techtalk/claude-opus-5-6-and-sonnet-5-6-are-out.jpg
image_alt: Text card: Claude 5.6 is out, Sonnet 5.6 now free, Opus 5.6 same price, TECH TALK
facebook: https://www.facebook.com/1833525682114158/posts/1847761457357247
---
So Anthropic just released Claude Opus 5.6 and Sonnet 5.6, and free Claude users now get the new Sonnet 5.6 by default.
Opus 5.6 costs the same as Opus 5.5 on the API, $4 per million input tokens and $20 per million output, but it's much better at coding, reading charts and building 3D stuff.
One test I liked: both models had to solve a jigsaw puzzle by actually moving the mouse on a computer. Opus 5.6 finished all 5 runs in 13 to 17 minutes, the old Opus 5.5 didn't finish even one.
There's a catch though. Some requests in biology, cybersecurity, cryptography and LLM pretraining research get switched to an older model, and Anthropic itself says these filters are strict for now.
If you use Claude on the free plan, have you noticed any difference yet?

## More details

If you're on a paid Claude plan like Pro or Max, Anthropic is giving up to 2x usage limits from 21 December until 3 January for the holidays, so it's a good time to try Opus 5.6 on bigger tasks.

They also added something called Claude 3D Builds. You describe an object, Claude builds a 3D model, and you can refine it and export it to 3D print.

For developers, the model IDs are claude-opus-5-6 and claude-sonnet-5-6. Sonnet 5.6 is $2 input and $10 output per million tokens, half of Opus. Thinking is always on for both now, so a request that tries to turn it off returns an error. If you used Sonnet 5.5 without thinking, Anthropic suggests setting effort to Low instead.
