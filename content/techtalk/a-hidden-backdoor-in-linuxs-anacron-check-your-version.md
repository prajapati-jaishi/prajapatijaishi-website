---
title: A hidden backdoor in Linux's anacron: check your version
summary: A small Linux tool called anacron had a hidden backdoor inside it for about a year, and nobody caught it until Google's security team found it while auditing Debian packages.
date: 2026-12-27
time: 10:51
category: Security and privacy
status: published
format: post
facebook: https://www.facebook.com/1833525682114158/posts/1852714800195246
---
A small Linux tool called anacron had a hidden backdoor inside it for about a year, and nobody caught it until Google's security team found it while auditing Debian packages.
The bad code went in back in December 2025, tucked inside a new feature. The same person who requested the feature also wrote the code for it.
It lets one specific 4 KB file run as root, and it even keeps that job out of anacron's own logs.
It shipped by default on Ubuntu 26.10 desktops and reached Debian testing and Kali Linux. Ubuntu LTS releases and Debian 12 and 13 are not affected.
Google told Debian on 23 December and fixes were out within two days. No one has reported it being used, but since it hides its tracks, updating can't prove it never was.
If you use Linux, open a terminal, type apt-cache policy anacron and check the Installed line. Which distro are you running?

## More details

On Ubuntu 26.10 the fixed version is 2.3-50ubuntu1.1 and the bad one is 2.3-50ubuntu1. They differ only by the .1 at the end, so read the full number carefully. On Debian testing, unstable and Kali the fixed version is 2.3-53.1, and a normal sudo apt update then sudo apt upgrade pulls it in.

Raspberry Pi people on Raspbian testing, be careful. When Tenable checked on 25 December, the package list there still showed the affected 2.3-53, so a normal update wasn't offering the fix yet.

Some are comparing this to the XZ Utils backdoor from 2024, but this one is less scary. XZ could be triggered remotely over SSH with the right key, while this one needs the attacker to already be able to drop a specific file on your system. It's tracked as CVE-2026-159651 with a score of 7.0.
