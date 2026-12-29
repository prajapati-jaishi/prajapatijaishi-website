---
title: Stop one app draining your Android battery with ADB
summary: Got one app that keeps draining battery even though you barely open it? Android has a switch for that, it's just hidden behind ADB.
date: 2026-12-22
time: 16:51
category: Tips and how-to
status: published
format: post
facebook: https://www.facebook.com/1833525682114158/posts/1846829017450491
---
Got one app that keeps draining battery even though you barely open it? Android has a switch for that, it's just hidden behind ADB.
Connect the phone to your PC with USB debugging on, same setup as the debloat trick from last week.
Find the app's package name with adb shell pm list packages and a keyword, for example adb shell pm list packages shop
Then run adb shell cmd appops set com.package.name RUN_ANY_IN_BACKGROUND ignore
Now that app can't keep running in the background, it only does its thing when you actually open it. Nothing gets uninstalled and your data stays.
Curious how Android already ranks your apps? adb shell am get-standby-bucket shows every app's bucket, from active down to rare and restricted.
Which app on your phone would you lock down first?

## More details

To undo it, run the same command but end it with allow instead of ignore, like adb shell cmd appops set com.package.name RUN_ANY_IN_BACKGROUND allow and the app goes back to normal.

Don't do this to WhatsApp, Messenger, your banking or wallet app, or your alarm app. Their notifications and OTPs can arrive late, or only show up once you open the app.

Android already does a softer version of this by itself. Since Android 13, an app you don't open for 8 days can be moved to the restricted bucket, where its background jobs run only once a day in a 10 minute window and it can set just one alarm per day. On Android 12 that took 45 days.
