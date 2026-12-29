---
title: Back up your folders properly with robocopy
summary: Still dragging your whole Documents folder to the external drive by hand every time? Windows has had a proper backup tool built in for years, it's called robocopy and most people never touch it.
date: 2026-12-28
time: 19:51
category: Tips and how-to
status: published
format: post
image: /img/techtalk/back-up-your-folders-properly-with-robocopy.jpg
image_alt: Text card: Backup like a pro, robocopy /MIR /MT:16, Built into Windows, TECH TALK
facebook: https://www.facebook.com/1833525682114158/posts/1854341663365893
---
Still dragging your whole Documents folder to the external drive by hand every time? Windows has had a proper backup tool built in for years, it's called robocopy and most people never touch it.
Open Command Prompt and run robocopy "C:\Users\yourname\Documents" "E:\Backup\Documents" /MIR /MT:16 /R:2 /W:5 /LOG:E:\backup.log
/MIR keeps the backup an exact mirror of the folder, so next time it only copies what changed, not everything again. /MT:16 copies 16 files at the same time.
/R:2 /W:5 matter more than they look. By default robocopy retries a failed file one million times with 30 seconds between tries, so one locked file can hang the whole job.
Careful though, /MIR also removes files from the backup that you deleted from the original. Add /L the first time, it only lists what would happen without touching anything.
Do you back up your PC regularly, or just hope it never dies?

## More details

Want to skip junk folders? Add /XD and the folder names, like /XD node_modules .git, and robocopy leaves them out of the backup completely.

Save the whole command in a text file named backup.bat on your desktop and your backup becomes a double-click. You can also add that file to Task Scheduler so it runs every night by itself.

When it finishes, the exit code tells you how it went. 0 to 7 means no failures (0 just means nothing needed copying), 8 or higher means at least one file didn't copy, so open the log file and look for ERROR lines.
