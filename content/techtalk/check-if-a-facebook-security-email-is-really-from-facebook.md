---
title: Check if a Facebook security email is really from Facebook
summary: Not many people know Facebook keeps its own copy of the security emails it sends you.
date: 2026-12-29
time: 16:51
category: Security and privacy
status: published
format: post
facebook: https://www.facebook.com/1833525682114158/posts/1855398006593592
---
Not many people know Facebook keeps its own copy of the security emails it sends you.
Got a "new login on your account" or "your Page will be disabled" email and not sure it's real? Don't tap anything in it.
Open Facebook yourself and go to Settings & privacy, Settings, Accounts Center, Password and security, then Recent emails under Security checks. On a computer you can also type facebook.com/recent_emails/security
The Security tab shows password, login and code emails from the last year. The Other emails tab only keeps the last two days.
If the email in your inbox isn't in that list, Facebook didn't send it. Forward it to phish@fb.com and delete it.
Page admins, one catch. A fake business partner request can still appear there, because scammers send it through Meta's own invite button. Real sender, fake text.
Ever got a Facebook email you weren't sure about?

## More details

Using Gmail? Open the email, tap the small arrow under the sender's name and look for the Signed by line. A real Facebook alert is signed by facebookmail.com. In other mail apps, open the full headers and look for dkim=pass for facebookmail.com in the Authentication-Results line.

security@facebookmail.com really is Facebook, so don't trash it just because the address looks odd. Look-alikes like facebookmails.com with an extra s are not Meta's. Always read the domain from the end, security@facebookmail.com.example.net actually belongs to example.net.

That partner request trick is real. Check Point counted over 40,000 phishing emails in November 2025, all sent from the genuine facebookmail.com through business page invites. If you already approved one, open Meta Business Suite, Settings, Partners and remove any company you don't know.
