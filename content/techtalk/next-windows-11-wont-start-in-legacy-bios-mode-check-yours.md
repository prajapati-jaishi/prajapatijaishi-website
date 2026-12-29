---
title: Next Windows 11 won't start in Legacy BIOS mode: check yours
summary: Microsoft just confirmed the next version of Windows 11 won't even start on PCs that boot in the old Legacy BIOS mode.
date: 2026-12-18
time: 07:51
category: Tips and how-to
status: published
format: post
facebook: https://www.facebook.com/1833525682114158/posts/1841497717983621
---
Microsoft just confirmed the next version of Windows 11 won't even start on PCs that boot in the old Legacy BIOS mode.
From early January 2027, Windows Insider test builds will only run on UEFI, and the next full Windows 11 and Windows Server releases will remove the Legacy boot files completely.
Your current Windows keeps working. Version 26H2 is the last one that supports Legacy, and Home and Pro get security updates until 10 October 2028.
To check your PC, press Start, type msinfo32 and look at the line called BIOS Mode. UEFI means you're fine, Legacy means you'll have to switch at some point.
A lot of newer laptops only show Legacy because of how Windows was installed, so it can often be fixed without reinstalling.
Go check now, what does your BIOS Mode say?

## More details

If it says Legacy and your motherboard supports UEFI, Windows already has a built-in tool called MBR2GPT that converts the system disk without deleting your files. Open Command Prompt as admin and run mbr2gpt /validate /allowFullOS first to see if your disk qualifies, then mbr2gpt /convert /allowFullOS to actually do it.

Right after converting you must go into the BIOS setup and change the boot mode to UEFI, otherwise the PC won't boot. The disk can't have more than three primary partitions or any extended/logical ones, and if you use BitLocker you have to suspend it first. Take a backup before trying, the conversion can't be undone.

If you practise with Hyper-V virtual machines, Generation 1 VMs also use Legacy BIOS, so they won't install or upgrade to the next releases. Create new ones as Generation 2. Microsoft's reason for all this is security, since Legacy BIOS can't run Secure Boot.
