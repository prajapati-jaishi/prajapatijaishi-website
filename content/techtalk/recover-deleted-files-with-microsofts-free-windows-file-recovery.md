---
title: Recover deleted files with Microsoft's free Windows File Recovery
summary: Emptied the Recycle Bin and then realised you still needed that file? Microsoft has a free tool for exactly this, and hardly anyone knows it exists.
date: 2026-12-26
time: 19:51
category: Tips and how-to
status: published
format: post
image: /img/techtalk/recover-deleted-files-with-microsofts-free-windows-file-recovery.jpg
image_alt: Text card: Deleted it for good?, winfr C: E: /extensive, Free from Microsoft, TECH TALK
facebook: https://www.facebook.com/1833525682114158/posts/1852018320264894
---
Emptied the Recycle Bin and then realised you still needed that file? Microsoft has a free tool for exactly this, and hardly anyone knows it exists.
It's called Windows File Recovery, get it from the Microsoft Store. No buttons, it runs in Command Prompt on Windows 10 and 11.
Plug in a pendrive or external drive first, because recovered files have to go to a different drive than the one you lost them from.
Then run winfr C: E: /regular /n *.docx /n *.pdf and it pulls deleted Word and PDF files from C: onto E:.
Deleted long ago, formatted the drive, or it's an SD card? Use /extensive instead, like winfr E: C: /extensive /n *invoice* to find anything with invoice in the name.
Everything lands in a Recovery folder named with the date and time on the destination drive.
Use the PC as little as possible after deleting, new files can overwrite the old ones. What file would you try to bring back first?

## More details

SSD users, your chances are lower. Deleted space on an SSD often gets cleared quickly in the background, so if regular mode finds nothing, try extensive, but some files may already be gone for good.

If a file or folder name has spaces, wrap the path in quotes, like winfr C: E: /regular /n "\Users\Ram\Documents\Quarterly Statement.docx". And when you give just a folder, end it with a backslash.

For photos, winfr C: E: /extensive /n \Users\yourname\Pictures\*.JPEG brings back deleted JPEGs from your Pictures folder. Press Ctrl + C to stop a long scan anytime. It can't recover from OneDrive, Google Drive or network shares though.
