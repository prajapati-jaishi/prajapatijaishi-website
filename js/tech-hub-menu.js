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
      ['/techhub/oracle-sga-pga.html', 'Memory: SGA and PGA']] },
    { name: 'Troubleshooting', pages: [
      ['/oracle/tablespace-full/', 'Tablespace full'],
      ['/oracle/blocking-sessions/', 'Blocking sessions']] },
    { name: 'Interview prep', pages: [
      ['/oracle/dba-interview-questions/', '25 questions and answers'],
      ['/techhub/slow-database-interview.html', 'Slow database scenario'],
      ['/oracle/interview-pack/', 'Senior DBA scenarios']] }
  ];
  var TOP = [['/techhub/', 'All guides']];
  var OTHER = [['/techhub/#databases', 'Databases'], ['/techhub/#systems', 'Linux and cloud'], ['/techhub/#code', 'Code and AI']];
  var TOOLS = [['/techhub/#headlines', 'Trending news'], ['/techhub/#copy-scripts', 'Scripts to copy'], ['/techhub/#interview', 'Interview practice']];
  var body = document.body, here = document.currentScript, PIN = 'techhub-pin', wide = matchMedia('(min-width:1000px)'), pinned = true;
  try { pinned = localStorage.getItem(PIN) !== '0'; } catch (e) {}

  var side = document.createElement('nav'), button = document.createElement('button');
  side.className = 'th-menu'; side.id = 'thMenu'; side.setAttribute('aria-label', 'Tech Hub');
  function heading(text) { var h = document.createElement('b'); h.textContent = text; side.append(h); }
  function links(list, box) {
    list.forEach(function (p) { var a = document.createElement('a'); a.href = p[0]; a.textContent = p[1]; box.append(a); });
  }
  links(TOP, side);
  heading('Oracle');
  links([['/techhub/#oracle', 'All Oracle guides']], side);
  ORACLE.forEach(function (t) {
    var d = document.createElement('details'), h = document.createElement('summary');
    h.textContent = t.name; d.append(h); if (t.course) d.dataset.course = t.name;
    links(t.pages, d); side.append(d);
  });
  heading('Other topics'); links(OTHER, side);
  heading('Tools'); links(TOOLS, side);
  button.type = 'button'; button.className = 'th-slide'; button.setAttribute('aria-controls', 'thMenu');
  button.innerHTML = '<i aria-hidden="true"></i><span>Topics and lessons</span>';
  here.after(button, side);

  function mark() {
    var path = location.pathname.replace(/index\.html$/, ''), all = [].slice.call(side.querySelectorAll('a')), on;
    on = all.find(function (a) { return a.pathname === path && a.hash === location.hash; }) || all.find(function (a) { return a.pathname === path && !a.hash; });
    all.forEach(function (a) { if (a === on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    if (on && on.closest('details')) on.closest('details').open = true; // the subtopic being read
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
