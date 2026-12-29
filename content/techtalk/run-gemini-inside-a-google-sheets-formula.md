---
title: Run Gemini inside a Google Sheets formula
summary: Got a sheet with 500 rows of customer comments and no time to read them? Google Sheets can now run Gemini inside a normal formula.
date: 2026-12-24
time: 12:51
category: AI
status: published
format: post
image: /img/techtalk/run-gemini-inside-a-google-sheets-formula.jpg
image_alt: Text card: AI in every cell, =AI("prompt", A2), in Google Sheets, TECH TALK
facebook: https://www.facebook.com/1833525682114158/posts/1849232763876783
---
Got a sheet with 500 rows of customer comments and no time to read them? Google Sheets can now run Gemini inside a normal formula.
In any cell type =AI("Is this feedback positive, negative or neutral? One word", A2) then click Generate and insert.
The second part, A2, is the key. It tells the AI which cell to read, so you can drag the formula down and every row gets its own answer.
=Gemini() works the same way, and the AI function can also pull fresh info from Google Search for things like company details.
One catch, it doesn't recalculate by itself. When the source cell changes you have to hit Refresh and insert again.
What would you clean up first with this, sales leads, survey answers or product lists?

## More details

You need an eligible Google Workspace or Google AI plan for this, so on a plain free Gmail account it may show "AI function not available". Your language setting or a work admin can also block it.

You can't put it inside another formula, so something like =IF(AI(...)) won't work. Run the AI in its own column, then build your IF on that column.

There are short term and daily generation limits. If Generate gets greyed out, Google says to wait 24 hours and try again, so test your prompt on 5 rows before running it on the whole sheet.
