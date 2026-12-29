// The Tech Hub side menu, shared by the hub, the guides and the Oracle lessons.
// Load it without defer directly after the top bar, so the page never jumps. To add a page to the menu, add it below.
// From 1000px it is pinned beside the page unless the visitor unpins it; narrower, a button opens it over the page.
(function () {
  'use strict';
  // Oracle's subtopics. `course` marks numbered lessons, which the Tech Hub search also reads. Add a new course here.
  var ORACLE = [
    { name: 'Data Guard', course: true, pages: [
      ['/oracle/data-guard/', 'Course overview'],
      ['/oracle/data-guard/how-it-works/', '1. How it works'],
      ['/oracle/data-guard/prepare-primary/', '2. Prepare the primary'],
      ['/oracle/data-guard/build-standby/', '3. Build the standby'],
      ['/oracle/data-guard/broker/', '4. Set up the broker'],
      ['/oracle/data-guard/switchover/', '5. Switchover'],
      ['/oracle/data-guard/failover/', '6. Failover'],
      ['/oracle/data-guard/monitor-troubleshoot/', '7. Monitor and troubleshoot']] },
    { name: 'Backup and recovery', course: true, pages: [
      ['/oracle/rman/', 'Course overview'],
      ['/oracle/rman/how-it-works/', '1. How RMAN works'],
      ['/oracle/rman/backup-strategy/', '2. Plan a backup strategy'],
      ['/oracle/rman/restore-recover/', '3. Restore after a failure'],
      ['/oracle/rman/point-in-time/', '4. Undo a human mistake'],
      ['/oracle/rman-backup-scripts/', 'RMAN backup scripts']] },
    { name: 'Multitenant', course: true, pages: [
      ['/oracle/multitenant/', 'Course overview'],
      ['/oracle/multitenant/containers/', '1. Containers explained'],
      ['/oracle/multitenant/create-clone/', '2. Create and clone PDBs'],
      ['/oracle/multitenant/users-resources/', '3. Users and resource limits'],
      ['/oracle/multitenant/move-maintain/', '4. Move, back up and patch']] },
    { name: 'Performance tuning', course: true, pages: [
      ['/oracle/performance/', 'Course overview'],
      ['/oracle/performance/method/', '1. A tuning method'],
      ['/oracle/performance/awr-ash/', '2. Read AWR and ASH'],
      ['/oracle/performance/execution-plans/', '3. Read execution plans'],
      ['/oracle/performance/fix-sql/', '4. Fix slow SQL safely']] },
    { name: 'ASM', course: true, pages: [
      ['/oracle/asm/', 'Course overview'],
      ['/oracle/asm/how-it-works/', '1. How ASM works'],
      ['/oracle/asm/disk-groups/', '2. Create groups, add disks'],
      ['/oracle/asm/daily-care/', '3. Monitor space'],
      ['/oracle/asm/disk-failure/', '4. Handle a failed disk']] },
    { name: 'RAC', course: true, pages: [
      ['/oracle/rac/', 'Course overview'],
      ['/oracle/rac/architecture/', '1. RAC architecture'],
      ['/oracle/rac/daily-commands/', '2. Daily commands'],
      ['/oracle/rac/services-failover/', '3. Services and failover'],
      ['/oracle/rac/troubleshoot/', '4. Troubleshoot RAC']] },
    { name: 'Administration', pages: [
      ['/techhub/oracle-daily-health-check.html', 'Daily health check'],
      ['/oracle/dba-sql-scripts/', '14 everyday SQL scripts'],
      ['/techhub/#copy-scripts', 'Scripts to copy'],
      ['/techhub/oracle-sga-pga.html', 'Memory: SGA and PGA']] },
    { name: 'Troubleshooting', pages: [
      ['/oracle/tablespace-full/', 'Tablespace full'],
      ['/oracle/blocking-sessions/', 'Blocking sessions']] },
    { name: 'Interview prep', pages: [
      ['/techhub/#interview', 'Interview practice'],
      ['/oracle/dba-interview-questions/', '25 questions and answers'],
      ['/oracle/dba-interview-questions/#topics', '370 questions by topic'],
      ['/techhub/slow-database-interview.html', 'Slow database scenario'],
      ['/oracle/interview-pack/', 'Senior DBA scenarios']] }
  ];
  // The menu starts with these six lines. Oracle sits inside Databases.
  var NEWS = [['/techhub/', 'Trending news']];
  // TechTalk articles. scripts/techtalk.mjs writes this list from content/techtalk/, so change it there.
  // techtalk:start
  var TECHTALK = [
    ['/techhub/techtalk/', 'All articles'],
    ['/techhub/techtalk/mt-gox-wallets-move-1-66-billion-in-bitcoin/', 'Mt. Gox wallets move $1.66 billion in Bitcoin'],
    ['/techhub/techtalk/check-if-a-facebook-security-email-is-really-from-facebook/', 'Check if a Facebook security email is really from Facebook'],
    ['/techhub/techtalk/gemini-cli-is-now-antigravity-cli-the-agy-command/', 'Gemini CLI is now Antigravity CLI: the agy command'],
    ['/techhub/techtalk/pay-indian-shop-qr-codes-from-your-nepali-bank-app/', 'Pay Indian shop QR codes from your Nepali bank app'],
    ['/techhub/techtalk/mistral-admits-a-break-in-at-its-vibe-ai-assistant/', 'Mistral admits a break-in at its Vibe AI assistant']];
  // techtalk:end
  var DATABASES = [
    ['/techhub/postgresql-activity.html', 'PostgreSQL activity'],
    ['/techhub/database-least-privilege.html', 'Least privilege'],
    ['/techhub/sql-data-quality.html', 'SQL data quality checks before importing a CSV'],
    ['/techhub/banking-reconciliation.html', 'Core banking']];
  var SYSTEMS = [
    ['/techhub/#systems', 'All Linux and cloud'],
    ['/techhub/linux-health-checks.html', 'Linux health checks'],
    ['/techhub/aws-vpc-rds.html', 'AWS basics']];
  var CODE = [
    ['/techhub/#code', 'All code and AI'],
    ['/techhub/sql-running-totals.html', 'SQL running totals using window functions'],
    ['/techhub/python-csv.html', 'Python and CSV files'],
    ['/techhub/generative-ai-prompts.html', 'Reliable AI prompts']];
  // The tools' own pages are under /apps/.
  var TOOLS = [
    ['/techhub/#everyday-tools', 'All everyday tools'],
    ['/apps/loan-emi/', 'Loan EMI planner'],
    ['/apps/nepali-date/', 'Nepali date converter'],
    ['/apps/remittance/', 'Remittance helper'],
    ['/apps/nepal-time/', 'Nepal time planner'],
    ['/apps/prazbot/', 'PrazBot'],
    ['/apps/movie-maker/', 'AI Movie Maker'],
    ['/apps/explainer-video/', 'Explainer Video Studio']];
  var body = document.body, here = document.currentScript, PIN = 'techhub-pin', wide = matchMedia('(min-width:1000px)'), pinned = true;
  try { pinned = localStorage.getItem(PIN) !== '0'; } catch (e) {}

  var side = document.createElement('nav'), button = document.createElement('button');
  side.className = 'th-menu'; side.id = 'thMenu'; side.setAttribute('aria-label', 'Tech Hub');
  function links(list, box) {
    list.forEach(function (p) { var a = document.createElement('a'); a.href = p[0]; a.textContent = p[1]; box.append(a); });
  }
  // Groups that share a `set` close each other, so only one is open at a time.
  function group(name, set, box) {
    var d = document.createElement('details'), h = document.createElement('summary');
    h.textContent = name; d.name = set; d.append(h); box.append(d);
    return d;
  }
  var title = document.createElement('b'); title.textContent = 'Tech Hub'; side.append(title);
  links(NEWS, side);
  links(TECHTALK, group('TechTalk', 'th-top', side));
  var databases = group('Databases', 'th-top', side);
  links([['/techhub/#databases', 'All databases']], databases);
  var oracle = group('Oracle', 'th-db', databases), back = document.createElement('button');
  oracle.className = 'oracle';
  links([['/techhub/#oracle', 'All Oracle guides']], oracle);
  // While one Oracle subtopic is open the others step aside, and this button brings them back.
  back.type = 'button'; back.className = 'th-back'; back.textContent = 'All Oracle topics'; oracle.append(back);
  ORACLE.forEach(function (t) {
    var d = group(t.name, 'th-oracle', oracle);
    if (t.course) d.dataset.course = t.name;
    links(t.pages, d);
  });
  back.addEventListener('click', function () { var d = oracle.querySelector('details[open]'); d.open = false; d.firstChild.focus(); });
  links(DATABASES, databases);
  links(SYSTEMS, group('Linux and cloud', 'th-top', side));
  links(CODE, group('Code and AI', 'th-top', side));
  links(TOOLS, group('Everyday tools', 'th-top', side));
  button.type = 'button'; button.className = 'th-slide'; button.setAttribute('aria-controls', 'thMenu');
  button.innerHTML = '<i aria-hidden="true"></i><span>Topics and lessons</span>';
  here.after(button, side);

  function mark() {
    var path = location.pathname.replace(/index\.html$/, ''), all = [].slice.call(side.querySelectorAll('a')), on;
    on = all.find(function (a) { return a.pathname === path && a.hash === location.hash; }) || all.find(function (a) { return a.pathname === path && !a.hash; });
    all.forEach(function (a) { if (a === on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    // Only the groups around the page being read are open.
    side.querySelectorAll('details').forEach(function (d) { d.open = d.contains(on || null); });
  }
  // The page beside the menu is narrower than the window, so its columns follow the room that is left.
  function room() {
    var left = innerWidth - (wide.matches ? (body.classList.contains('side-open') ? 250 : 50) : 0);
    body.classList.toggle('two-cols', left >= 900); body.classList.toggle('toc-beside', left >= 1080);
  }
  function slide(open) {
    body.classList.toggle('side-open', open);
    button.setAttribute('aria-expanded', String(open)); button.title = !wide.matches ? '' : open ? 'Unpin and hide the side menu' : 'Show and pin the side menu';
    room();
  }
  function reset() { slide(pinned && wide.matches); }
  body.classList.add('has-side'); mark(); reset();
  wide.addEventListener('change', reset); addEventListener('resize', room); addEventListener('hashchange', mark);
  button.addEventListener('click', function () {
    var open = !body.classList.contains('side-open');
    if (wide.matches) { pinned = open; try { localStorage.setItem(PIN, open ? '1' : '0'); } catch (e) {} }
    slide(open);
  });
  document.addEventListener('click', function (e) {
    if (!wide.matches && body.classList.contains('side-open') && !button.contains(e.target) && (!side.contains(e.target) || e.target.closest('a'))) slide(false);
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !wide.matches && body.classList.contains('side-open')) { slide(false); button.focus(); } });
})();
