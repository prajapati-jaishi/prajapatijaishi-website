---
title: Keep GitHub-only Android apps updated with Obtainium
summary: Some of the best Android apps never reach the Play Store, the developers only post new versions on GitHub. And since those apps can't update themselves, most people stay stuck on an old version for months.
date: 2026-12-27
time: 16:51
category: Tips and how-to
status: published
format: post
facebook: https://www.facebook.com/1833525682114158/posts/1852991220167604
---
Some of the best Android apps never reach the Play Store, the developers only post new versions on GitHub. And since those apps can't update themselves, most people stay stuck on an old version for months.
Obtainium fixes that. It's a free open source app (get it from its GitHub releases page, F-Droid or IzzyOnDroid) that installs and updates apps straight from where the developer publishes them.
Tap Add App, paste the project's link, like a GitHub repo, and it tracks every new release and notifies you. It also works with GitLab, Codeberg, F-Droid repos, Samsung Galaxy Store and even a direct APK link.
In Settings, Updates you can choose how often it checks, allow updates only on Wi-Fi or while charging, and with Shizuku it can install updates silently in the background.
Changing phones? Settings, Import/Export saves your whole tracked app list to one file, so the new phone is ready in minutes.
Which app are you still updating by hand?

## More details

Not sure which link to paste for an app? The Add App page links to apps.obtainium.imranr.dev, which has ready made setups shared by other users, so popular apps can be added in one tap.

Before trusting any APK, open the app in Obtainium and check its signing certificate hash in the app details (long press to copy it), then compare it with what the developer publishes. Settings, Updates also has a Verified Apps option that checks APKs before they install.

Heads up for later: Google's new developer verification has required apps to be registered on certified phones in Brazil, Indonesia, Singapore and Thailand since 30 September, and Google says it goes global in 2027. Apps from unverified developers will still install through ADB or Google's new advanced flow, so keep your USB debugging setup handy.
