---
title: The Microsoft Azure failure behind IndiGo's cancelled flights
summary: If your IndiGo flight got cancelled yesterday, the real reason was a Microsoft cloud failure.
date: 2026-12-15
time: 07:51
category: Tech news
status: published
format: post
facebook: https://www.facebook.com/1833525682114158/posts/1837637378369655
---
If your IndiGo flight got cancelled yesterday, the real reason was a Microsoft cloud failure.
Around 11 PM Sunday night Nepal time, the software that runs Azure's storage servers started crashing, and databases, virtual machines and apps built on Azure went down in many regions.
IndiGo cancelled more than 260 flights after its systems were hit, and Snowflake, MongoDB and Elastic also warned their customers about problems.
Microsoft says it found memory corruption in that software and no sign of a cyberattack. It was mostly fixed by about 10 AM Monday our time, so almost 11 hours.
Do you think big companies are depending too much on just one cloud provider?

## More details

Microsoft says the failure may be linked to a recent software or configuration change. It says it found and stopped what triggered it, but hasn't said what that was or how many customers were affected.

This is the second big Microsoft cloud problem in about a month. On 12 November a Microsoft 365 outage cut off Outlook email in more than 70 countries.

One lesson for anyone building on the cloud: the storage clusters that failed were spread across many regions, so simply running in several regions didn't protect people this time. Customers using geo-redundant storage may be able to fail over to the paired region, but that has to be planned and tested before a day like this.
