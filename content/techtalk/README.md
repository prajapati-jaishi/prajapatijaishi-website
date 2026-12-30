# TechTalk articles

Each article is one file here, named like `ai-in-banking.md` (small letters, numbers and dashes). The name becomes its address:
`https://prajapatijaishi.com.np/techhub/techtalk/ai-in-banking/`.

```
---
title: The headline, up to 110 characters
summary: The short Facebook-style text shown in the feed and in share previews, up to 300 characters.
date: 2026-12-29
updated: 2027-01-05            (optional, when you change a published article)
category: AI                   (one of: AI, Tips and how-to, Nepal, Security and privacy, Phones and gadgets, Tech news, Crypto)
status: draft                  (draft stays off the website; published goes live)
image: /img/techtalk/ai-in-banking.jpg   (optional; without it, img/techtalk/<name>.jpg is used if it exists)
image_alt: What the picture shows, for screen readers
facebook: https://www.facebook.com/...   (optional: the Facebook post, so readers can join the talk there)
read_more:
  - Source title | https://link-to-the-source
  - Another source | https://another-link
---
The article, in plain words.

## A heading

A paragraph with **bold**, *italics*, `code` and [a link](https://example.org).

- a list
- of points

> A tip or a note

![What the picture shows](/img/techtalk/a-picture.jpg)
```

## Publish an article

1. Write the file with `status: draft` and look at it:
   `node scripts/techtalk.mjs --drafts --out /tmp/techtalk-preview`
2. With no photo of your own, make the share picture: `python3 scripts/techtalk-card.py ai-in-banking`
   (1200 × 630, the size Facebook and WhatsApp show best).
3. Once it is approved, set `status: published` and run `node scripts/techtalk.mjs`. This writes the article page, the
   feed (5 posts a page, with page numbers), one page per category under `techhub/techtalk/topic/`, `techhub/techtalk/feed.xml`, the TechTalk lines in `sitemap.xml` and the newest five in the Tech Hub side menu.
4. Commit everything. The tests run `node scripts/techtalk.mjs --check` and fail if a page was not rebuilt.

Pages in `techhub/techtalk/` are written by the script, so change the article file here instead of the page.

The categories, and the line that describes each one, are at the top of `scripts/techtalk.mjs`. Add a new one there first.

## The daily article from the TECH TALK Facebook run

Once a day the scheduled TECH TALK run turns one of its Facebook posts into an article here, before it posts to Facebook.
It writes a small JSON file and runs one command, which adds the article, draws its share picture, rebuilds the pages,
runs the TechTalk tests and pushes to `main`. GitHub Pages puts it live about a minute later.

```
bash scripts/techtalk-publish.sh article.json
```

```json
{"slug": "run-gemma-offline-with-ollama", "title": "Run Gemma offline with Ollama", "category": "AI",
 "text": "The Facebook post, with its line breaks", "comment": "The first comment (optional)",
 "image_alt": "What the share picture says (optional)"}
```

The last line it prints is the article's address. It never overwrites an article: a slug that is already used stops it,
and nothing is pushed when any step fails. To add the Facebook post's address later:
`node scripts/techtalk-add.mjs --facebook <slug> https://www.facebook.com/...`, then `node scripts/techtalk.mjs`, commit and push.
