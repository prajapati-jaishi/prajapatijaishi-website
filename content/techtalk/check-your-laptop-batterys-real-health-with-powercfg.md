---
title: Check your laptop battery's real health with powercfg
summary: Laptop battery that used to last 5 hours now dies in 2? Before you buy a new battery or blame Windows, let Windows itself tell you how worn out it really is.
date: 2026-12-27
time: 12:31
category: Tips and how-to
status: published
format: post
image: /img/techtalk/check-your-laptop-batterys-real-health-with-powercfg.jpg
image_alt: Text card: Battery dying fast?, powercfg /batteryreport, Built into Windows, TECH TALK
facebook: https://www.facebook.com/1833525682114158/posts/1852787683521291
---
Laptop battery that used to last 5 hours now dies in 2? Before you buy a new battery or blame Windows, let Windows itself tell you how worn out it really is.
Open Command Prompt and type powercfg /batteryreport then press Enter. No app to install, it's built into Windows 10 and 11.
It saves a file called battery-report.html in the folder Command Prompt was open in, usually C:\Users\yourname. Open it in any browser.
Look at two numbers near the top. Design Capacity is what the battery held when new, Full Charge Capacity is what it holds today. Divide the second by the first and you get its real health.
Scroll down and it also shows your battery usage day by day and how long it should last on a full charge now compared to when it was new.
Check this before you pay a shop for a new battery, so you know if it's really the battery. What health did yours show?

## More details

Want the report straight on your Desktop? Type powercfg /batteryreport /output "%USERPROFILE%\Desktop\battery.html" and it lands there. You can also add /duration 7 to only look at the last week.

If the battery drains a lot while the lid is closed overnight, try powercfg /sleepstudy. On newer laptops that use Modern Standby it builds a report of the last three days of sleep and shows which apps or devices kept draining power while it was supposed to be resting.

Laptop wakes up by itself or never goes to sleep at all? powercfg /lastwake shows what woke it last time, and powercfg /requests (run Command Prompt as administrator) lists the apps or drivers that are blocking sleep right now.
