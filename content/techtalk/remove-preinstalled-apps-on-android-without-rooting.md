---
title: Remove preinstalled apps on Android without rooting
summary: Not many people know you can remove the preinstalled apps on Xiaomi, Samsung, Vivo or Oppo phones without rooting.
date: 2026-12-14
time: 12:51
category: Tips and how-to
status: published
format: post
facebook: https://www.facebook.com/1833525682114158/posts/1836576628475730
---
Not many people know you can remove the preinstalled apps on Xiaomi, Samsung, Vivo or Oppo phones without rooting.
Open Developer options and turn on USB debugging (or Wireless debugging on Android 11 and newer).
On your PC download Google's official SDK Platform-Tools, connect the phone, run adb devices and tap Allow on the phone screen.
Find the app's package name with adb shell pm list packages facebook (change facebook to any keyword).
Then remove it with adb shell pm uninstall -k --user 0 com.package.name
It only removes the app for your user, so no root and no bootloader unlocking needed.
Which preinstalled app on your phone would you remove first?

## More details

Changed your mind about an app? Connect again and run adb shell cmd package install-existing com.package.name and it comes back, because the app was never really deleted from the system partition.

A factory reset also brings back every app you removed this way, so nothing here is permanent.

Remove one app at a time and use the phone for a bit before doing the next one. Never touch core packages like the launcher, SystemUI or Google Play services, or the phone can get stuck in a bootloop.
