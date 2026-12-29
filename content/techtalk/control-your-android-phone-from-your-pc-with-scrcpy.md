---
title: Control your Android phone from your PC with scrcpy
summary: Phone charging across the room and you need to reply to something? A free tool called scrcpy puts your whole Android screen in a window on your PC, and you control it with your mouse and keyboard.
date: 2026-12-26
time: 16:51
category: Tips and how-to
status: published
format: post
facebook: https://www.facebook.com/1833525682114158/posts/1851846613615398
---
Phone charging across the room and you need to reply to something? A free tool called scrcpy puts your whole Android screen in a window on your PC, and you control it with your mouse and keyboard.
It's open source, needs no root, no account, and leaves nothing installed on the phone. Just turn on USB debugging and plug in the cable.
Run scrcpy -Sw and the phone's own screen goes off while you keep using it from the PC, and it won't sleep while it's plugged in.
Want one app on its own separate screen? scrcpy --new-display=1920x1080 --start-app=org.videolan.vlc opens VLC in a virtual display, apart from your normal phone screen.
On Android 12 or newer it can even record the phone camera straight to your PC with scrcpy --video-source=camera --record=file.mp4
Copy paste works both ways, right-click is Back and middle-click is Home.
What would you use it for first, typing long messages or recording?

## More details

Only download it from the official Genymobile scrcpy page on GitHub. The developer himself warns not to trust releases from random websites, even if the name has scrcpy in it. It runs on Windows, Mac and Linux.

On Xiaomi, Redmi and POCO phones the mouse clicks may not work at first. Go to Developer options, turn on the separate option called USB debugging (Security settings) and reboot the phone once.

If it feels laggy on an older laptop, try scrcpy -m1024 to lower the resolution. Phone sound also plays through the PC on Android 11 and newer.
