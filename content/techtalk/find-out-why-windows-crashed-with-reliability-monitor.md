---
title: Find out why Windows crashed with Reliability Monitor
summary: PC freezing, restarting on its own or apps crashing and you have no clue why? Windows has been quietly keeping a diary of every crash, for up to a year.
date: 2026-12-30
time: 08:37
category: Tips and how-to
status: published
format: post
image: /img/techtalk/find-out-why-windows-crashed-with-reliability-monitor.jpg
image_alt: Text card: Why did it crash?, perfmon /rel, Built into Windows, TECH TALK
facebook: https://www.facebook.com/1833525682114158/posts/1856171336516259
---
PC freezing, restarting on its own or apps crashing and you have no clue why? Windows has been quietly keeping a diary of every crash, for up to a year.
Press Win + R, type perfmon /rel and hit Enter. That opens Reliability Monitor, built into Windows 10 and 11, nothing to install.
You get a timeline where every day has a stability score from 1 to 10, with rows for app failures, Windows failures, warnings, and the updates that got installed.
The real trick is finding the day the score suddenly dropped and checking what got installed right before it. An update sitting just before a run of crashes is very often your answer.
Click any crash and choose View technical details. It shows the faulting module, the exact file that broke, which is far more useful to search than "app stopped working".
Taking it to a repair shop? Click Save reliability history at the bottom and give them that file.
What's the weirdest crash your PC keeps throwing at you?
Windows tricks like this land here every few days, follow so the next one shows up in your feed.

## More details

No Win + R handy? Search "reliab" in the Start menu and click View reliability history, or go Control Panel, Security and Maintenance, expand Maintenance, View reliability history.

Want every problem in one list instead of the graph? Click View all problem reports at the bottom, it lists them all at once, newest first.

The red circle with a white X marks a critical event. A single one now and then is normal, it's a cluster of them on the same days that tells you something changed.
