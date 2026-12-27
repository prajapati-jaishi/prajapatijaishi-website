// What PrazBot knows about this website: every page, what it does, how to use it and how to play each game.
// The Ask PrazBot button (js/ask-prazbot.js) and the PrazBot page send the parts that fit the question with it.
// Keep this true: when a page is added or changes, update its line here. A test checks that no page is missing.
(function () {
  'use strict';
  // [address, name, extra words people may use for it, what it does and how to use it]
  var PAGES = [
    ['/', 'Home', 'homepage start main website site', 'Opening screen. Tap the photo of Prajapati to start a guided galaxy tour of the website. The Menu at the top right opens About Me, PrazInvest, Tech Hub, Break Time and Sign in. The Ask PrazBot button is at the bottom right of every page.'],
    ['/#about', 'About Me', 'prajapati jaishi owner who creator made career job experience education skills resume work oracle dba bio', 'The owner and maker of this website is Prajapati Jaishi, a Senior Oracle Database Administrator in Fort Worth, Texas, originally from Nepal, with over ten years in databases and banking technology. Career: Senior Oracle DBA at Amex Systems, Texas (2025 to now); Oracle DBA at Laxmi Sunrise Bank, Kathmandu (2018 to 2025); IT Officer at NIC ASIA Bank, Kathmandu (2015 to 2018). Oracle Database Administration 2019 Certified Professional. B.E. in Computer Science, Pokhara University (2012). Skills include Oracle, RMAN, Data Guard, RAC, GoldenGate, PostgreSQL, AWS and Finacle. Nothing else about the owner is known here.'],
    ['/contact/', 'Contact', 'email mail message reach linkedin feedback problem report bug', 'Email prajapati.jaishi1990@gmail.com or use LinkedIn. To report a problem, include the page address, what was entered and what was expected. Never send passwords, bank details or a Mero Share login.'],
    ['/#breaktime', 'Break Time', 'video videos youtube shorts tiktok facebook watch fun entertainment music live tv channel bored games playtime भिडियो', 'The Playtime side bar has the games (on a phone, tap Playtime at the top): Gully Cricket, 3D cricket, Ludo and Chess. Also live scores, and videos: live channels, popular videos by topic, Shorts to swipe through, and saved videos. Paste a YouTube, TikTok or Facebook link to play it or to get a link to share.'],
    ['/#sharehub', 'Invest', 'sharehub invest', 'All investment tools and calculators in one list, with links to the official NEPSE, Mero Share, CDSC and SEBON sites.'],
    ['/apps/gully-cricket/', 'Gully Cricket', 'cricket game play batting nepal match tournament t20 t10 क्रिकेट खेल khel khelna khelne', 'The original cricket game; the best one to start with. To start: choose Quick match, Tournament or Super over, then your team, opponent, overs (2, 5, T10 or T20), whether to chase or bat both innings, and difficulty, then press "Play with these settings". To play: watch the bowler run in and swing when the ball reaches the glowing ring in front of the batter. Pick the side that suits the ball: outside off, play off side; at the pads, leg side; bouncer, pull to leg; yorker, straight. Leave balls that miss the stumps. After a hit choose 0, 1, 2 or 3 runs. "Go aerial" goes for sixes but can be caught. Keys: Left or A leg side, Up, W or Space straight, Right or D off side, E aerial on or off, P pause. On a phone tap the shot buttons, or the left, middle or right of the picture. Commentary in English, Nepali or Hindi; Big screen for a larger view. Tournament: four nations, top two play the final. You can put in your own player names and photos.'],
    ['/apps/gully-cricket-3d/', 'Gully Cricket 3D (beta)', 'cricket game 3d bowling bowl career nets batting khel क्रिकेट', 'A newer 3D cricket game, still in beta, where you can bat and bowl. Modes: Quick Game, Play Match, Career, Daily, Chase Scenario, Nets Practice (good for learning), Tournament and Super Over. Choose teams, overs, bat, bowl or toss, pitch, weather and difficulty, then press Start match. Batting: choose Defend, Ground or Loft and swing when the ball reaches the glowing ring. Bowling: pick the delivery and the target, press Start run-up timing, then tap again in the green to release. Keys: Q, W, E, A, S, D and Z aim the shot around the ground, Space straight, 1 defend, 2 ground, 3 loft, L aerial on or off, C camera, P pause, Tab scorecard.'],
    ['/apps/ludo/', 'Ludo', 'ludo board dice game play family friends लुडो khel खेल', 'For 2 to 4 players, against the computer or sharing one device. Choose the players and press Start New Game, then Roll Dice. Roll a 6 to bring a token out, then tap a glowing token to move it clockwise and up your colour home column. Landing on an opponent sends it back, except on star or starting squares. A 6, a capture or a token reaching home gives an extra turn; three 6s in a row lose the roll. Two of your tokens on one square block the others. An exact roll is needed to finish. First to bring all 4 tokens home wins.'],
    ['/apps/chess/', 'Chess', 'chess board game play checkmate चेस बुद्धिचाल khel खेल', 'Play the computer (Easy, Medium, Hard or Expert) or a friend on the same device. Choose the mode, level, colour and timer, then New game. Tap a piece, then tap a highlighted square. Buttons: Undo, Hint, Flip, Resign and Draw. Pawns move forward and take diagonally, knights jump in an L, bishops go diagonally, rooks straight, the queen both ways, the king one square. Attack the king with no escape (checkmate) to win.'],
    ['/apps/live-scores/', 'Live cricket and football', 'score scores live cricket football soccer match today result fixture स्कोर', 'Live, upcoming and finished cricket and football matches, refreshed every minute, Nepal first. It shows scores, not video, and lists the legal places to watch. PrazBot itself cannot see the scores, so send people here for them.'],
    ['/apps/loan-emi/', 'Loan EMI planner', 'loan emi mortgage home car interest instalment installment ऋण कर्जा rin karja', 'Enter the loan amount, yearly interest rate, term and any extra monthly payment to see the monthly instalment, total interest, payoff date and a year-by-year table. NPR, USD or INR.'],
    ['/apps/nepali-date/', 'Nepali date converter', 'date calendar bs ad bikram sambat patro miti मिति पात्रो convert birthday', 'Converts Bikram Sambat (BS) dates to English (AD) and back, for BS 2000 to 2090, and shows today in both with a month view. PrazBot must not convert exact dates itself; send people here.'],
    ['/apps/remittance/', 'Remittance helper', 'remittance send money transfer exchange rate paisa pathaune रेमिट्यान्स पैसा', 'Compares two money transfer quotes. Enter the total budget in USD, then the rate and fee of each service, to see how many rupees reach Nepal. Rates shown are examples, not live offers.'],
    ['/apps/nepal-time/', 'Nepal time planner', 'time clock call kathmandu timezone samaya समय', 'Shows the time in Kathmandu now and helps plan a call: choose a Kathmandu date and time and a city to see the time there. Nepal is 5 hours 45 minutes ahead of UTC.'],
    ['/apps/movie-maker/', 'AI Movie Maker', 'movie film video make create story ai flow google veo clip cinema short chalchitra चलचित्र फिल्म', 'Type a topic, choose the look, shape, language and number of shots, and press Make my movie. It writes a story, draws a picture for each shot and makes a movie with music and captions to play or download. To get real video, save each picture and copy its prompt, make the clip in Google Flow with your own Google account and its free daily credits, then press Add my clip. The page never asks for a Google login.'],
    ['/apps/explainer-video/', 'Explainer Video Studio', 'video make create explainer script narration song animation youtube', 'Turns one prompt into an animated video. Describe the topic, optionally research facts first, choose language, length, style, voice and music, press Generate AI script + scenes, edit the scenes, then Record video to download it.'],
    ['/apps/prazbot/', 'PrazBot full page', 'prazbot ai chat picture image draw generate voice bot', 'The full PrazBot chat. It also makes pictures (tap Image), takes voice questions, reads answers aloud, reads attached text files, and has options for language, answer length, memory and Hugging Face tools.'],
    ['/apps/prazinvest/', 'PrazInvest', 'invest investment nepse portfolio share stock dashboard शेयर लगानी', 'Free NEPSE portfolio dashboard: value, profit, sectors and risk. It opens with a sample portfolio; press "Import my Mero Share file" or "Add a stock" to use your own. Data stays in the browser. It is for information, not advice, and cannot place trades.'],
    ['/apps/prazinvest/#holdings', 'PrazInvest Holdings', 'holdings stocks wacc profit bonus rights add share', 'List of your NEPSE shares with cost, price and profit. Add a stock with its shares and cost per share; open a stock to edit it, add bonus or rights shares, or plan a sale.'],
    ['/apps/prazinvest/#market-workspace', 'PrazInvest Market', 'market nepse index gainers losers screener alert price today sector', 'NEPSE indices, sectors, turnover, a stock screener (gainers, losers, low P/E, dividends), a watchlist and price alerts. PrazBot cannot see prices, so send people here for them.'],
    ['/apps/prazinvest/#technical', 'PrazInvest Charts', 'chart technical rsi macd candle sma bollinger', 'Charts for any NEPSE stock or index from 1 month to 5 years, with moving averages, Bollinger bands, volume, RSI and MACD.'],
    ['/apps/prazinvest/#income', 'PrazInvest Dividends', 'dividend income cash bonus लाभांश', 'Dividends for the shares in Holdings.'],
    ['/apps/prazinvest/#tools', 'PrazInvest Tools and calculators', 'tools calculators calculator sell plan average cost', 'Plan a sale after fees and tax, average the cost of a stock, and open the five share market calculators.'],
    ['/apps/prazinvest/#import', 'PrazInvest Import / Export', 'import export csv meroshare mero share file backup', 'Bring in a Mero Share file, or save and load holdings as a file.'],
    ['/apps/prazinvest/#cloud-workspace', 'PrazInvest Cloud portfolios', 'cloud saved account portfolio', 'Portfolios saved to an account. Needs sign-in.'],
    ['/apps/global-portfolio/', 'Global Portfolio', 'global world us stock etf gold silver crypto bitcoin usd', 'Tracks US and world stocks, ETFs, gold, silver and crypto together with NEPSE holdings, in NPR and USD. Add each asset with its units and cost; Update prices fills crypto, gold and silver.'],
    ['/apps/global-markets/', 'Global Markets', 'global world us market forex currency gold crypto heatmap economic calendar', 'Charts and quotes for US stocks, indices, metals, crypto and currencies, heatmaps and an economic calendar, from TradingView.'],
    ['/apps/ipo-checker/', 'IPO Center', 'ipo fpo result allotment boid apply open issue आइपिओ नतिजा pareko paryo parecha natija herne hernu check', 'Shows open and coming IPOs, FPOs, right shares and debentures, and helps check results for many accounts: save each name and BOID, choose the company, copy the next BOID and check it on the official CDSC site. It does not apply for you; apply in Mero Share.'],
    ['/apps/nepse-calculator/', 'NEPSE share calculator', 'nepse share calculator buy sell profit cost break even fee', 'Enter units and price to buy or sell and see broker commission, SEBON fee, DP charge, tax and the break-even price. Rates used, December 2026: commission 0.36% up to Rs 50,000, 0.33% to 5 lakh, 0.31% to 20 lakh, 0.27% to 1 crore, 0.24% above, minimum Rs 10; SEBON fee 0.015%; DP charge Rs 25.'],
    ['/apps/ipo-calculator/', 'IPO calculator', 'ipo calculator allotment odds chance blocked listing', 'Shows the money blocked for an IPO application, the chance of allotment and the profit after listing. In an oversubscribed IPO a lottery gives winners 10 units each, so applying for more does not raise the chance.'],
    ['/apps/broker-commission/', 'Broker commission', 'broker commission slab fee dp sebon', 'Finds the commission slab and every fee on a NEPSE trade, and the cost of buying and then selling.'],
    ['/apps/capital-gains/', 'Capital gains tax', 'capital gain tax cgt kar कर', 'Works out tax on a share sale, purchase by purchase. For individuals: 5% on gains from shares held 365 days or less, 3.75% on longer, since 22 September 2026.'],
    ['/apps/sip-calculator/', 'SIP calculator', 'sip mutual fund monthly invest compound lump sum', 'Shows what a monthly or one-time investment could grow to, with an optional yearly increase. The return is a guess the visitor enters, not a promise.'],
    ['/techhub/', 'Tech Hub', 'tech hub guide learn search oracle linux aws python postgresql ai news', 'Opens on trending AI and IT news. The side menu holds the guides, with Oracle inside Databases, and the search looks across every guide, SQL script and interview answer. Covers Oracle, PostgreSQL, Linux, AWS, Python, security, AI and banking technology. Everyday tools (/techhub/#everyday-tools) are here too: Loan EMI planner, Nepali date converter, Remittance helper, Nepal time planner, PrazBot, AI Movie Maker and Explainer Video Studio.'],
    ['/oracle/', 'Oracle guides', 'oracle dba database course lesson guide sql', 'Free Oracle DBA courses, step by step: Data Guard, RMAN, Multitenant, performance tuning, ASM and RAC, plus troubleshooting guides, scripts and interview questions.'],
    ['/oracle/interview-pack/', 'Oracle interview pack', 'oracle interview pack pdf scenario practice', 'Two interview scenarios to practise, and a way to request the PDF with all ten by email.'],
    ['/marketplace/', 'PrazMarket (preview)', 'marketplace prazmarket buy sell website youtube tiktok channel listing', 'A preview of a marketplace for websites, digital products and social channels. The listings are made-up samples; nothing can be bought yet. It has compare, offer drafts, a price estimate and a deal cost tool.'],
    ['/account/', 'My account', 'account sign login signin register google dashboard settings delete लगइन', 'Signing in is optional and uses Google. It is for cloud portfolios, saved cricket matches and preferences. Sign out from the Menu. Account deletion is on the same page.'],
    ['/privacy/', 'Privacy policy', 'privacy data cookies analytics', 'What is collected and stored. App numbers stay in the browser unless saved to an account.'],
    ['/disclosure/', 'Disclosure', 'disclosure ads affiliate free money cost', 'Everything is free. This page explains ads and affiliate links, and that nothing here is financial advice.'],
    ['/about/', 'About this site', 'about background', 'A plain page with the owner’s background and how the site is paid for.']
  ];
  // Guides and lessons: [address, title, what it covers]
  var GUIDES = [
    ['/oracle/asm/daily-care/', 'Monitor Oracle ASM space and use asmcmd', 'Daily Oracle ASM checks: what USABLE_FILE_MB really means, finding what fills a disk group, asmcmd commands, and moving files between groups.'],
    ['/oracle/asm/disk-failure/', 'Handle an Oracle ASM disk failure', 'What happens when an Oracle ASM disk fails, how the repair timer works, bringing a disk back, replacing it, and fixing a group that will not mount.'],
    ['/oracle/asm/disk-groups/', 'Create an ASM disk group and add disks online', 'Prepare disks for Oracle ASM, create a disk group with failure groups, add and remove disks online, and control rebalance speed.'],
    ['/oracle/asm/how-it-works/', 'Oracle ASM explained: disk groups, extents and redundancy', 'What Oracle ASM does, how it spreads and mirrors data across disks, how failure groups work, and which redundancy level to choose.'],
    ['/oracle/asm/', 'Oracle ASM, step by step', 'A free four-lesson Oracle ASM course for 19c: disk groups and redundancy, adding storage, daily monitoring, and dealing with failed disks.'],
    ['/oracle/blocking-sessions/', 'How to find and clear blocking sessions in Oracle', 'Find blocking sessions and the root blocker in Oracle with GV$SESSION, see the locked object and row, check open transactions, and kill sessions safely, including RAC.'],
    ['/oracle/data-guard/broker/', 'Set up the Data Guard broker with DGMGRL', 'Configure the Oracle Data Guard broker with DGMGRL: create the configuration, add the standby, validate it, and change protection mode.'],
    ['/oracle/data-guard/build-standby/', 'Build a physical standby with RMAN active duplicate', 'Create an Oracle 19c physical standby with RMAN DUPLICATE FROM ACTIVE DATABASE: password file, auxiliary instance, script, checks and common errors.'],
    ['/oracle/data-guard/failover/', 'Oracle Data Guard failover, reinstate and fast-start failover', 'What to do when the primary is lost: decide on failover, run it with DGMGRL, reinstate the old primary with flashback, and automate it with an observer.'],
    ['/oracle/data-guard/how-it-works/', 'Oracle Data Guard explained: redo, standbys and protection modes', 'What Oracle Data Guard does, how redo travels to a standby, which standby type to pick, and how to choose a protection mode.'],
    ['/oracle/data-guard/', 'Oracle Data Guard, step by step', 'A free seven-lesson Oracle Data Guard course: concepts, preparing the primary, RMAN duplicate, broker, switchover, failover and troubleshooting on 19c.'],
    ['/oracle/data-guard/monitor-troubleshoot/', 'Monitor and troubleshoot Oracle Data Guard: lag, gaps and errors', 'Find out why a Data Guard standby is behind: check transport and apply lag, resolve archive gaps, roll a standby forward with RMAN, and fix common errors.'],
    ['/oracle/data-guard/prepare-primary/', 'Prepare the primary database for Oracle Data Guard', 'Get an Oracle 19c primary ready for Data Guard: archivelog, force logging, flashback, standby redo logs, network and listener setup.'],
    ['/oracle/data-guard/switchover/', 'Oracle Data Guard switchover, step by step', 'Plan and run an Oracle Data Guard switchover with DGMGRL: pre-checks, the command, application connections, switching back, and snapshot standby tests.'],
    ['/oracle/dba-interview-questions/', 'Oracle DBA interview questions and answers', '25 Oracle DBA interview questions with clear answers: architecture, redo and undo, RMAN, Data Guard, performance tuning, multitenant, patching and troubleshooting.'],
    ['/oracle/dba-sql-scripts/', '14 Oracle DBA SQL scripts for everyday checks', 'Copy-ready Oracle DBA SQL scripts: tablespace and ASM usage, top SQL, wait events, blocking sessions, TEMP and FRA usage, archive volume, Data Guard lag, invalid objects and stale stats.'],
    ['/oracle/multitenant/containers/', 'Oracle Multitenant explained: CDB, PDB and the root', 'What a CDB and PDB are, what they share, how to tell which container you are in, and how applications should connect.'],
    ['/oracle/multitenant/create-clone/', 'Create and clone Oracle PDBs', 'Create a PDB from the seed, clone one while it stays open, copy across servers with a database link, and keep a refreshable clone in Oracle 19c.'],
    ['/oracle/multitenant/', 'Oracle Multitenant, step by step', 'A free four-lesson Oracle Multitenant course for 19c: containers and PDBs, creating and cloning, users and resources, unplugging, backup and daily care.'],
    ['/oracle/multitenant/move-maintain/', 'Move, back up and patch Oracle PDBs', 'Unplug and plug Oracle PDBs, check compatibility first, back up and restore a single PDB, and patch a container database with datapatch.'],
    ['/oracle/multitenant/users-resources/', 'Oracle Multitenant users, parameters and resource limits', 'Common and local users in Oracle Multitenant, parameters at CDB and PDB level, and stopping one noisy PDB from starving the rest.'],
    ['/oracle/performance/awr-ash/', 'Read an Oracle AWR report and use ASH', 'How to read an Oracle AWR report in ten minutes, use ASH to explain a short spike, and what to use without the Diagnostics Pack.'],
    ['/oracle/performance/execution-plans/', 'Read Oracle execution plans with real row counts', 'Get the actual execution plan in Oracle with DBMS_XPLAN, compare estimated and actual rows, and spot the step where the plan goes wrong.'],
    ['/oracle/performance/fix-sql/', 'Fix slow Oracle SQL without breaking other queries', 'Fix a slow Oracle query safely: indexes, rewrites, statistics, SQL plan baselines for a plan that changed, and how to test and undo each change.'],
    ['/oracle/performance/', 'Oracle performance tuning, step by step', 'A free four-lesson Oracle performance tuning course for 19c: a method that starts from time, reading AWR and ASH, execution plans, and fixing SQL safely.'],
    ['/oracle/performance/method/', 'An Oracle performance tuning method that starts with time', 'Tune Oracle by following time, not guesses: define the problem, read wait events, build a baseline, and change one thing at a time.'],
    ['/oracle/rac/architecture/', 'Oracle RAC architecture explained', 'How Oracle RAC works: instances and shared storage, Cache Fusion, the private interconnect, SCAN and VIPs, voting disks and the OCR.'],
    ['/oracle/rac/daily-commands/', 'Oracle RAC commands every DBA needs: srvctl and crsctl', 'Check, start and stop Oracle RAC 19c safely with srvctl and crsctl, check OCR and voting disks, and patch one node at a time.'],
    ['/oracle/rac/', 'Oracle RAC, step by step', 'A free four-lesson Oracle RAC course for 19c: architecture and Cache Fusion, daily srvctl and crsctl commands, services and failover, and troubleshooting.'],
    ['/oracle/rac/services-failover/', 'Oracle RAC services, load balancing and failover', 'Create Oracle RAC services, connect through SCAN, drain sessions before maintenance, and choose between TAF and Application Continuity.'],
    ['/oracle/rac/troubleshoot/', 'Troubleshoot Oracle RAC: gc waits, evictions and startup', 'Find the cause of Oracle RAC problems: gc wait events, hot blocks, node evictions and a cluster that will not start, and which log to read first.'],
    ['/oracle/rman-backup-scripts/', 'RMAN backup scripts: setup, cron and restore checks', 'A practical Oracle RMAN backup setup: retention policy, block change tracking, weekly level 0 and daily level 1 scripts with cron and email alerts, and validation queries.'],
    ['/oracle/rman/backup-strategy/', 'Plan an Oracle RMAN backup strategy', 'Turn recovery targets into an RMAN plan: retention, channels, block change tracking, archived log handling, and checks that prove a backup can be restored.'],
    ['/oracle/rman/how-it-works/', 'How Oracle RMAN backups and recovery work', 'Understand Oracle RMAN before you need it: restore versus recover, backup sets, incrementals, the control file, and why archived redo decides what you can save.'],
    ['/oracle/rman/', 'Oracle RMAN backup and recovery, step by step', 'A free four-lesson RMAN course for Oracle 19c: how backups work, a backup strategy, restoring after common failures, and point-in-time recovery.'],
    ['/oracle/rman/point-in-time/', 'Oracle point-in-time recovery: undo a human mistake', 'Recover from a wrong DELETE, a dropped table or a bad release in Oracle using flashback features, RMAN table recovery, PDB and database point-in-time recovery.'],
    ['/oracle/rman/restore-recover/', 'Restore and recover an Oracle database with RMAN', 'Step-by-step RMAN recovery for a lost data file, a corrupt block, a lost control file and spfile, and a complete server loss.'],
    ['/oracle/tablespace-full/', 'How to fix ORA-01653: unable to extend table in tablespace', 'Fix ORA-01653, ORA-01654 and ORA-01652 in Oracle: check real tablespace usage, resize or add datafiles, check ASM space, find temp hogs and set alerts.'],
    ['/techhub/aws-vpc-rds.html', 'AWS fundamentals: regions, VPC and RDS', 'A region contains availability zones. A VPC defines a logical network; subnets belong to availability zones. RDS manages many database infrastructure tasks but customers remain responsible for access, data and configuration.'],
    ['/techhub/banking-reconciliation.html', 'Core banking: transaction integrity and reconciliation', 'Core banking systems maintain account balances and transaction records. Atomic posting, unique transaction identifiers, authorization and reconciliation help prevent inconsistent or duplicate financial entries.'],
    ['/techhub/database-least-privilege.html', 'Database security: least privilege', 'Grant only the access needed for a task. Separate administrative and application identities, review grants periodically and avoid shared credentials. Test changes in a non-production environment.'],
    ['/techhub/generative-ai-prompts.html', 'Generative AI: build a reliable prompt', 'Language models generate responses from patterns in training and supplied context. They can produce plausible but incorrect statements. Give a clear task, source material, constraints and an output format.'],
    ['/techhub/linux-health-checks.html', 'Linux health checks for database servers', 'Start with uptime, memory, filesystem usage and process activity. A single snapshot is not enough to diagnose sustained load. Compare observations with a known baseline.'],
    ['/techhub/oracle-daily-health-check.html', 'Oracle daily health check: read-only SQL', 'A daily check should establish database role, open mode, instance state and storage pressure. Run with authorized read-only catalog access and capture timestamped results.'],
    ['/techhub/oracle-sga-pga.html', 'Oracle memory architecture: SGA and PGA', 'The SGA is shared by an instance and contains structures such as the buffer cache and shared pool. The PGA is private process memory used for operations such as sorts and hashes.'],
    ['/techhub/postgresql-activity.html', 'PostgreSQL: inspect database activity', 'PostgreSQL exposes activity through pg_stat_activity. Use it to inspect session state, waits and transaction age. Visibility depends on permissions.'],
    ['/techhub/sql-running-totals.html', 'SQL running totals using window functions', 'Learn to calculate per-account running totals with SUM OVER, deterministic ordering and independent reconciliation checks.'],
    ['/techhub/sql-data-quality.html', 'SQL data quality checks before importing a CSV', 'Use read-only SQL to identify missing values, duplicate keys, row counts and reconciliation totals before accepting imported records.'],
    ['/techhub/python-csv.html', 'Python: summarize a CSV file', 'Python\'s standard csv module handles quoted fields and delimiters. Use a context manager to close files automatically and validate input before converting numeric values.'],
    ['/techhub/slow-database-interview.html', 'DBA scenario interview: slow database', 'Start by establishing scope, timing, business impact and recent changes. Separate database waits from application, network and storage symptoms. Use evidence before recommending a fix.'],
    ['/techhub/starter-guides.html', 'Practical Tech Hub starter guides', 'Learn Oracle DBA, cloud, Linux, AI, programming, databases, banking technology and cybersecurity through practical examples.']
  ];

  var SKIP = ' a an the and or of to in on for is are be do does did can could i me my you your it its this that these there here what which who how when where why want wanna need please with from at by as about into go get take open show tell give have has page website site some any help use using started start best game games play ';
  function words(s) { return (String(s).toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || []); }
  function hits(list, bag) {
    return list.reduce(function (n, w) { return n + (bag.some(function (b) { return w === b || (b.length > 3 && w.indexOf(b) === 0) || (w.length > 3 && b.indexOf(w) === 0); }) ? 1 : 0); }, 0);
  }
  PAGES.forEach(function (p) { p.bag = words(p[1] + ' ' + p[2]); p.title = words(p[1]); });
  GUIDES.forEach(function (g) { g.bag = words(g[1] + ' ' + g[2]).filter(function (w) { return w.length > 2 && SKIP.indexOf(' ' + w + ' ') < 0; }); });
  function clean(path) {
    path = String(path).trim().replace(/^https?:\/\/(www\.)?prajapatijaishi\.com\.np/, '').replace(/index\.html/, '') || '/';
    if (path === '/#home') return '/';
    return /[/#.]/.test(path.slice(1)) || path === '/' ? path : path + '/';
  }
  function find(path) { path = clean(path); return PAGES.concat(GUIDES).find(function (p) { return p[0] === path || p[0] === path + '/'; }); }

  function match(question, before) {
    var q = words(question).filter(function (w) { return SKIP.indexOf(' ' + w + ' ') < 0; }), old = words(before || '').filter(function (w) { return SKIP.indexOf(' ' + w + ' ') < 0; });
    function rank(list) {
      return list.map(function (p, i) { return { p: p, i: i, n: hits(q, p.bag) * 3 + (p.title ? hits(q, p.title) * 2 : 0) + hits(old, p.bag) }; })
        .filter(function (x) { return x.n > 1; }).sort(function (a, b) { return b.n - a.n || a.i - b.i; }).map(function (x) { return x.p; });
    }
    return { pages: rank(PAGES), guides: rank(GUIDES).slice(0, 5) };
  }

  window.pjSite = {
    all: PAGES.concat(GUIDES).map(function (p) { return p[0]; }),
    // The name of one of this website's pages, or '' when there is no such page, so no made-up link is ever shown.
    name: function (path) { var p = find(path); return p ? p[1] : ''; },
    path: function (path) { var p = find(path); return p ? p[0] : ''; },
    // Whether a question seems to be about this website.
    about: function (question, before) {
      return /\b(website|site|page|apps?|games?|menu|take me|go to|open|khel\w*|prajapati|prazbot|play)\b|खेल/i.test(question) || match(question, before).pages.length > 0;
    },
    // What PrazBot is told before the question. The server keeps 4,000 characters of a message.
    context: function (question, before, here) {
      var m = match(question, before), now = here && find(here), out, room;
      out = 'You are PrazBot, the guide of the website prajapatijaishi.com.np. Facts about the website are below. Rules:\n' +
        '- For anything about this website, its pages, games or owner, use only these facts. The list of pages is complete: if something is not in it, say this website does not have it and offer the closest page. Never invent pages, buttons or links.\n' +
        '- When a page would help, link it like this: [Gully Cricket](/apps/gully-cricket/). Use only addresses from this list.\n' +
        '- If I ask to go somewhere, to open something or to be taken there, or say I want to play or use something now, reply in one short sentence and end with a last line GO: and the address, for example GO: /apps/ludo/. Never write GO: when I only ask a question, such as how to play.\n' +
        '- When I ask how to play or use something, give short clear steps.\n' +
        '- If I ask you to explain or quiz me on this topic, teach the subject of the page I am on from your own knowledge, with a simple example. Do not describe the page or link to it.\n' +
        '- Other questions (general knowledge, study, writing, code) you answer normally, without mentioning these facts.\n' +
        '- Reply in the language I write in, including Nepali and Roman Nepali. Keep it brief.\n' +
        (now ? 'I am now on: ' + now[1] + ' ' + now[0] + '. You cannot see the page or my numbers.\n' : '') + '\nPAGES: ' +
        PAGES.map(function (p) { return p[1] + ' ' + p[0]; }).join('; ') + '\n\nDETAILS:\n';
      room = 3950 - out.length;
      var seen = [], list = m.pages.slice(0, 4);
      // "How do I play this?" is about the page the visitor is on.
      if (now && now.bag && (!list.length || /\b(this|here|yo|yesma)\b|यो|यहाँ/i.test(question))) list.unshift(now);
      list.concat(m.guides).forEach(function (p) {
        var line = '* ' + p[1] + ' ' + p[0] + ': ' + (p.length > 3 ? p[3] : p[2]) + '\n';
        if (seen.indexOf(p) < 0 && line.length <= room) { out += line; room -= line.length; seen.push(p); }
      });
      return out;
    },
    // Takes "GO: address" off an answer. Returns the words to show, the page it names if that is a real one (link),
    // and the same page again if the visitor asked to be taken there (go). A question only ever gets the link.
    split: function (answer, question) {
      var to = '', text = String(answer).replace(/[*`>]*\bGO:\s*[[`*(]*([^\s\])`*]+)[)\]`*.]*/g, function (_, p) { var f = find(p.replace(/[.,]+$/, '')); to = to || (f ? f[0] : ''); return ''; }).trim();
      if (to) text = text.replace(/(^|[.!?।]\s+|\n)[^.!?।\n]*[,:]$/, '$1').trim(); // the half sentence that led up to it
      var asked = /\b(take me|bring me|go to|open|launch|la[iu]?ja\w*|lagnu\w*|khola\w*)\b|लैजा|लग्नु|खोल/i.test(question || '');
      var asks = /\?|\b(how|what|where|who|why|when|which|can|does|is|are|kasari|kaha|kun|ke|kina|kahile|kati)\b|कसरी|कहाँ|किन|कुन|कति/i.test(question || '');
      return { go: to && (asked || (!asks && text.length < 200)) ? to : '', link: to, text: text || (to ? 'Opening ' + find(to)[1] + '.' : '') };
    }
  };
})();
