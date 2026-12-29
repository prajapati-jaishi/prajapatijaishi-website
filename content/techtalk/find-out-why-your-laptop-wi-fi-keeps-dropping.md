---
title: Find out why your laptop Wi-Fi keeps dropping
summary: If your laptop Wi-Fi keeps cutting out and you're not sure if it's the router, the ISP or the laptop, Windows can actually tell you.
date: 2026-12-22
time: 19:52
category: Tips and how-to
status: published
format: post
image: /img/techtalk/find-out-why-your-laptop-wi-fi-keeps-dropping.jpg
image_alt: Text card: Why your Wi-Fi drops, netsh wlan show wlanreport, TECH TALK
facebook: https://www.facebook.com/1833525682114158/posts/1847090757424317
---
If your laptop Wi-Fi keeps cutting out and you're not sure if it's the router, the ISP or the laptop, Windows can actually tell you.
Right-click Command Prompt, choose Run as administrator, and type netsh wlan show wlanreport
It builds a report of every Wi-Fi event from the last three days, grouped by each connection session.
Open C:\ProgramData\Microsoft\Windows\WlanReport\wlan-report-latest.html in your browser. Red circles at the top are errors, click one to see what happened.
The part worth checking is Disconnect Reasons, it shows why each drop happened, so you know who to blame before you call your ISP.
Works on both Windows 10 and Windows 11. What did your report say?

## More details

The ProgramData folder is hidden by default, so if you can't find it in File Explorer, just press Windows key + R, paste the full path and hit Enter.

Scroll down to Network adapters too. It shows your Wi-Fi card's driver version and driver date, and a very old driver is one of the most common reasons for random drops on laptops.

Be a bit careful before posting the report in a forum. Passwords are not shown, but it does include your computer name, username, MAC address and the list of Wi-Fi networks saved on the PC. On a Mac the closest thing is holding the Option key, clicking the Wi-Fi icon and choosing Open Wireless Diagnostics.
