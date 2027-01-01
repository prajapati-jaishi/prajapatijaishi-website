# TechTalk inbox: how the daily article reaches the site

The daily TECH TALK run can't change this repository, so it hands the day's article over through Cloudflare.

1. **Daily run (3 PM Eastern slot):** writes the article JSON (the fields `scripts/techtalk-add.mjs` reads) to the
   Cloudflare KV namespace `techtalk-inbox` (id `45718ee605044a9792c8160ed3590e39`) under the key `article:<slug>`.
2. **Worker `techtalk-inbox`** (`workers/techtalk-inbox`): every minute from 19:00 to 21:59 UTC it takes the article,
   checks it (no Nepal category, no web address in the text or comment, one live article a day) and starts the
   **TechTalk publish** workflow with it. It does nothing until its `GITHUB_KEY` secret is set.
3. **Workflow `techtalk-publish.yml`:** runs `scripts/techtalk-publish.sh`, which adds the article, rebuilds the
   TechTalk pages and pushes them, then asks GitHub Pages to rebuild. The page is live 2 to 3 minutes after step 1.
4. **Daily run:** opens `https://prajapatijaishi.com.np/techhub/techtalk/<slug>/` every 30 seconds for up to
   8 minutes and puts the link in the Facebook first comment only if the page is live.

The Worker's `BRANCH` setting says where articles go: `techtalk-publisher-check-1230` (a side copy, for tests)
or `main` (the live site). Only those two are allowed.

## The GitHub key (done once, by the site owner)
1. On GitHub: Settings, Developer settings, Personal access tokens, **Fine-grained tokens**, Generate new token.
2. Name it `TechTalk inbox`, choose an expiry (a year is fine), Repository access: **Only select repositories**,
   pick `prajapatijaishi-website`.
3. Under Repository permissions set **Actions** to **Read and write**. Leave everything else as it is. Generate the
   token and copy it.
4. In Cloudflare: Workers & Pages, `techtalk-inbox`, Settings, Variables and Secrets, Add. Type **Secret**, name
   `GITHUB_KEY`, paste the token, then Deploy.

The key can only start workflows in this one repository. Never paste it into a chat, a file or this repository.
When it expires, make a new one the same way and replace the secret.

## Checking what happened
The inbox keeps notes for two weeks: `sent:<slug>`, `error:<slug>` (GitHub refused; retried up to 5 times),
`rejected:<slug>` (failed a check) and `published:<date>`. GitHub's Actions tab shows each publish run.
