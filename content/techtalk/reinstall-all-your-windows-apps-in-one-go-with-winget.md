---
title: Reinstall all your Windows apps in one go with winget
summary: Formatting a laptop or buying a new one usually means a whole day of downloading Chrome, VLC, Zoom and everything else again, one by one.
date: 2026-12-16
time: 12:51
category: Tips and how-to
status: published
format: post
facebook: https://www.facebook.com/1833525682114158/posts/1839201821546544
---
Formatting a laptop or buying a new one usually means a whole day of downloading Chrome, VLC, Zoom and everything else again, one by one.
Windows actually has its own package manager called winget that does it in one go.
On the old PC open Terminal and type winget export -o apps.json, it saves a list of every installed app it recognises.
Copy that file to the new PC with a pendrive and run winget import -i apps.json, and it installs them one after another by itself.
Bonus, winget upgrade --all updates every app on the PC with one command, no visiting websites.
How many apps do you usually have to reinstall after formatting?

## More details

Type just winget upgrade first and it shows which apps have updates waiting, so you can check before running --all. Some apps don't report their version and get skipped, add --include-unknown if you want those updated too.

The export only includes apps winget can match to its sources. Anything it can't match shows a warning and is left out, so keep installers for very old or offline-only software separately.

apps.json is just a text file. Open it in Notepad and delete any app you don't want on the new PC, and add --ignore-unavailable to the import command so it doesn't stop on an app that isn't available.
