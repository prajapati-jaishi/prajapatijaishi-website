---
title: Mistral admits a break-in at its Vibe AI assistant
summary: So Mistral, the French AI company, has now admitted someone broke into part of Vibe, its coding and office assistant, back in November.
date: 2026-12-29
time: 07:51
category: Security and privacy
status: published
format: post
image: /img/techtalk/mistral-admits-a-break-in-at-its-vibe-ai-assistant.jpg
image_alt: Text card: Mistral AI breach, Vibe sandboxes hit, Users told Dec 24, TECH TALK
facebook: https://www.facebook.com/1833525682114158/posts/1854920503308009
---
So Mistral, the French AI company, has now admitted someone broke into part of Vibe, its coding and office assistant, back in November.
An unidentified third party got into a limited number of Vibe sandboxes, the temporary cloud workspaces where the AI agent runs your tasks and writes code.
Only sandboxes created on 3 and 4 November and active during the attack could be reached. Mistral says it contained it within a few hours.
What may have been exposed is the scary part, source code from linked GitHub repos, files people uploaded, and the full content and history of their Vibe sessions.
Affected users only got an email on 24 December, about seven weeks later, and Mistral confirmed it to AFP on 27 December.
If you let an AI agent touch your code, do you give it real passwords and keys, or only test ones?

## More details

If you used Vibe Code or Vibe Work on 3 or 4 November, assume anything those tasks touched may have been seen. Change any API keys, tokens or passwords that were inside the sandbox, and check your GitHub account for commits or pull requests you don't recognise.

This matters more than a normal leak because Vibe Code Web gives each sandbox a GitHub token so the agent can read the repos you pick and push code in your name. Mistral says it revoked the stolen system credentials and shut down the affected sandboxes.

Mistral says anything shared with Vibe after 4 November was not exposed, and that an independent investigation was done with the relevant authorities. As of Monday it still had no public security advisory, only the customer email.
