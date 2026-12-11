function loadProgress() {
  try {
    const p = JSON.parse(localStorage.getItem('bsl_progress') || '{}');
    return p && typeof p === 'object' && !Array.isArray(p) ? p : {};
  } catch (e) { return {}; }
}
const state = {
  currentPage: 'home',
  course: null,
  progress: loadProgress(),
  theme: (function () { try { return localStorage.getItem('bsl_theme') || 'dark'; } catch (e) { return 'dark'; } })()
};

const chapters = [
  {id:'ch1', title:'What is Bioinformatics?', icon:'book-open', part:'Foundations', tags:['Biology','Data','History'], desc:'The central dogma, why computation matters, and the landscape of modern genomics.'},
  {id:'ch2', title:'Setting Up Your Environment', icon:'settings', part:'Foundations', tags:['Linux','Conda','WSL'], desc:'WSL, Conda environments, project structure, and documentation with Markdown.'},
  {id:'ch3', title:'Unix Fundamentals', icon:'terminal', part:'Foundations', tags:['Shell','Pipes','grep','awk'], desc:'Navigation, file ops, pipes, redirection, grep, awk, sed — the bioinformatics backbone.'},
  {id:'ch4', title:'Advanced Shell & Scripting', icon:'file-code-2', part:'Foundations', tags:['Bash','Loops','xargs','Make'], desc:'Bash scripts, loops, find/xargs, parallelization, and Makefiles for pipelines.'},
  {id:'ch5', title:'Version Control with Git', icon:'git-branch', part:'Foundations', tags:['Git','GitHub','Branches'], desc:'Repos, commits, branches, merging, .gitignore, and collaborating via GitHub.'},
  {id:'ch6', title:'Python for Bioinformatics', icon:'code-2', part:'Programming', tags:['Biopython','Parsing','Automation'], desc:'Parsing FASTA/FASTQ, Biopython, BLAST, sequence manipulation, and automation.'},
  {id:'ch7', title:'R & Bioconductor', icon:'bar-chart-3', part:'Programming', tags:['ggplot2','dplyr','DESeq2'], desc:'Data wrangling with dplyr, visualization with ggplot2, and Bioconductor packages.'},
  {id:'ch8', title:'Biological Databases', icon:'database', part:'Data & Formats', tags:['NCBI','UniProt','Ensembl'], desc:'NCBI, Ensembl, UniProt, UCSC — how to find, download, and verify biological data.'},
  {id:'ch9', title:'Sequence Formats & QC', icon:'flask-conical', part:'Data & Formats', tags:['FASTA','FASTQ','FastQC'], desc:'FASTA, FASTQ, Phred scores, FastQC, trimming with fastp and Trimmomatic.'},
  {id:'ch10', title:'Sequence Alignment', icon:'crosshair', part:'Data & Formats', tags:['BLAST','BWA','SAM/BAM'], desc:'BLAST, BWA, SAM/BAM format, CIGAR strings, flags, and samtools.'},
  {id:'ch11', title:'Genomic Ranges & BEDTools', icon:'ruler', part:'Data & Formats', tags:['BED','Intervals','Overlaps'], desc:'Coordinate systems, BED format, BEDTools operations, and GenomicRanges in R.'},
  {id:'ch12', title:'RNA-Seq Analysis', icon:'dna', part:'Analysis', tags:['DESeq2','edgeR','Pathways'], desc:'Full RNA-Seq pipeline: QC → alignment → counting → DE → visualization → pathways.'},
  {id:'ch13', title:'Variant Calling', icon:'microscope', part:'Analysis', tags:['GATK','VCF','SNPs'], desc:'GATK best practices, VCF format, genotypes, filtering, and annotation with SnpEff.'},
  {id:'ch14', title:'Reproducibility & Pipelines', icon:'package', part:'Analysis', tags:['Snakemake','Docker','SQLite'], desc:'Snakemake, Nextflow, Docker/Singularity, SQLite, and the reproducibility checklist.'},
  {id:'project1', title:'Project: Mystery Microbe', icon:'flask-conical', part:'Projects', tags:['BLAST','QC','Species ID'], desc:'Identify an unknown bacterial species from raw sequencing data using BLAST.'},
  {id:'project2', title:'Project: RNA-Seq Analysis', icon:'dna', part:'Projects', tags:['STAR','DESeq2','Volcano'], desc:'Full RNA-Seq pipeline on real published data — find dexamethasone-responsive genes.'},
  {id:'project3', title:'Project: Variant Calling', icon:'microscope', part:'Projects', tags:['GATK','VCF','Clinical'], desc:'GATK best practices on NA12878 — call, filter, annotate, and validate variants.'},
  {id:'project4', title:'Project: Single-Cell RNA-Seq', icon:'scan-line', part:'Projects', tags:['Seurat','Scanpy','UMAP','Cell Types'], desc:'Cluster 2,700 human blood cells and annotate cell types using the PBMC 3k dataset.'},
];

document.addEventListener('DOMContentLoaded', () => {
  applyTheme();
  setupNav();
  setupThemeToggle();
  setupMenuBtn();
  setupAuthModal();
  setupCardKeys();
  window.addEventListener('hashchange', onHashChange);
  renderRoute();
  updateProgress();
  refreshIcons();
});

function applyTheme() {
  document.documentElement.setAttribute('data-theme', state.theme);
  const btn = document.getElementById('themeToggle');
  if (btn) btn.innerHTML = state.theme === 'dark' ? '<i data-lucide="sun"></i>' : '<i data-lucide="moon"></i>';
  refreshIcons();
  // Sync Giscus theme
  const giscusFrame = document.querySelector('iframe.giscus-frame');
  if (giscusFrame) {
    giscusFrame.contentWindow.postMessage(
      { giscus: { setConfig: { theme: state.theme === 'dark' ? 'dark_dimmed' : 'light' } } },
      'https://giscus.app'
    );
  }
}

function setupThemeToggle() {
  document.getElementById('themeToggle').addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem('bsl_theme', state.theme);
    applyTheme();
  });
}

/* ===== Hash router, boot safety and progress (step 1, 2, 5) ===== */
const COURSES = {
  bioinfo: 'Bioinformatics Data Skills',
  stats: 'Statistics for Biology',
  aiml: 'AI/ML for Genomics'
};
const COURSE_KEYS = ['bioinfo', 'stats', 'aiml'];
window.COURSES = COURSES;
const TRACKABLE_RE = /^(ch\d+|project\d+|stat\d+|statproject|aiml\d+|aiml-project)$/;
const HOME_TITLE = document.title;
let routeSeq = 0;
let firstRender = true;

function escapeHtml(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
window.escapeHtml = escapeHtml;

function refreshIcons() {
  try { lucide.createIcons(); } catch (e) { /* icons are optional */ }
}

function lsGet(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
function lsSet(key, val) { try { localStorage.setItem(key, val); } catch (e) { /* storage may be blocked */ }
}

function courseOfPage(id) {
  if (!id) return null;
  const m = /^course-(bioinfo|stats|aiml)$/.exec(id);
  if (m) return m[1];
  if (/^aiml/.test(id)) return 'aiml';
  if (/^stat/.test(id)) return 'stats';
  if (/^(ch\d+|project\d+|exam|resources|glossary|cheatsheets)$/.test(id)) return 'bioinfo';
  return null;
}

function savedCourse() {
  const c = lsGet('bsl_course');
  return COURSE_KEYS.includes(c) ? c : 'bioinfo';
}

function setCourse(course) {
  if (!COURSE_KEYS.includes(course)) course = 'bioinfo';
  state.course = course;
  lsSet('bsl_course', course);
  COURSE_KEYS.forEach(k => {
    const n = document.getElementById('nav-' + k);
    if (n) n.style.display = k === course ? '' : 'none';
  });
  const sel = document.getElementById('courseSelector');
  if (sel && sel.value !== course) sel.value = course;
  updateProgress();
}

function parseRoute(hash) {
  let h = String(hash || '').replace(/^#/, '');
  try { h = decodeURIComponent(h); } catch (e) { /* keep raw */ }
  h = h.split('?')[0].replace(/\/+$/, '');
  if (/^verify(\/|$)/.test(h)) h = '/' + h; // legacy #verify/CODE
  h = h.replace(/^\/+/, '');
  if (h === '' || h === 'home') return { id: 'home' };
  let m = /^course\/([^/]+)$/.exec(h);
  if (m) return { id: 'course-' + m[1].toLowerCase() };
  m = /^verify\/([^/]+)$/.exec(h);
  if (m) return { id: 'verify', code: m[1].toUpperCase() };
  m = /^cert-([^/]+)$/.exec(h);
  if (m) return { id: 'cert-' + m[1].toUpperCase(), code: m[1].toUpperCase() };
  return { id: h };
}

function hashFor(page) {
  page = String(page || 'home');
  if (page === 'home') return '#/';
  const m = /^course-(bioinfo|stats|aiml)$/.exec(page);
  if (m) return '#/course/' + m[1];
  return '#/' + page;
}

function navigate(page) {
  const target = hashFor(page);
  const cur = location.hash;
  if (cur === target || (target === '#/' && (cur === '' || cur === '#'))) renderRoute();
  else location.hash = target;
}
window.navigate = navigate;
window.retryRoute = function () { renderRoute(); };

function navLinkFor(id) {
  const links = document.querySelectorAll('#sidebarNav a[data-page]');
  for (const a of links) if (a.dataset.page === id) return a;
  return null;
}

function linkText(a) {
  if (!a) return '';
  const c = a.cloneNode(true);
  c.querySelectorAll('.badge,i,svg').forEach(n => n.remove());
  return c.textContent.replace(/\s+/g, ' ').trim();
}

function knownPage(id) {
  if (id === 'home' || id === 'verify') return true;
  if (/^cert-[A-Za-z0-9]+$/.test(id)) return true;
  return !!navLinkFor(id);
}

function pageTitle(id) {
  if (id === 'home') return '';
  if (/^course-/.test(id)) return (COURSES[id.slice(7)] || 'Course') + ': course overview';
  if (id.indexOf('cert-') === 0) return 'Certificate ' + id.slice(5);
  return linkText(navLinkFor(id)) || id;
}

function updateBreadcrumb(id, title) {
  const bc = document.getElementById('breadcrumb');
  if (!bc) return;
  if (id === 'home') { bc.textContent = 'Home'; return; }
  const course = courseOfPage(id);
  let h = '<a href="#/">Home</a>';
  if (course && id !== 'course-' + course) h += ' / <a href="' + hashFor('course-' + course) + '">' + escapeHtml(COURSES[course]) + '</a>';
  h += ' / <span>' + escapeHtml(title) + '</span>';
  bc.innerHTML = h;
}

function updateNavState(id) {
  const cont = document.getElementById('nav-' + state.course);
  document.querySelectorAll('#sidebarNav a[data-page]').forEach(a => {
    const inCourse = a.closest('#nav-bioinfo, #nav-stats, #nav-aiml');
    const on = (!inCourse || inCourse === cont) && a.dataset.page === id;
    a.classList.toggle('active', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    const done = !!state.progress[a.dataset.page];
    let b = a.querySelector('.badge');
    if (done && !b) {
      b = document.createElement('span');
      b.className = 'badge';
      b.textContent = '\u2713';
      b.setAttribute('aria-label', 'completed');
      a.appendChild(b);
    } else if (!done && b) b.remove();
  });
}

function renderRoute() {
  const el = document.getElementById('content');
  if (!el) return;
  const route = parseRoute(location.hash);
  const id = route.id;
  const seq = ++routeSeq;
  const known = knownPage(id);
  state.currentPage = id;
  state.route = route;
  el.setAttribute('data-route', id);
  el.setAttribute('data-status', 'loading');
  setMenuOpen(false);
  stopExamTimers();
  setCourse((known && courseOfPage(id)) || state.course || savedCourse());
  const title = known ? pageTitle(id) : 'Page not found';
  document.title = title ? title + ' | BioSkills Lab' : HOME_TITLE;
  updateBreadcrumb(known ? id : 'notfound', title || 'Home');
  updateNavState(id);
  const ann = document.getElementById('routeAnnouncer');
  if (ann) ann.textContent = title || 'Home';
  window.scrollTo(0, 0);
  el.scrollTop = 0;
  if (!firstRender) { try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); } }
  firstRender = false;
  if (!known) { renderNotFound(el, id); return; }
  try { loadPage(route, seq); } catch (err) { console.error(err); renderRetry(el); }
}

function renderNotFound(el, id) {
  document.title = 'Page not found | BioSkills Lab';
  const ann = document.getElementById('routeAnnouncer');
  if (ann) ann.textContent = 'Page not found';
  el.setAttribute('data-status', 'notfound');
  el.innerHTML = '<div class="module-page"><div class="module-header"><h1>Page not found</h1><p>We could not find <code>' + escapeHtml(id) + '</code>. The link may be mistyped, or the page may not be published yet.</p></div><p><a class="hero-btn" href="#/" style="display:inline-flex;text-decoration:none;">Go to the home page</a></p></div>';
}

function renderRetry(el) {
  el.setAttribute('data-status', 'error');
  el.innerHTML = '<div class="module-page"><div class="module-header"><h1>Could not load this page</h1><p>The page could not be fetched. Check your connection and try again.</p></div><p><button type="button" class="hero-btn" onclick="retryRoute()">Try again</button></p></div>';
}


// Fetch a fragment. Returns { html } or { kind: 'notfound' | 'error' | 'stale' }.
async function fetchHtml(path, seq) {
  let resp;
  try { resp = await fetch(path); } catch (e) { return { kind: seq === routeSeq ? 'error' : 'stale' }; }
  if (seq !== routeSeq) return { kind: 'stale' };
  if (resp.status === 404 || resp.status === 410) return { kind: 'notfound' };
  if (!resp.ok) return { kind: 'error' };
  let html;
  try { html = await resp.text(); } catch (e) { return { kind: seq === routeSeq ? 'error' : 'stale' }; }
  if (seq !== routeSeq) return { kind: 'stale' };
  return { html: html };
}

function showFetchProblem(el, id, r, seq) {
  if (seq !== routeSeq || r.kind === 'stale') return;
  if (r.kind === 'notfound') renderNotFound(el, id); else renderRetry(el);
}

function fragmentPath(id) {
  if (id.indexOf('stat') === 0) return 'chapters/stats/' + id + '.html';
  if (id.indexOf('aiml') === 0) return 'chapters/aiml/' + id + '.html';
  return 'chapters/' + id + '.html';
}

function setupCardKeys() {
  const content = document.getElementById('content');
  if (content) content.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const t = e.target;
    if (t && t.matches && t.matches('.module-card[tabindex], .section-toggle[tabindex]')) { e.preventDefault(); t.click(); }
  });
  // Mobile drawer backdrop: a click outside the sidebar and the menu button closes the drawer.
  document.addEventListener('click', e => {
    const sb = document.getElementById('sidebar');
    if (sb && sb.classList.contains('open') && !e.target.closest('#sidebar') && !e.target.closest('#menuBtn')) setMenuOpen(false);
  });
}

function loadPage(route, seq) {
  const el = document.getElementById('content');
  const id = route.id;
  const sync = fn => { fn(); if (seq === routeSeq) el.setAttribute('data-status', 'ready'); };
  if (id === 'home') return sync(() => {
    if (typeof window.BSL_UI?.renderHome === 'function') {
      window.BSL_UI.renderHome(el);
    } else {
      renderHome(el);
    }
  });
  if (/^course-/.test(id)) {
    if (typeof window.renderCourseOverview !== 'function' || !COURSES[id.slice(7)]) { renderNotFound(el, id); return; }
    return sync(() => { window.renderCourseOverview(el, id.slice(7)); refreshIcons(); });
  }
  if (id === 'resources') return sync(() => renderResources(el));
  if (id === 'stat-resources') return sync(() => renderStatResources(el));
  if (id === 'stat-glossary') return sync(() => renderStatGlossary(el));
  if (id === 'glossary') return sync(() => renderGlossary(el));
  if (id === 'cheatsheets') return sync(() => renderCheatSheets(el));
  if (id === 'exam') { loadExamPage(el, seq); return; }
  if (id === 'stat-exam') { loadStatExamPage(el, seq); return; }
  if (id.indexOf('cert-') === 0) { loadCertPage(el, id.slice(5), seq); return; }
  if (id === 'verify') {
    sync(() => renderVerify(el));
    if (route.code) {
      const inp = document.getElementById('verifyInput');
      if (inp) { inp.value = route.code; if (typeof window.verifyCert === 'function') window.verifyCert(); }
    }
    return;
  }
  loadFragment(el, id, seq);
}

async function loadFragment(el, id, seq) {
  el.innerHTML = '<div class="module-page"><p role="status">Loading\u2026</p></div>';
  const r = await fetchHtml(fragmentPath(id), seq);
  if (r.kind) { showFetchProblem(el, id, r, seq); return; }
  el.innerHTML = r.html;
  try { initChapterPage(id); } catch (e) { console.error(e); }
  refreshIcons();
  el.setAttribute('data-status', 'ready');
}


function setMenuOpen(open) {
  const sb = document.getElementById('sidebar');
  const btn = document.getElementById('menuBtn');
  if (sb) sb.classList.toggle('open', !!open);
  if (btn) {
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    btn.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
  }
}

function setupMenuBtn() {
  const btn = document.getElementById('menuBtn');
  if (!btn) return;
  btn.addEventListener('click', () => {
    setMenuOpen(!document.getElementById('sidebar').classList.contains('open'));
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && document.getElementById('sidebar').classList.contains('open')) {
      setMenuOpen(false);
      btn.focus();
    }
  });
}

function setupNav() {
  const nav = document.getElementById('sidebarNav');
  if (nav) nav.addEventListener('click', e => { if (e.target.closest('a')) setMenuOpen(false); });
  const sel = document.getElementById('courseSelector');
  if (sel) sel.addEventListener('change', () => navigate('course-' + sel.value));
  // Dummy "#" links inside lesson fragments must not reset the route.
  const content = document.getElementById('content');
  if (content) content.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href="#"]');
    if (a) e.preventDefault();
  });
}

function onHashChange() {
  const h = location.hash;
  // Plain in-page anchors (e.g. #section) are not routes.
  if (h && h !== '#' && !/^#\//.test(h) && !/^#verify(\/|$)/.test(h)) {
    const t = document.getElementById(decodeURIComponent(h.slice(1)));
    if (t) t.scrollIntoView();
    return;
  }
  renderRoute();
}

function courseTrackables(course) {
  const nav = document.getElementById('nav-' + course);
  const ids = [];
  if (!nav) return ids;
  nav.querySelectorAll('a[data-page]').forEach(a => {
    const p = a.dataset.page;
    if (TRACKABLE_RE.test(p) && !ids.includes(p)) ids.push(p);
  });
  return ids;
}
window.courseTrackables = courseTrackables;

function updateProgress() {
  const ids = courseTrackables(state.course || savedCourse());
  const done = ids.filter(i => state.progress[i]).length;
  const pct = ids.length ? Math.round((done / ids.length) * 100) : 0;
  const t = document.getElementById('progressText');
  const b = document.getElementById('progressBar');
  const w = document.getElementById('progressWrap');
  if (t) t.textContent = pct + '%';
  if (b) b.style.width = pct + '%';
  if (w) w.setAttribute('aria-valuenow', String(pct));
  if (t) t.title = done + ' of ' + ids.length + ' completed';
}

function ensureMarkComplete(chId) {
  if (!TRACKABLE_RE.test(chId) || document.getElementById('markComplete')) return;
  const root = document.getElementById('lesson') || document.querySelector('#content .tab-content') || document.querySelector('#content .module-page') || document.getElementById('content');
  if (!root) return;
  const wrap = document.createElement('div');
  wrap.style.cssText = 'margin-top:2rem;text-align:center;';
  wrap.innerHTML = '<button type="button" id="markComplete" class="hero-btn">Mark as complete</button>';
  root.appendChild(wrap);
}

function appendBookCard(chId) {
  if (!TRACKABLE_RE.test(chId)) return;
  const root = document.getElementById('lesson') || document.querySelector('#content .tab-content') || document.querySelector('#content .module-page') || document.getElementById('content');
  if (!root || root.querySelector('.book-card')) return;
  const card = document.createElement('aside');
  card.className = 'book-card';
  card.setAttribute('aria-label', 'About the book');
  card.innerHTML = '<img class="book-card-cover" src="img/book-cover.jpg" width="80" height="120" loading="lazy" alt="Cover of the book Artificial Intelligence for Biology: How Machines Learned to Read, and Rewrite, Life">' +
    '<div class="book-card-body">' +
    '<h3 class="book-card-title">Artificial Intelligence for Biology: How Machines Learned to Read, and Rewrite, Life</h3>' +
    '<p class="book-card-author">by Aadil Rashid Bhat, PhD</p>' +
    '<p class="book-card-text">A book about how machine learning is changing the way we read and rewrite biology.</p>' +
    '<a class="book-card-btn" href="https://www.amazon.com/dp/B0HC7P65QM" target="_blank" rel="noopener">View on Amazon</a>' +
    '</div>';
  root.appendChild(card);
}

function initChapterPage(chId) {
  document.querySelectorAll('#content .tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#content .tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('#content .tab-content').forEach(c => c.classList.remove('active'));
      btn.classList.add('active');
      const target = document.getElementById(btn.dataset.tab);
      if (target) target.classList.add('active');
    });
  });
  document.querySelectorAll('#content .terminal').forEach(t => initTerminal(t));
  document.querySelectorAll('#content .quiz-container').forEach(q => initQuiz(q, chId));
  const forum = document.getElementById('forum');
  if (forum) initForum(forum, chId);
  ensureMarkComplete(chId);
  appendBookCard(chId);
  const completeBtn = document.getElementById('markComplete');
  if (completeBtn) {
    if (state.progress[chId]) { completeBtn.textContent = '\u2713 Completed'; completeBtn.style.opacity = '.7'; }
    completeBtn.addEventListener('click', () => {
      state.progress[chId] = 100;
      lsSet('bsl_progress', JSON.stringify(state.progress));
      completeBtn.textContent = '\u2713 Completed';
      completeBtn.style.opacity = '.7';
      updateProgress();
      updateNavState(state.currentPage);
    });
  }
}


function renderHome(el) {
  let cards = chapters.map(ch => {
    const pct = state.progress[ch.id] || 0;
    return `<div class="module-card" data-part="${ch.part}" role="link" tabindex="0" onclick="navigate('${ch.id}')">
      <div class="icon"><i data-lucide="${ch.icon}"></i></div>
      <h3>${ch.title}</h3>
      <p class="card-desc">${ch.desc}</p>
      <div style="margin-top:auto;">${ch.tags.map(t => `<span class="tag">${t}</span>`).join('')}</div>
      <div class="progress-mini"><div class="progress-mini-fill" style="width:${pct}%"></div></div>
    </div>`;
  }).join('');

  el.innerHTML = `
    <div class="hero">
      <div class="hero-deco"><canvas id="helixCanvas" width="200" height="60"></canvas></div>
      <h1>Welcome to <span class="brand-bio">BioSkills</span> <span class="brand-rest">Lab</span></h1>
      <p>Three free courses on bioinformatics, statistics for biology and AI for genomics, with interactive lessons, a built-in Linux terminal simulator, quizzes and hands-on projects on real genomic data.</p>
      <div style="display:flex;gap:1rem;justify-content:center;flex-wrap:wrap;margin-top:1.5rem;">
        <button class="hero-btn" onclick="navigate('ch1')"><i data-lucide="play" style="width:18px;height:18px;"></i> Start Learning</button>
        <button class="hero-btn" onclick="navigate('resources')" style="background:var(--bg-card);color:var(--text);border:1px solid var(--border);"><i data-lucide="library" style="width:18px;height:18px;"></i> Resources</button>
      </div>
    </div>

    <!-- BOOK BANNER -->
    <div style="display:flex;align-items:center;gap:2rem;flex-wrap:wrap;background:linear-gradient(135deg,rgba(56,189,248,.07),rgba(167,139,250,.07));border:1px solid var(--border);border-radius:14px;padding:1.5rem 2rem;margin-bottom:2rem;">
      <img src="img/book-cover.jpg" alt="Artificial Intelligence for Biology book cover" style="width:90px;border-radius:6px;box-shadow:0 4px 20px rgba(0,0,0,.4);flex-shrink:0;">
      <div style="flex:1;min-width:200px;">
        <p style="font-size:.7rem;text-transform:uppercase;letter-spacing:.1em;color:var(--accent);margin-bottom:.25rem;">New Book</p>
        <h3 style="font-size:1.05rem;margin-bottom:.25rem;">Artificial Intelligence for Biology</h3>
        <p style="font-size:.82rem;color:var(--text-muted);margin-bottom:.75rem;"><em>How Machines Learned to Read, and Rewrite, Life</em> — by Aadil Rashid Bhat, PhD</p>
        <a href="https://www.amazon.com/dp/B0HC7P65QM" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;gap:.4rem;padding:.5rem 1.1rem;background:var(--accent);color:#0f172a;border-radius:8px;font-weight:600;font-size:.82rem;text-decoration:none;"><i data-lucide="shopping-cart" style="width:14px;height:14px;"></i> Buy on Amazon</a>
      </div>
    </div>

    <!-- STATS BAR -->
    <div style="display:flex;justify-content:center;gap:2rem;flex-wrap:wrap;margin-bottom:2rem;padding:1rem 0;border-bottom:1px solid var(--border);">
      <div style="display:flex;align-items:center;gap:.5rem;"><span style="font-size:1.5rem;font-weight:800;color:var(--accent);">44</span><span style="font-size:.8rem;color:var(--text-muted);">Chapters</span></div>
      <div style="width:1px;background:var(--border);"></div>
      <div style="display:flex;align-items:center;gap:.5rem;"><span style="font-size:1.5rem;font-weight:800;color:var(--purple);">303</span><span style="font-size:.8rem;color:var(--text-muted);">Quiz questions</span></div>
      <div style="width:1px;background:var(--border);"></div>
      <div style="display:flex;align-items:center;gap:.5rem;"><span style="font-size:1.5rem;font-weight:800;color:var(--green);">6</span><span style="font-size:.8rem;color:var(--text-muted);">Projects</span></div>
      <div style="width:1px;background:var(--border);"></div>
      <div style="display:flex;align-items:center;gap:.5rem;"><span style="font-size:1.5rem;font-weight:800;color:var(--orange);">Free</span><span style="font-size:.8rem;color:var(--text-muted);">Forever</span></div>
    </div>

    <!-- TRY IT LIVE -->
    <div style="background:var(--bg-card);border:1px solid var(--border);border-radius:12px;padding:1.5rem;margin-bottom:2rem;">
      <h3 style="margin-bottom:.75rem;display:flex;align-items:center;gap:.5rem;"><i data-lucide="terminal" style="width:20px;height:20px;color:var(--green);"></i> Try It Live — Interactive Terminal</h3>
      <p style="color:var(--text-muted);font-size:.85rem;margin-bottom:1rem;">Practice real bioinformatics commands right in your browser. Type <code>help</code> to start, or try <code>grep -c ">" sequences.fasta</code></p>
      <div class="terminal">
        <div class="terminal-bar"><div class="dot r"></div><div class="dot y"></div><div class="dot g"></div><span class="title">biolab — bash</span></div>
        <div class="terminal-body">
          <div class="line output">Welcome! Files: sequences.fasta, reads.fastq, genes.bed, counts.tsv</div>
          <div class="line output">────────────────────────────────────────────────</div>
          <div class="terminal-input-line"><span class="prompt">user@biolab:~$</span><input type="text" class="terminal-input"></div>
        </div>
      </div>
    </div>

    <h2 style="margin-bottom:1rem;font-size:1.2rem;display:flex;align-items:center;gap:.5rem;"><i data-lucide="layers" style="width:20px;height:20px;color:var(--accent);"></i> Courses</h2>
    <div class="modules-grid" style="grid-template-columns:repeat(auto-fill,minmax(250px,1fr));margin-bottom:2rem;">
      <div class="module-card" data-part="Foundations" role="link" tabindex="0" onclick="navigate('course-bioinfo')" style="border-left:3px solid var(--accent);">
        <div class="icon"><i data-lucide="dna"></i></div>
        <h3>Bioinformatics Data Skills</h3>
        <p class="card-desc">Unix, Python, R, file formats, alignment, RNA-Seq, variant calling and reproducible pipelines.</p>
        <div style="margin-top:auto;display:flex;gap:.5rem;flex-wrap:wrap;">
          <span class="tag">14 Chapters</span><span class="tag">4 Projects</span><span class="tag">Exam &amp; certificate</span>
        </div>
      </div>
      <div class="module-card" data-part="Programming" role="link" tabindex="0" onclick="navigate('course-stats')" style="border-left:3px solid var(--purple);">
        <div class="icon"><i data-lucide="bar-chart-3"></i></div>
        <h3>Statistics for Biology</h3>
        <p class="card-desc">Distributions, confidence intervals, p-values, regression, PCA and experimental design. No heavy math.</p>
        <div style="margin-top:auto;display:flex;gap:.5rem;flex-wrap:wrap;">
          <span class="tag">15 Chapters</span><span class="tag">1 Project</span><span class="tag">Exam &amp; certificate</span>
        </div>
      </div>
      <div class="module-card" data-part="Data & Formats" role="link" tabindex="0" onclick="navigate('course-aiml')" style="border-left:3px solid var(--green);">
        <div class="icon"><i data-lucide="cpu"></i></div>
        <h3>AI/ML for Genomics</h3>
        <p class="card-desc">Classifiers, neural networks, VAEs, single-cell models, DNA language models and AlphaGenome, ending with a capstone.</p>
        <div style="margin-top:auto;display:flex;gap:.5rem;flex-wrap:wrap;">
          <span class="tag">15 Chapters</span><span class="tag">1 Capstone</span><span class="tag">No exam</span>
        </div>
      </div>
    </div>

    <div class="section-toggle" role="button" tabindex="0" aria-controls="bio-chapters" aria-expanded="true" onclick="toggleSection('bio-chapters')">
      <h2 style="margin:0;font-size:1rem;display:flex;align-items:center;gap:.5rem;"><i data-lucide="layers" style="width:16px;height:16px;color:var(--accent);"></i> Bioinformatics Chapters</h2>
      <i data-lucide="chevron-down" class="toggle-icon open" style="width:16px;height:16px;color:var(--text-muted);"></i>
    </div>
    <div class="section-body" id="bio-chapters" style="max-height:9999px;opacity:1;">
      <div class="modules-grid" style="padding-top:.75rem;">${cards}</div>
    </div>
    <div class="section-toggle" role="button" tabindex="0" aria-controls="quick-access" aria-expanded="false" onclick="toggleSection('quick-access')">
      <h2 style="margin:0;font-size:1rem;display:flex;align-items:center;gap:.5rem;"><i data-lucide="bookmark" style="width:16px;height:16px;color:var(--accent);"></i> Quick Access</h2>
      <i data-lucide="chevron-down" class="toggle-icon" style="width:16px;height:16px;color:var(--text-muted);"></i>
    </div>
    <div class="section-body collapsed" id="quick-access" style="max-height:0;">
      <div class="modules-grid" style="padding-top:.75rem;">
        <div class="module-card" role="link" tabindex="0" onclick="navigate('resources')"><div class="icon"><i data-lucide="library"></i></div><h3>Resource Library</h3><p class="card-desc">Curated books, courses, databases, tools.</p></div>
        <div class="module-card" role="link" tabindex="0" onclick="navigate('glossary')"><div class="icon"><i data-lucide="scroll-text"></i></div><h3>Glossary</h3><p class="card-desc">50+ searchable bioinformatics terms.</p></div>
        <div class="module-card" role="link" tabindex="0" onclick="navigate('cheatsheets')"><div class="icon"><i data-lucide="clipboard-list"></i></div><h3>Cheat Sheets</h3><p class="card-desc">Unix, samtools, R, Python quick refs.</p></div>
      </div>
    </div>

    <!-- EMAIL CAPTURE -->
    <div style="margin-top:2rem;padding:2rem;background:linear-gradient(135deg,rgba(56,189,248,.06),rgba(167,139,250,.06));border:1px solid var(--border);border-radius:12px;text-align:center;">
      <h3 style="margin-bottom:.5rem;display:flex;align-items:center;justify-content:center;gap:.5rem;"><i data-lucide="mail" style="width:22px;height:22px;color:var(--accent);"></i> Stay Updated</h3>
      <p style="color:var(--text-muted);font-size:.9rem;margin-bottom:1rem;">Get notified when we add new chapters, datasets, and advanced projects.</p>
      <div style="display:flex;gap:.5rem;max-width:450px;margin:0 auto;flex-wrap:wrap;justify-content:center;">
        <input type="email" id="emailCapture" placeholder="your@email.com" style="flex:1;min-width:200px;padding:.65rem 1rem;background:var(--bg-card);border:1px solid var(--border);border-radius:8px;color:var(--text);font-size:.9rem;">
        <button onclick="captureEmail()" style="padding:.65rem 1.25rem;background:var(--accent);color:#0f172a;border:none;border-radius:8px;font-weight:600;cursor:pointer;font-size:.9rem;">Subscribe</button>
      </div>
      <div id="emailMsg" style="margin-top:.5rem;font-size:.8rem;"></div>
      <p style="color:var(--text-muted);font-size:.7rem;margin-top:.5rem;">No spam. Unsubscribe anytime.</p>
    </div>

    <div class="section-toggle" role="button" tabindex="0" aria-controls="learning-outcomes" aria-expanded="false" onclick="toggleSection('learning-outcomes')" style="margin-top:2rem;">
      <h2 style="margin:0;font-size:1rem;display:flex;align-items:center;gap:.5rem;"><i data-lucide="target" style="width:16px;height:16px;color:var(--green);"></i> What You Will Learn</h2>
      <i data-lucide="chevron-down" class="toggle-icon" style="width:16px;height:16px;color:var(--text-muted);"></i>
    </div>
    <div class="section-body collapsed" id="learning-outcomes" style="max-height:0;">
      <div style="padding:1.5rem;background:var(--bg-card);border:1px solid var(--border);border-radius:12px;margin-top:.5rem;">
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:.75rem;">
          <div style="display:flex;gap:.5rem;align-items:start;font-size:.85rem;"><i data-lucide="check-circle" style="width:18px;height:18px;color:var(--green);flex-shrink:0;margin-top:2px;"></i> Navigate Linux and process files with grep, awk, sed, and pipes</div>
          <div style="display:flex;gap:.5rem;align-items:start;font-size:.85rem;"><i data-lucide="check-circle" style="width:18px;height:18px;color:var(--green);flex-shrink:0;margin-top:2px;"></i> Parse FASTA/FASTQ files and automate tasks with Python and Biopython</div>
          <div style="display:flex;gap:.5rem;align-items:start;font-size:.85rem;"><i data-lucide="check-circle" style="width:18px;height:18px;color:var(--green);flex-shrink:0;margin-top:2px;"></i> Visualize data and run DE analysis with R, ggplot2, and DESeq2</div>
          <div style="display:flex;gap:.5rem;align-items:start;font-size:.85rem;"><i data-lucide="check-circle" style="width:18px;height:18px;color:var(--green);flex-shrink:0;margin-top:2px;"></i> Align reads with BWA/STAR and manipulate BAM files with samtools</div>
          <div style="display:flex;gap:.5rem;align-items:start;font-size:.85rem;"><i data-lucide="check-circle" style="width:18px;height:18px;color:var(--green);flex-shrink:0;margin-top:2px;"></i> Call variants with GATK and annotate VCF files</div>
          <div style="display:flex;gap:.5rem;align-items:start;font-size:.85rem;"><i data-lucide="check-circle" style="width:18px;height:18px;color:var(--green);flex-shrink:0;margin-top:2px;"></i> Build reproducible pipelines with Snakemake, Git, and Docker</div>
        </div>
      </div>
    </div>

    <div class="section-toggle" role="button" tabindex="0" aria-controls="roadmap" aria-expanded="false" onclick="toggleSection('roadmap')" style="margin-top:2rem;">
      <h2 style="margin:0;font-size:1rem;display:flex;align-items:center;gap:.5rem;"><i data-lucide="map" style="width:16px;height:16px;color:var(--accent);"></i> Learning Roadmap</h2>
      <i data-lucide="chevron-down" class="toggle-icon" style="width:16px;height:16px;color:var(--text-muted);"></i>
    </div>
    <div class="section-body collapsed" id="roadmap" style="max-height:0;">
      <div style="padding:1.5rem;background:var(--bg-card);border:1px solid var(--border);border-radius:12px;margin-top:.5rem;">
        <div style="position:relative;padding-left:2rem;">
          <div style="position:absolute;left:.55rem;top:0;bottom:0;width:2px;background:var(--border);"></div>
          <div style="margin-bottom:1.25rem;position:relative;"><div style="position:absolute;left:-1.65rem;top:.15rem;width:12px;height:12px;border-radius:50%;background:var(--accent);"></div><div style="font-weight:700;font-size:.9rem;color:var(--accent);">Phase 1: Foundations</div><div style="font-size:.8rem;color:var(--text-muted);">Unix, Shell scripting, Git, Project setup</div></div>
          <div style="margin-bottom:1.25rem;position:relative;"><div style="position:absolute;left:-1.65rem;top:.15rem;width:12px;height:12px;border-radius:50%;background:var(--purple);"></div><div style="font-weight:700;font-size:.9rem;color:var(--purple);">Phase 2: Programming</div><div style="font-size:.8rem;color:var(--text-muted);">Python + Biopython, R + ggplot2 + Bioconductor</div></div>
          <div style="margin-bottom:1.25rem;position:relative;"><div style="position:absolute;left:-1.65rem;top:.15rem;width:12px;height:12px;border-radius:50%;background:var(--green);"></div><div style="font-weight:700;font-size:.9rem;color:var(--green);">Phase 3: Data and Formats</div><div style="font-size:.8rem;color:var(--text-muted);">FASTA/FASTQ, QC, Alignment (SAM/BAM), Genomic ranges</div></div>
          <div style="position:relative;"><div style="position:absolute;left:-1.65rem;top:.15rem;width:12px;height:12px;border-radius:50%;background:var(--orange);"></div><div style="font-weight:700;font-size:.9rem;color:var(--orange);">Phase 4: Real Analysis</div><div style="font-size:.8rem;color:var(--text-muted);">RNA-Seq, Variant calling, Reproducible pipelines</div></div>
        </div>
      </div>
    </div>

    <div class="section-toggle" role="button" tabindex="0" aria-controls="mistakes" aria-expanded="false" onclick="toggleSection('mistakes')" style="margin-top:2rem;">
      <h2 style="margin:0;font-size:1rem;display:flex;align-items:center;gap:.5rem;"><i data-lucide="alert-triangle" style="width:16px;height:16px;color:var(--orange);"></i> Common Beginner Mistakes</h2>
      <i data-lucide="chevron-down" class="toggle-icon" style="width:16px;height:16px;color:var(--text-muted);"></i>
    </div>
    <div class="section-body collapsed" id="mistakes" style="max-height:0;">
      <div style="padding:1.5rem;background:var(--bg-card);border:1px solid var(--border);border-radius:12px;margin-top:.5rem;">
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:.75rem;">
          <div style="display:flex;gap:.5rem;align-items:start;font-size:.85rem;"><i data-lucide="x-circle" style="width:18px;height:18px;color:var(--red);flex-shrink:0;margin-top:2px;"></i> Confusing FASTA and FASTQ formats</div>
          <div style="display:flex;gap:.5rem;align-items:start;font-size:.85rem;"><i data-lucide="x-circle" style="width:18px;height:18px;color:var(--red);flex-shrink:0;margin-top:2px;"></i> Using the wrong reference genome build (hg19 vs hg38)</div>
          <div style="display:flex;gap:.5rem;align-items:start;font-size:.85rem;"><i data-lucide="x-circle" style="width:18px;height:18px;color:var(--red);flex-shrink:0;margin-top:2px;"></i> Mixing up 0-based (BED) and 1-based (VCF/GFF) coordinates</div>
          <div style="display:flex;gap:.5rem;align-items:start;font-size:.85rem;"><i data-lucide="x-circle" style="width:18px;height:18px;color:var(--red);flex-shrink:0;margin-top:2px;"></i> Using raw p-values instead of adjusted p-values (FDR)</div>
          <div style="display:flex;gap:.5rem;align-items:start;font-size:.85rem;"><i data-lucide="x-circle" style="width:18px;height:18px;color:var(--red);flex-shrink:0;margin-top:2px;"></i> Feeding normalized counts to DESeq2 (it needs raw counts)</div>
          <div style="display:flex;gap:.5rem;align-items:start;font-size:.85rem;"><i data-lucide="x-circle" style="width:18px;height:18px;color:var(--red);flex-shrink:0;margin-top:2px;"></i> Modifying raw data files instead of treating them as read-only</div>
        </div>
      </div>
    </div>

    <!-- BUILT BY -->
    <div style="margin-top:2rem;padding:1.5rem;background:var(--bg-card);border:1px solid var(--border);border-radius:12px;display:flex;gap:1.5rem;align-items:center;flex-wrap:wrap;">
      <div style="width:64px;height:64px;border-radius:50%;background:linear-gradient(135deg,var(--accent),var(--purple));display:flex;align-items:center;justify-content:center;font-size:1.5rem;font-weight:800;color:#fff;flex-shrink:0;">AB</div>
      <div style="flex:1;min-width:200px;">
        <h3 style="font-size:1rem;margin-bottom:.25rem;">Built by Aadil Rashid Bhat, PhD</h3>
        <p style="font-size:.85rem;color:var(--text-muted);margin-bottom:.5rem;">Bioinformatics developer and educator. Passionate about making genomics accessible to everyone.</p>
        <div style="display:flex;gap:1rem;flex-wrap:wrap;align-items:center;"><a href="mailto:contact@bioskillslab.dev" style="font-size:.8rem;display:flex;align-items:center;gap:.3rem;"><i data-lucide="mail" style="width:14px;height:14px;"></i> contact@bioskillslab.dev</a><a href="https://www.linkedin.com/in/aadil-bhat-phd-ba212b12a/" target="_blank" rel="noopener" style="font-size:.8rem;display:flex;align-items:center;gap:.3rem;color:var(--accent);"><i data-lucide="external-link" style="width:14px;height:14px;"></i> LinkedIn</a><a href="https://razorpay.me/@bioskillslab" target="_blank" rel="noopener" style="font-size:.8rem;display:flex;align-items:center;gap:.3rem;color:var(--orange);"><i data-lucide="coffee" style="width:14px;height:14px;"></i> Support this project</a></div>
      </div>
    </div>
  `;
  refreshIcons();
  // Init homepage terminal
  document.querySelectorAll('#content .terminal').forEach(t => {
    if (!t.dataset.init) { initTerminal(t); t.dataset.init = 'true'; }
  });
  setTimeout(initHelixCanvas, 50);
}

function renderResources(el) {
  el.innerHTML = `<div class="module-page"><div class="module-header"><h1><i data-lucide="library" style="width:28px;height:28px;display:inline;vertical-align:middle;margin-right:.5rem;"></i> Resource Library</h1></div>
  <div class="lesson">
  <h2>Books</h2>
  <ul>
    <li><strong>Bioinformatics Data Skills</strong> — Vince Buffalo (O'Reilly) — The practical skills bible</li>
    <li><strong>Biological Sequence Analysis</strong> — Durbin et al. — HMMs, alignments, probabilistic models</li>
    <li><strong>Bioinformatics and Functional Genomics</strong> — Pevsner — Full-scope textbook</li>
    <li><strong>R for Data Science</strong> — Wickham &amp; Grolemund — Essential R skills</li>
    <li><strong>Python for Biologists</strong> — Martin Jones — Gentle Python intro for biologists</li>
    <li><strong>The Biostar Handbook</strong> — Istvan Albert — Practical genomics guide</li>
    <li><strong>An Introduction to Statistical Learning (ISLR)</strong> — James et al. — ML foundations</li>
    <li><strong>Computational Biology: A Hypertextbook</strong> — Kelley &amp; Didulo — Modern intro</li>
  </ul>
  <h2>Online Courses</h2>
  <ul>
    <li><a href="https://www.coursera.org/specializations/genomic-data-science" target="_blank" rel="noopener">Genomic Data Science Specialization</a> — Johns Hopkins / Coursera</li>
    <li><a href="https://rosalind.info" target="_blank" rel="noopener">Rosalind</a> — Learn bioinformatics through problem solving</li>
    <li><a href="https://sandbox.bio" target="_blank" rel="noopener">sandbox.bio</a> — Interactive bioinformatics tutorials in browser</li>
    <li><a href="https://www.edx.org/learn/bioinformatics" target="_blank" rel="noopener">edX Bioinformatics courses</a></li>
    <li><a href="https://training.galaxyproject.org" target="_blank" rel="noopener">Galaxy Training Network</a> — Free tutorials</li>
    <li><a href="https://www.bioinformatics.org/wiki/Main_Page" target="_blank" rel="noopener">Bioinformatics.org</a> — Community wiki</li>
  </ul>
  <h2>Key Databases</h2>
  <ul>
    <li><a href="https://www.ncbi.nlm.nih.gov/" target="_blank" rel="noopener">NCBI</a> — GenBank, PubMed, SRA, GEO</li>
    <li><a href="https://www.uniprot.org/" target="_blank" rel="noopener">UniProt</a> — Protein sequences &amp; annotation</li>
    <li><a href="https://www.ensembl.org/" target="_blank" rel="noopener">Ensembl</a> — Genome browser &amp; annotation</li>
    <li><a href="https://genome.ucsc.edu/" target="_blank" rel="noopener">UCSC Genome Browser</a></li>
    <li><a href="https://www.ebi.ac.uk/" target="_blank" rel="noopener">EMBL-EBI</a> — European bioinformatics hub</li>
    <li><a href="https://www.rcsb.org/" target="_blank" rel="noopener">PDB</a> — Protein 3D structures</li>
  </ul>
  <h2>Essential Tools</h2>
  <ul>
    <li><strong>samtools</strong> — SAM/BAM manipulation</li>
    <li><strong>BEDTools</strong> — Genomic interval operations</li>
    <li><strong>BLAST+</strong> — Sequence similarity search</li>
    <li><strong>BWA / Bowtie2</strong> — Short read alignment</li>
    <li><strong>GATK</strong> — Variant calling</li>
    <li><strong>FastQC / MultiQC</strong> — Quality control</li>
    <li><strong>Trimmomatic / fastp</strong> — Read trimming</li>
    <li><strong>DESeq2 / edgeR</strong> — Differential expression</li>
    <li><strong>Snakemake / Nextflow</strong> — Workflow managers</li>
    <li><strong>IGV</strong> — Integrative Genomics Viewer</li>
  </ul>
  <h2>Communities</h2>
  <ul>
    <li><a href="https://www.biostars.org/" target="_blank" rel="noopener">Biostars</a> — Q&amp;A forum</li>
    <li><a href="https://www.seqanswers.com/" target="_blank" rel="noopener">SEQanswers</a> — Sequencing community</li>
    <li><a href="https://www.reddit.com/r/bioinformatics/" target="_blank" rel="noopener">r/bioinformatics</a> — Reddit community</li>
  </ul>
  </div></div>`;
  refreshIcons();
}

function renderGlossary(el) {
  const terms = [
    ['Alignment','Arranging sequences to identify regions of similarity, indicating functional, structural, or evolutionary relationships.'],
    ['Annotation','Adding biological information (gene names, functions) to a genome sequence.'],
    ['BAM','Binary version of SAM format. Compressed, indexed, efficient for storage and random access.'],
    ['Base Quality (Phred Score)','A score Q = -10 log₁₀(P) where P is the probability of an incorrect base call. Q30 = 99.9% accuracy.'],
    ['BED','Tab-delimited format for genomic intervals: chrom, start, end (0-based, half-open).'],
    ['Bioconductor','R-based open-source project for genomic data analysis with 2000+ packages.'],
    ['BLAST','Basic Local Alignment Search Tool — finds regions of similarity between sequences.'],
    ['Bowtie2','Fast short-read aligner for aligning sequencing reads to a reference genome.'],
    ['BWA','Burrows-Wheeler Aligner — maps low-divergent sequences against a large reference genome.'],
    ['CIGAR String','Compact representation of how a read aligns to a reference (e.g., 50M2I48M).'],
    ['Conda','Package and environment manager widely used in bioinformatics.'],
    ['Contig','A contiguous sequence assembled from overlapping reads.'],
    ['Coverage/Depth','Average number of reads covering each base in a genome.'],
    ['DESeq2','R/Bioconductor package for differential gene expression analysis from RNA-Seq count data.'],
    ['Differential Expression','Statistical identification of genes with significantly different expression levels between conditions.'],
    ['DNA','Deoxyribonucleic acid — the molecule carrying genetic instructions.'],
    ['FASTA','Text format for nucleotide/protein sequences. Header line starts with >, followed by sequence.'],
    ['FASTQ','Extension of FASTA that includes quality scores for each base. Standard for sequencing output.'],
    ['FastQC','Quality control tool for high-throughput sequencing data.'],
    ['GATK','Genome Analysis Toolkit — industry-standard variant calling pipeline.'],
    ['GFF/GTF','General Feature Format — tab-delimited format for describing genes and other features.'],
    ['Genome','The complete set of DNA in an organism, including all genes and non-coding sequences.'],
    ['GenomicRanges','Bioconductor package for representing and manipulating genomic intervals.'],
    ['GRCh38/hg38','Current human reference genome assembly.'],
    ['Homology','Similarity due to shared ancestry between sequences or structures.'],
    ['IGV','Integrative Genomics Viewer — visualization tool for genomic data.'],
    ['Indel','Insertion or deletion mutation in a DNA sequence.'],
    ['k-mer','A subsequence of length k from a biological sequence.'],
    ['Mapping Quality (MAPQ)','Confidence that a read is mapped to the correct position. MAPQ = -10 log₁₀(P).'],
    ['NCBI','National Center for Biotechnology Information — major US bioinformatics resource.'],
    ['Next-Generation Sequencing (NGS)','High-throughput sequencing technologies (Illumina, PacBio, Nanopore).'],
    ['Ortholog','Genes in different species that evolved from a common ancestor by speciation.'],
    ['Paired-End Reads','Sequencing both ends of a DNA fragment, providing better alignment and structural info.'],
    ['Paralog','Genes related by duplication within a genome.'],
    ['PCR','Polymerase Chain Reaction — method to amplify specific DNA segments.'],
    ['Pipeline','A series of computational steps chained together to process data.'],
    ['Read','A short DNA sequence produced by a sequencing machine.'],
    ['Reference Genome','A representative example of a species genome used as a standard for alignment.'],
    ['RNA','Ribonucleic acid — molecule involved in coding, decoding, regulation of gene expression.'],
    ['RNA-Seq','Sequencing of RNA to measure gene expression levels across the transcriptome.'],
    ['SAM','Sequence Alignment/Map format — tab-delimited text format for storing read alignments.'],
    ['Scaffold','Ordered and oriented contigs with gaps of estimated size.'],
    ['SNP','Single Nucleotide Polymorphism — a variation at a single position in DNA.'],
    ['Transcriptome','The complete set of RNA transcripts produced by the genome at a given time.'],
    ['Trimming','Removing low-quality bases or adapter sequences from sequencing reads.'],
    ['UniProt','Protein sequence and functional information database.'],
    ['VCF','Variant Call Format — standard for storing gene sequence variations.'],
    ['Variant','A difference between a sample sequence and the reference genome.'],
  ];
  const rows = terms.map(([t,d]) => `<tr><td><strong>${t}</strong></td><td>${d}</td></tr>`).join('');
  el.innerHTML = `<div class="module-page"><div class="module-header"><h1><i data-lucide="scroll-text" style="width:28px;height:28px;display:inline;vertical-align:middle;margin-right:.5rem;"></i> Glossary</h1></div>
  <input type="text" id="glossarySearch" placeholder="Search terms..." style="width:100%;padding:.75rem 1rem;background:var(--bg-card);border:1px solid var(--border);border-radius:8px;color:var(--text);font-size:.9rem;margin-bottom:1rem;">
  <table style="width:100%;border-collapse:collapse;" id="glossaryTable">
  <thead><tr><th style="text-align:left;padding:.75rem;border-bottom:2px solid var(--border);width:200px;">Term</th><th style="text-align:left;padding:.75rem;border-bottom:2px solid var(--border);">Definition</th></tr></thead>
  <tbody>${rows}</tbody></table></div>`;
  document.getElementById('glossarySearch').addEventListener('input', e => {
    const q = e.target.value.toLowerCase();
    document.querySelectorAll('#glossaryTable tbody tr').forEach(r => {
      r.style.display = r.textContent.toLowerCase().includes(q) ? '' : 'none';
    });
  });
  refreshIcons();
}

function renderCheatSheets(el) {
  el.innerHTML = `<div class="module-page"><div class="module-header"><h1><i data-lucide="clipboard-list" style="width:28px;height:28px;display:inline;vertical-align:middle;margin-right:.5rem;"></i> Cheat Sheets</h1></div>
  <div class="lesson">
  <h2>Unix/Bash Essentials</h2>
  <pre><code># Navigation
pwd                    # Print working directory
ls -lah                # List files (long, all, human-readable)
cd /path/to/dir        # Change directory
mkdir -p dir/subdir    # Create nested directories

# File Operations
cp src dest            # Copy file
mv src dest            # Move/rename
rm -r dir              # Remove directory recursively
cat file.txt           # Print file contents
head -n 20 file.txt    # First 20 lines
tail -n 20 file.txt    # Last 20 lines
wc -l file.txt         # Count lines

# Pipes &amp; Redirection
cmd > out.txt          # Redirect stdout to file
cmd 2> err.txt         # Redirect stderr
cmd1 | cmd2            # Pipe stdout to next command
cmd >> out.txt         # Append to file

# Text Processing
grep "pattern" file    # Search for pattern
grep -c ">" seqs.fa    # Count FASTA sequences
awk '{print $1}' file  # Print first column
sed 's/old/new/g' file # Find and replace
sort -k2,2n file       # Sort by column 2 numerically
uniq -c                # Count unique lines
cut -f1,3 file.tsv     # Extract columns 1 and 3

# Bioinformatics One-Liners
grep -c "^>" seqs.fasta                          # Count sequences
awk '/^>/{if(s)print length(s);s="";next}{s=s$0}END{print length(s)}' seqs.fa  # Seq lengths
cat file.fastq | awk 'NR%4==2{sum+=length($0);c++}END{print sum/c}'  # Avg read length
samtools view -c -F 4 aligned.bam                # Count mapped reads
bedtools intersect -a peaks.bed -b genes.bed     # Find overlapping regions</code></pre>

  <h2>samtools Quick Reference</h2>
  <pre><code>samtools view -bS in.sam > out.bam     # SAM to BAM
samtools sort in.bam -o sorted.bam     # Sort BAM
samtools index sorted.bam              # Index BAM
samtools flagstat sorted.bam           # Alignment stats
samtools view -c -F 4 sorted.bam      # Count mapped reads
samtools view -c -f 4 sorted.bam      # Count unmapped reads
samtools depth sorted.bam              # Per-base depth
samtools idxstats sorted.bam           # Per-chromosome counts
samtools view -b -q 30 sorted.bam     # Filter by MAPQ ≥ 30</code></pre>

  <h2>R Essentials</h2>
  <pre><code># Data I/O
df &lt;- read.csv("data.csv")
df &lt;- read.delim("data.tsv")
write.csv(df, "out.csv", row.names=FALSE)

# dplyr verbs
library(dplyr)
df %&gt;% filter(pvalue &lt; 0.05)
df %&gt;% select(gene, log2FC, pvalue)
df %&gt;% mutate(sig = pvalue &lt; 0.05)
df %&gt;% group_by(condition) %&gt;% summarise(mean_expr = mean(expression))
df %&gt;% arrange(desc(log2FC))

# ggplot2
library(ggplot2)
ggplot(df, aes(x=log2FC, y=-log10(pvalue))) + geom_point()   # Volcano plot
ggplot(df, aes(x=condition, y=expression)) + geom_boxplot()   # Box plot

# DESeq2 minimal workflow
library(DESeq2)
dds &lt;- DESeqDataSetFromMatrix(countData=counts, colData=coldata, design=~condition)
dds &lt;- DESeq(dds)
res &lt;- results(dds)
res_sig &lt;- subset(res, padj &lt; 0.05)</code></pre>

  <h2>Python / Biopython</h2>
  <pre><code># Biopython basics
from Bio import SeqIO

# Parse FASTA
for record in SeqIO.parse("seqs.fasta", "fasta"):
    print(record.id, len(record.seq))

# Parse FASTQ
for record in SeqIO.parse("reads.fastq", "fastq"):
    quals = record.letter_annotations["phred_quality"]
    print(record.id, sum(quals)/len(quals))

# BLAST from Python
from Bio.Blast import NCBIWWW, NCBIXML
result = NCBIWWW.qblast("blastn", "nt", sequence)
records = NCBIXML.parse(result)</code></pre>

  <h2>File Format Quick Reference</h2>
  <pre><code># FASTA
>sequence_id description
ATCGATCGATCG...

# FASTQ (4 lines per read)
@read_id
ATCGATCGATCG
+
IIIIIIIIIHII

# BED (0-based, tab-separated)
chr1    1000    2000    gene_name    score    strand

# SAM (tab-separated, header lines start with @)
@HD  VN:1.6  SO:coordinate
read1  0  chr1  100  60  50M  *  0  0  ATCG...  IIII...

# VCF
#CHROM  POS  ID  REF  ALT  QUAL  FILTER  INFO
chr1    12345  .  A    G    99    PASS    DP=30</code></pre>
  </div></div>`;
  refreshIcons();
}


let helixRaf = 0;
function initHelixCanvas() {
  const c = document.getElementById('helixCanvas');
  if (helixRaf) { cancelAnimationFrame(helixRaf); helixRaf = 0; }
  if (!c || !c.getContext) return;
  const ctx = c.getContext('2d');
  const W = c.width, H = c.height, mid = H / 2, amp = 18;
  const reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  let t = 0;
  const colors = ['#38bdf8','#4ade80','#a78bfa'];
  function draw() {
    if (!c.isConnected) { helixRaf = 0; return; } // the home page was replaced: stop the loop
    ctx.clearRect(0, 0, W, H);
    const pts1 = [], pts2 = [];
    for (let x = 0; x < W; x += 2) {
      pts1.push({x, y: mid + Math.sin(x * 0.04 + t) * amp});
      pts2.push({x, y: mid + Math.sin(x * 0.04 + t + Math.PI) * amp});
    }
    // Strand 1
    ctx.beginPath(); ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.8; ctx.globalAlpha = 0.6;
    pts1.forEach((p,i) => i === 0 ? ctx.moveTo(p.x,p.y) : ctx.lineTo(p.x,p.y));
    ctx.stroke();
    // Strand 2
    ctx.beginPath(); ctx.strokeStyle = '#4ade80';
    pts2.forEach((p,i) => i === 0 ? ctx.moveTo(p.x,p.y) : ctx.lineTo(p.x,p.y));
    ctx.stroke();
    // Rungs
    ctx.globalAlpha = 0.25;
    for (let i = 0; i < pts1.length; i += 12) {
      ctx.beginPath(); ctx.strokeStyle = colors[(i/12|0) % 3]; ctx.lineWidth = 1.2;
      ctx.moveTo(pts1[i].x, pts1[i].y); ctx.lineTo(pts2[i].x, pts2[i].y); ctx.stroke();
    }
    // Glowing dots
    ctx.globalAlpha = 1;
    for (let i = 0; i < pts1.length; i += 24) {
      const glow = 0.5 + 0.5 * Math.sin(t * 2 + i * 0.1);
      ctx.fillStyle = colors[(i/24|0) % 3]; ctx.globalAlpha = glow;
      ctx.beginPath(); ctx.arc(pts1[i].x, pts1[i].y, 2.5 + glow, 0, Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.arc(pts2[i].x, pts2[i].y, 2 + glow*.8, 0, Math.PI*2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    t += 0.02;
    if (!reduce) helixRaf = requestAnimationFrame(draw); // reduced motion: draw one still frame
  }
  draw();
}


// Collapsible homepage sections
window.toggleSection = function(id) {
  const body = document.getElementById(id);
  if (!body) return;
  const toggle = body.previousElementSibling;
  const isCollapsed = body.classList.contains('collapsed');
  if (isCollapsed) {
    body.classList.remove('collapsed');
    body.style.maxHeight = body.scrollHeight + 'px';
    body.style.opacity = '1';
    if (toggle) { toggle.classList.add('open'); toggle.setAttribute('aria-expanded', 'true'); }
  } else {
    body.style.maxHeight = '0';
    body.style.opacity = '0';
    if (toggle) { toggle.classList.remove('open'); toggle.setAttribute('aria-expanded', 'false'); }
    setTimeout(() => body.classList.add('collapsed'), 400);
  }
};


function renderStatResources(el) {
  el.innerHTML = `<div class="module-page"><div class="module-header"><h1><i data-lucide="library" style="width:28px;height:28px;display:inline;vertical-align:middle;margin-right:.5rem;"></i> Statistics Resources</h1></div>
  <div class="lesson">
  <h2>Books</h2>
  <ul>
    <li><strong>Intuitive Biostatistics</strong> — Harvey Motulsky — The best non-mathematical stats book for biologists. Covers everything from p-values to regression with real biological examples.</li>
    <li><strong>An Introduction to Statistical Learning (ISLR)</strong> — James, Witten, Hastie, Tibshirani — Free PDF at statlearning.com. The gold standard for applied ML/stats in R.</li>
    <li><strong>Modern Statistics for Modern Biology</strong> — Holmes &amp; Huber — Free online at huber.embl.de/msmb. Written by Bioconductor developers, covers genomics-specific methods.</li>
    <li><strong>Statistics for Biologists</strong> — Nature Methods collection — Free articles covering key statistical concepts for biologists.</li>
    <li><strong>The Elements of Statistical Learning</strong> — Hastie, Tibshirani, Friedman — Advanced. Free PDF at web.stanford.edu/~hastie/ElemStatLearn/</li>
  </ul>
  <h2>Online Courses</h2>
  <ul>
    <li><a href="https://www.coursera.org/learn/statistical-inference" target="_blank" rel="noopener">Statistical Inference</a> — Johns Hopkins / Coursera</li>
    <li><a href="https://www.edx.org/course/statistics-and-r" target="_blank" rel="noopener">Statistics and R</a> — HarvardX / edX — Free</li>
    <li><a href="https://www.statlearning.com/" target="_blank" rel="noopener">ISLR Course</a> — Free videos from the book authors</li>
    <li><a href="https://seeing-theory.brown.edu/" target="_blank" rel="noopener">Seeing Theory</a> — Beautiful visual introduction to probability and statistics</li>
  </ul>
  <h2>Key Papers to Read</h2>
  <ul>
    <li>Nuzzo (2014) — "Statistical errors" — Nature. The best short read on p-value misuse.</li>
    <li>Ioannidis (2005) — "Why most published research findings are false" — PLoS Medicine</li>
    <li>Benjamini &amp; Hochberg (1995) — The original FDR paper</li>
    <li>Love, Huber &amp; Anders (2014) — The DESeq2 paper — explains the negative binomial model</li>
  </ul>
  <h2>R Packages for Statistics</h2>
  <ul>
    <li><strong>stats</strong> — Base R. t.test, aov, lm, glm, cor.test</li>
    <li><strong>ggplot2</strong> — Visualization</li>
    <li><strong>dplyr</strong> — Data manipulation</li>
    <li><strong>broom</strong> — Tidy model outputs</li>
    <li><strong>pROC</strong> — ROC curves and AUC</li>
    <li><strong>randomForest</strong> — Random forest classification</li>
    <li><strong>caret</strong> — Unified ML framework with cross-validation</li>
    <li><strong>RNASeqPower</strong> — Power analysis for RNA-Seq</li>
  </ul>
  </div></div>`;
  refreshIcons();
}

function renderStatGlossary(el) {
  const terms = [
    ['Alpha (α)','The significance threshold. The probability of a false positive you are willing to accept. Usually 0.05.'],
    ['ANOVA','Analysis of Variance. Tests whether means differ across 3+ groups by comparing between-group to within-group variance.'],
    ['AUC','Area Under the ROC Curve. Measures classifier performance. 0.5 = random, 1.0 = perfect.'],
    ['Bayesian statistics','Statistical framework that combines prior beliefs with observed data to update probabilities.'],
    ['Benjamini-Hochberg','The standard FDR correction method. Controls the expected proportion of false discoveries among significant results.'],
    ['Beta (β)','The probability of a false negative (missing a real effect). Power = 1 - β.'],
    ['Bonferroni correction','Divide α by the number of tests. Controls family-wise error rate. Conservative.'],
    ['Coefficient of variation (CV)','SD / mean. Measures relative variability. Used in RNA-Seq power calculations.'],
    ['Confidence interval (CI)','A range of plausible values for a parameter. A 95% CI means 95% of such intervals would contain the true value.'],
    ['Confounder','A variable associated with both the predictor and outcome that can bias results if not accounted for.'],
    ['Cross-validation','Splitting data into training and test sets to get honest performance estimates. Prevents overfitting.'],
    ['Effect size','A measure of the magnitude of an effect, independent of sample size. Examples: log2FC, Cohen\'s d, odds ratio.'],
    ['False Discovery Rate (FDR)','The expected proportion of false positives among significant results. Controlled by Benjamini-Hochberg.'],
    ['False negative','Missing a real effect. Type II error. Rate = β.'],
    ['False positive','Claiming an effect exists when it doesn\'t. Type I error. Rate = α.'],
    ['F-statistic','The ratio of between-group to within-group variance in ANOVA.'],
    ['Gaussian distribution','The bell curve. Symmetric, defined by mean and SD. Many statistical tests assume this.'],
    ['GLM','Generalized Linear Model. Extends linear regression to non-Gaussian outcomes (binary, counts, etc.).'],
    ['HARKing','Hypothesizing After Results are Known. Presenting data-driven hypotheses as if pre-specified.'],
    ['Logistic regression','GLM for binary outcomes. Predicts probability of an event. Coefficients are log-odds.'],
    ['Lognormal distribution','Right-skewed distribution. Log-transforming it gives a Gaussian. Common for gene expression.'],
    ['Multiple testing','Running many statistical tests simultaneously. Inflates false positive rate without correction.'],
    ['Negative binomial','Distribution for overdispersed count data. Used by DESeq2 and edgeR for RNA-Seq.'],
    ['Null hypothesis','The default assumption of no effect. Statistical tests ask how surprising the data is under this assumption.'],
    ['Odds ratio','Effect size for binary outcomes. OR > 1 means increased odds, OR < 1 means decreased odds.'],
    ['Overdispersion','When variance exceeds the mean in count data. Violates Poisson assumption. Requires negative binomial.'],
    ['P-value','The probability of observing data this extreme or more extreme if the null hypothesis were true.'],
    ['Paired t-test','Compares two related measurements (same subject before/after). Removes between-subject variability.'],
    ['PCA','Principal Component Analysis. Reduces high-dimensional data to 2-3 dimensions preserving maximum variance.'],
    ['Pearson correlation (r)','Measures linear association between two variables. Ranges from -1 to +1.'],
    ['Poisson distribution','Distribution for counts of rare events. Mean equals variance.'],
    ['Power','Probability of detecting a real effect when it exists. Power = 1 - β. Target: 0.80.'],
    ['Pseudoreplication','Treating multiple measurements from the same biological unit as independent samples.'],
    ['R²','Coefficient of determination. Fraction of variance in y explained by x.'],
    ['Random forest','Ensemble of decision trees. Robust, handles many features, provides feature importance.'],
    ['Regression to the mean','Extreme values tend to be less extreme on remeasurement. Can mimic treatment effects.'],
    ['ROC curve','Receiver Operating Characteristic. Plots sensitivity vs (1-specificity) across all thresholds.'],
    ['Sampling error','Random variation between a sample statistic and the true population parameter. Decreases with larger n.'],
    ['Sensitivity','TP/(TP+FN). Proportion of true cases correctly detected.'],
    ['Spearman correlation (ρ)','Rank-based correlation. Robust to outliers and non-linear monotonic relationships.'],
    ['Specificity','TN/(TN+FP). Proportion of true negatives correctly identified.'],
    ['Standard deviation (SD)','Measures spread of individual values around the mean.'],
    ['Standard error (SE)','Measures precision of the sample mean. SE = SD/√n.'],
    ['t-test','Tests whether two group means differ. Assumes Gaussian data.'],
    ['Type I error','False positive. Claiming an effect exists when it doesn\'t. Rate controlled by α.'],
    ['Type II error','False negative. Missing a real effect. Rate = β. Power = 1 - β.'],
    ['UMAP','Nonlinear dimensionality reduction. Standard for single-cell RNA-Seq visualization.'],
    ['Wilcoxon test','Nonparametric alternative to t-test. Uses ranks instead of raw values.'],
  ];
  const rows = terms.map(([t,d]) => `<tr><td><strong>${t}</strong></td><td>${d}</td></tr>`).join('');
  el.innerHTML = `<div class="module-page"><div class="module-header"><h1><i data-lucide="scroll-text" style="width:28px;height:28px;display:inline;vertical-align:middle;margin-right:.5rem;"></i> Statistics Glossary</h1></div>
  <input type="text" id="glossarySearch" placeholder="Search terms..." style="width:100%;padding:.75rem 1rem;background:var(--bg-card);border:1px solid var(--border);border-radius:8px;color:var(--text);font-size:.9rem;margin-bottom:1rem;">
  <table style="width:100%;border-collapse:collapse;" id="glossaryTable">
  <thead><tr><th style="text-align:left;padding:.75rem;border-bottom:2px solid var(--border);width:220px;">Term</th><th style="text-align:left;padding:.75rem;border-bottom:2px solid var(--border);">Definition</th></tr></thead>
  <tbody>${rows}</tbody></table></div>`;
  document.getElementById('glossarySearch').addEventListener('input', e => {
    const q = e.target.value.toLowerCase();
    document.querySelectorAll('#glossaryTable tbody tr').forEach(r => {
      r.style.display = r.textContent.toLowerCase().includes(q) ? '' : 'none';
    });
  });
  refreshIcons();
}

// ── AUTH STATE ──────────────────────────────────────────────
window.currentUser = null;
fetch('/api/session.php').then(r => r.json()).then(s => {
  if (s && s.loggedIn) { window.currentUser = s; updateUserUI(); }
}).catch(() => { /* backend unreachable: stay logged out */ });

function updateUserUI() {
  const tb = document.querySelector('.topbar-right');
  if (!tb || !window.currentUser) return;
  if (!document.getElementById('userBadge')) {
    const badge = document.createElement('div');
    badge.id = 'userBadge';
    badge.style.cssText = 'display:flex;align-items:center;gap:.5rem;font-size:.8rem;';
    badge.innerHTML = `<span style="color:var(--text-muted);">${escapeHtml(window.currentUser.display_name)}</span><button type="button" onclick="logoutUser()" style="padding:.3rem .75rem;background:var(--bg-card);border:1px solid var(--border);border-radius:6px;color:var(--text-muted);cursor:pointer;font-size:.75rem;">Logout</button>`;
    tb.insertBefore(badge, tb.firstChild);
  }
}

function logoutUser() {
  fetch('/api/logout.php').then(() => {
    window.currentUser = null;
    const b = document.getElementById('userBadge');
    if (b) b.remove();
  }).catch(() => { /* still logged in: nothing changed */ });
}

// ── AUTH MODAL ──────────────────────────────────────────────
let authCallback = null;
let authLastFocus = null;
let authLocked = false; // true while the recovery phrase is on screen
const AUTH_FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';
const AUTH_INPUT_STYLE = 'width:100%;padding:.65rem 1rem;background:var(--bg);border:1px solid var(--border);border-radius:8px;color:var(--text);font-size:.9rem;box-sizing:border-box;margin-bottom:.75rem;';
const AUTH_LABEL_STYLE = 'display:block;font-size:.8rem;color:var(--text-muted);margin-bottom:.25rem;';
const AUTH_BTN_STYLE = 'width:100%;padding:.7rem;background:var(--accent);color:#0f172a;border:none;border-radius:8px;font-weight:600;cursor:pointer;margin-bottom:.75rem;';

function authIsOpen() {
  const m = document.getElementById('authModal');
  return !!m && m.style.display === 'flex';
}

window.showAuthModal = function(mode, callback) {
  authCallback = callback || null;
  const modal = document.getElementById('authModal');
  if (!modal) return;
  if (!authIsOpen()) authLastFocus = document.activeElement;
  authLocked = false;
  modal.style.display = 'flex';
  renderAuthForm(mode);
};

window.closeAuthModal = function() {
  const modal = document.getElementById('authModal');
  if (!modal || !authIsOpen()) return;
  modal.style.display = 'none';
  authLocked = false;
  const back = authLastFocus;
  authLastFocus = null;
  if (back && back.isConnected && back.focus) { try { back.focus(); } catch (e) { /* ignore */ } }
  else { const c = document.getElementById('content'); if (c) { try { c.focus({ preventScroll: true }); } catch (e) { /* ignore */ } } }
};

function setupAuthModal() {
  const modal = document.getElementById('authModal');
  if (!modal) return;
  modal.addEventListener('mousedown', e => { if (e.target === modal && !authLocked) closeAuthModal(); });
  modal.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); if (!authLocked) closeAuthModal(); return; }
    if (e.key !== 'Tab') return;
    const items = Array.from(modal.querySelectorAll(AUTH_FOCUSABLE)).filter(n => n.offsetParent !== null);
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1], cur = document.activeElement;
    if (e.shiftKey && (cur === first || !modal.contains(cur))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (cur === last || !modal.contains(cur))) { e.preventDefault(); first.focus(); }
  });
}

function authMsg(text, kind) {
  const m = document.getElementById('auth-msg');
  if (!m) return;
  m.textContent = text;
  m.style.color = kind === 'red' ? 'var(--red)' : kind === 'green' ? 'var(--green)' : 'var(--text-muted)';
}

function authBusy(busy) {
  const b = document.getElementById('authSubmit');
  if (b) { b.disabled = !!busy; b.style.opacity = busy ? '.6' : ''; }
}

function renderAuthForm(mode) {
  const c = document.getElementById('authModalContent');
  const modal = document.getElementById('authModal');
  if (!c) return;
  const login = mode === 'login';
  if (modal) modal.setAttribute('aria-label', login ? 'Log in' : 'Create account');
  const field = (id, label, type, ph, ac) => `<label for="${id}" style="${AUTH_LABEL_STYLE}">${label}</label><input id="${id}" name="${id}" type="${type}" placeholder="${ph}" autocomplete="${ac}" style="${AUTH_INPUT_STYLE}">`;
  c.innerHTML = `<form id="authForm" novalidate>
      <h3 id="authTitle" style="margin-bottom:1.25rem;">${login ? 'Login' : 'Create Account'}</h3>
      ${field('auth-user', 'Username', 'text', login ? 'Username' : 'Letters, numbers, _', 'username')}
      ${login ? '' : field('auth-display', 'Full name (appears on the certificate)', 'text', 'Full name', 'name')}
      ${field('auth-pass', 'Password', 'password', login ? 'Password' : 'At least 8 characters', login ? 'current-password' : 'new-password')}
      ${login ? '' : field('auth-email', 'Email (optional, for password recovery)', 'email', 'you@example.com', 'email')}
      <span id="auth-msg" role="status" aria-live="polite" style="font-size:.85rem;display:block;margin-bottom:.75rem;min-height:1.2em;"></span>
      <button type="submit" id="authSubmit" style="${AUTH_BTN_STYLE}">${login ? 'Login' : 'Create Account'}</button>
      <p style="text-align:center;font-size:.85rem;color:var(--text-muted);">${login ? 'No account?' : 'Have an account?'} <a href="#" id="authSwitch" style="color:var(--accent);">${login ? 'Register' : 'Login'}</a></p>
    </form>`;
  document.getElementById('authForm').addEventListener('submit', e => { e.preventDefault(); if (login) window.submitLogin(); else window.submitRegister(); });
  document.getElementById('authSwitch').addEventListener('click', e => { e.preventDefault(); renderAuthForm(login ? 'register' : 'login'); });
  const first = document.getElementById('auth-user');
  if (first) first.focus();
}

window.submitLogin = function() {
  const user = document.getElementById('auth-user').value.trim();
  const pass = document.getElementById('auth-pass').value;
  if (!user || !pass) { authMsg('Fill in all fields.', 'red'); return; }
  authMsg('Logging in...', 'muted');
  authBusy(true);
  fetch('/api/login.php', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({username:user, password:pass}) })
    .then(r => r.json()).then(res => {
      authBusy(false);
      if (res && res.success) {
        const dest = (authCallback === 'exam' || authCallback === 'stat-exam') ? authCallback : null;
        window.currentUser = res; updateUserUI(); closeAuthModal();
        if (dest) navigate(dest);
      } else { authMsg((res && res.error) || 'Login failed.', 'red'); }
    })
    .catch(() => { authBusy(false); authMsg('Could not reach the server. Check your connection and try again.', 'red'); });
};

window.submitRegister = function() {
  const user    = document.getElementById('auth-user').value.trim();
  const display = document.getElementById('auth-display').value.trim();
  const pass    = document.getElementById('auth-pass').value;
  const email   = document.getElementById('auth-email').value.trim();
  if (!user || !display || !pass) { authMsg('Username, name and password are required.', 'red'); return; }
  authMsg('Creating account...', 'muted');
  authBusy(true);
  fetch('/api/register.php', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({username:user, display_name:display, password:pass, email}) })
    .then(r => r.json()).then(res => {
      authBusy(false);
      if (res && res.success) {
        const dest = (authCallback === 'exam' || authCallback === 'stat-exam') ? authCallback : null;
        window.currentUser = res; updateUserUI();
        authLocked = true; // do not let Esc or a stray click discard the recovery phrase
        document.getElementById('authModalContent').innerHTML = `
          <h3 id="authTitle" style="margin-bottom:1rem;color:var(--green);">Account Created!</h3>
          <p style="font-size:.9rem;color:var(--text-muted);margin-bottom:1rem;">Save your recovery phrase. It is the only way to reset your password if you did not add an email:</p>
          <div id="recoveryPhrase" tabindex="-1" style="background:var(--bg);border:1px solid var(--accent);border-radius:8px;padding:1rem;font-family:monospace;font-size:.95rem;color:var(--accent);text-align:center;margin-bottom:1.5rem;">${escapeHtml(res.recovery_phrase)}</div>
          <button type="button" id="authContinue" style="width:100%;padding:.7rem;background:var(--accent);color:#0f172a;border:none;border-radius:8px;font-weight:600;cursor:pointer;">I've saved it. Continue</button>`;
        document.getElementById('authContinue').addEventListener('click', () => { closeAuthModal(); if (dest) navigate(dest); });
        const ph = document.getElementById('recoveryPhrase');
        if (ph) ph.focus();
      } else { authMsg((res && res.error) || 'Registration failed.', 'red'); }
    })
    .catch(() => { authBusy(false); authMsg('Could not reach the server. Check your connection and try again.', 'red'); });
};


// ── EXAM & CERT LOADERS ─────────────────────────────────────

async function loadCertPage(el, code, seq) {
  const r = await fetchHtml('chapters/certificate.html', seq);
  if (r.kind) { showFetchProblem(el, 'cert-' + code, r, seq); return; }
  const tmp = document.createElement('div');
  tmp.innerHTML = r.html;
  tmp.querySelectorAll('script').forEach(s => s.remove());
  el.innerHTML = tmp.innerHTML;
  refreshIcons();
  el.setAttribute('data-status', 'ready');
  setTimeout(() => { if (seq === routeSeq) window.loadCert(code); }, 100);
}

window.loadCert = function(code) {
  fetch('/api/verify_cert.php?code=' + encodeURIComponent(code))
    .then(async r => {
      const data = await r.json();
      if (!r.ok && r.status !== 404) throw new Error('Certificate lookup failed');
      return data;
    })
    .then(data => {
      document.getElementById('certLoading').style.display = 'none';
      if (!data.valid) {
        document.getElementById('certErrorMessage').textContent = 'Certificate not found.';
        document.getElementById('certErrorHelp').textContent = 'Check the certificate ID or verify it at bioskillslab.dev/#/verify.';
        document.getElementById('certError').style.display = 'block';
        return;
      }
      document.getElementById('certContent').style.display = 'block';
      document.getElementById('certName').textContent = data.display_name;
      document.getElementById('certCourse').textContent = data.course === 'bioinfo' ? 'Bioinformatics Data Skills' : 'Statistics for Biology';
      document.getElementById('certScore').textContent = `Final Exam Score: ${data.score}%`;
      document.getElementById('certDate').textContent = new Date(data.issued_at + 'Z').toLocaleDateString(undefined, {year:'numeric',month:'long',day:'numeric'});
      document.getElementById('certCode').textContent = 'ID: ' + code;
      refreshIcons();
    })
    .catch(() => {
      document.getElementById('certLoading').style.display = 'none';
      document.getElementById('certErrorMessage').textContent = 'Certificate could not be loaded.';
      document.getElementById('certErrorHelp').textContent = 'Check your connection and try again. Your certificate ID is ' + code + '.';
      document.getElementById('certError').style.display = 'block';
    });
};

window.printCert = function() {
  const el = document.getElementById('certPDF');
  if (!el) return;
  const w = window.open('', '_blank');
  if (!w) {
    alert('Your browser blocked the print window. Allow pop-ups for bioskillslab.dev, then try again.');
    return;
  }
  w.document.write(`<html><head><title>Certificate</title><link href="https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&display=swap" rel="stylesheet"><style>body{margin:0;padding:2rem;background:#fff;}@media print{body{padding:0;}}</style></head><body>${el.outerHTML}<script>window.onload=()=>window.print();<\/script></body></html>`);
  w.document.close();
};

window.shareCert = function() {
  const codeElement = document.getElementById('certCode');
  const code = codeElement ? codeElement.textContent.replace(/^ID:\s*/, '') : '';
  navigator.clipboard.writeText('https://bioskillslab.dev/#verify/' + code)
    .then(() => alert('Link copied!'))
    .catch(() => alert('Could not copy the link. Your certificate ID is ' + code + '.'));
};

function renderVerify(el) {
  el.innerHTML = `<div class="module-page">
    <div class="module-header"><h1><i data-lucide="shield-check" style="width:28px;height:28px;display:inline;vertical-align:middle;margin-right:.5rem;"></i> Verify Certificate</h1></div>
    <div style="max-width:480px;margin:2rem auto;text-align:center;">
      <p style="color:var(--text-muted);margin-bottom:1.5rem;">Enter a certificate ID to verify it and open a fresh copy for printing or saving as a PDF.</p>
      <form onsubmit="verifyCert();return false;" style="display:flex;gap:.75rem;">
        <label class="sr-only" for="verifyInput">Certificate ID</label>
        <input id="verifyInput" type="text" placeholder="e.g. A1B2C3D4E5F60718" autocomplete="off" autocapitalize="characters" spellcheck="false" style="flex:1;padding:.65rem 1rem;background:var(--bg-card);border:1px solid var(--border);border-radius:8px;color:var(--text);font-family:monospace;font-size:.9rem;">
        <button type="submit" style="padding:.65rem 1.25rem;background:var(--accent);color:#0f172a;border:none;border-radius:8px;font-weight:600;cursor:pointer;">Verify</button>
      </form>
      <div id="verifyResult" style="margin-top:1.5rem;" aria-live="polite"></div>
    </div>
  </div>`;
  refreshIcons();
}

window.verifyCert = function() {
  const input = document.getElementById('verifyInput');
  const res   = document.getElementById('verifyResult');
  if (!input || !res) return;
  const code = input.value.trim().toUpperCase();
  if (!code) { res.innerHTML = '<p style="color:var(--text-muted);">Enter a certificate ID first.</p>'; return; }
  res.innerHTML = '<p style="color:var(--text-muted);">Checking...</p>';
  fetch('/api/verify_cert.php?code=' + encodeURIComponent(code))
    .then(r => r.json()).then(data => {
      if (data && data.valid) {
        const course = data.course === 'bioinfo' ? 'Bioinformatics Data Skills' : 'Statistics for Biology';
        const date   = new Date(data.issued_at + 'Z').toLocaleDateString(undefined, {year:'numeric',month:'long',day:'numeric'});
        res.innerHTML = `<div style="background:linear-gradient(135deg,rgba(74,222,128,.1),rgba(56,189,248,.1));border:1px solid var(--green);border-radius:12px;padding:1.5rem;">
          <div style="font-size:1.5rem;margin-bottom:.5rem;">✅</div>
          <p style="font-weight:700;color:var(--green);margin-bottom:.25rem;">Valid Certificate</p>
          <p style="font-size:.9rem;"><strong>${escapeHtml(data.display_name)}</strong> completed <strong>${course}</strong></p>
          <p style="font-size:.85rem;color:var(--text-muted);">Score: ${escapeHtml(data.score)}% · Issued: ${escapeHtml(date)}</p>
          <a href="#/cert-${encodeURIComponent(code)}" style="display:inline-block;margin-top:1rem;padding:.65rem 1rem;background:var(--accent);color:#0f172a;border-radius:8px;font-weight:600;text-decoration:none;">Open certificate</a>
        </div>`;
      } else {
        res.innerHTML = `<div style="background:rgba(248,113,113,.1);border:1px solid var(--red);border-radius:12px;padding:1.5rem;">
          <div style="font-size:1.5rem;margin-bottom:.5rem;">❌</div>
          <p style="color:var(--red);">Certificate not found. Please check the ID and try again.</p>
        </div>`;
      }
    })
    .catch(() => {
      res.innerHTML = '<div style="background:rgba(248,113,113,.1);border:1px solid var(--red);border-radius:12px;padding:1.5rem;"><p style="color:var(--red);" role="alert">Could not check the certificate right now. Check your connection and try again.</p></div>';
    });
};




// ── EXAM FUNCTIONS ──────────────────────────────────────────
const EXAM_QUESTIONS = [
  {q:'In the central dogma, what is the process of converting DNA to RNA called?', opts:['Translation','Replication','Transcription','Reverse transcription']},
  {q:'A Phred quality score of Q30 means the base call has what accuracy?', opts:['90%','99%','99.9%','99.99%']},
  {q:"What is the reverse complement of the DNA sequence 5'-ATCG-3'?", opts:["5'-CGAT-3'","5'-TAGC-3'","5'-GCTA-3'","5'-UAGC-3'"]},
  {q:'In a typical bioinformatics workflow, what step comes immediately AFTER alignment?', opts:['Quality control with FastQC','Downloading data from NCBI','Trimming adapters','Sorting and indexing the BAM file']},
  {q:'Why use STAR instead of BWA for RNA-Seq alignment?', opts:['STAR is faster','BWA does not work with FASTQ files','STAR is splice-aware — it can align reads across exon-exon junctions spanning introns','BWA only works with protein sequences']},
  {q:'In DESeq2, what does padj < 0.05 mean?', opts:['The raw p-value is less than 0.05','The fold change is greater than 0.05','The gene is expressed in 5% of samples','The Benjamini-Hochberg adjusted p-value (FDR) is less than 0.05']},
  {q:'What does grep -v "^#" file.vcf do?', opts:['Shows only lines starting with #','Counts lines starting with #','Shows all lines that do NOT start with #','Deletes lines starting with #']},
  {q:'What type of counts does DESeq2 require as input?', opts:['Raw, unnormalized integer counts','FPKM values','TPM values','Log2-transformed counts']},
  {q:'Why should raw data files be treated as read-only in bioinformatics?', opts:['To ensure reproducibility — you can always re-run analysis from the original data','Because they are too large to edit','Because Linux does not allow file editing','To save disk space']},
  {q:"What does awk 'NR%4==2' reads.fastq extract from a FASTQ file?", opts:['The header lines (@read_id)','The sequence lines (ATCG...)','The quality score lines','The + separator lines']},
  {q:'What does PCA of RNA-Seq samples tell you?', opts:['Which genes are differentially expressed','The sequencing depth of each sample','The GC content of each sample','Whether samples cluster by condition (and reveals batch effects or outliers)']},
  {q:'In FastQC, high sequence duplication in RNA-Seq data is:', opts:['Often expected — highly expressed genes produce many identical reads','Always a sign of contamination','Caused by sequencing errors','A reason to discard the data']},
  {q:'What is the minimum recommended number of biological replicates per condition for RNA-Seq?', opts:['1','2','3 (ideally more)','10']},
  {q:'What does the Trimmomatic step SLIDINGWINDOW:4:20 do?', opts:['Removes the first 4 bases if quality is below 20','Scans with a 4-base window and cuts when average quality drops below Q20','Keeps only reads longer than 20 bases','Removes every 4th base with quality below 20']},
  {q:'What is the advantage of Salmon over STAR + featureCounts?', opts:['Better accuracy','It produces BAM files','It is 10-100x faster because it skips full alignment (pseudo-alignment)','It does not need a reference']},
  {q:'A CIGAR string of "50M2I48M" means:', opts:['50 matches, 2 insertions in the read relative to reference, 48 matches','50 mismatches, 2 insertions, 48 matches','50 matches, 2 deletions, 48 matches','The read is 100 bp with 2 errors']},
  {q:'Which GATK step marks duplicate reads before variant calling?', opts:['HaplotypeCaller','BaseRecalibrator','MarkDuplicates (Picard)','ApplyBQSR']},
  {q:'In a VCF file, what does the FILTER field value "PASS" indicate?', opts:['The variant failed all filters','The variant passed all applied filters','The variant has not been filtered','The variant is a known SNP']},
  {q:'What is the purpose of Base Quality Score Recalibration (BQSR) in GATK?', opts:['To remove PCR duplicates','To correct systematic errors in base quality scores using known variant sites','To align reads to the reference','To call variants from BAM files']},
  {q:'In BEDTools, what does bedtools intersect -a peaks.bed -b genes.bed -v output?', opts:['Peaks that overlap with genes','Genes that overlap with peaks','Peaks that do NOT overlap with any gene','All intervals from both files']},
  {q:'What coordinate system does BED format use?', opts:['1-based, closed intervals','0-based, half-open intervals','1-based, half-open intervals','0-based, closed intervals']},
  {q:'In Snakemake, what is a "rule"?', opts:['A Python function','A unit of work that defines input, output, and the shell command to produce output from input','A configuration file','A conda environment']},
  {q:'What does the samtools flagstat command report?', opts:['The reference genome statistics','Alignment statistics including mapped reads, duplicates, and paired-end info','The variant call statistics','The quality score distribution']},
  {q:'Which normalization method is appropriate for comparing gene expression BETWEEN samples?', opts:['Raw counts','RPKM','TPM','All of the above are equally appropriate']},
  {q:'In Git, what does git commit -m "message" do?', opts:['Uploads changes to GitHub','Saves a snapshot of staged changes to the local repository history','Merges two branches','Reverts to the previous commit']},
  {q:'What is the purpose of a conda environment.yml file?', opts:['To store sequencing data','To document and reproduce the exact software environment including all package versions','To configure the genome aligner','To store analysis results']},
  {q:'In R, what does the %>% operator (pipe) do?', opts:['Multiplies two numbers','Passes the left-hand side as the first argument to the right-hand function','Creates a new column','Filters rows']},
  {q:'What does the ENCODE blacklist represent in genomics?', opts:['Genes with no known function','Genomic regions with anomalously high signal in sequencing experiments that should be excluded from analysis','Variants associated with disease','Low-quality sequencing reads']},
  {q:'In DESeq2, what is the purpose of the variance stabilizing transformation (VST)?', opts:['To normalize for sequencing depth','To transform count data so variance is approximately constant across the mean — needed for PCA and heatmaps','To identify differentially expressed genes','To remove batch effects']},
  {q:'A researcher runs GATK HaplotypeCaller and gets a VCF with 50,000 variants. After filtering with VQSR, 8,000 remain. What is the most likely explanation?', opts:['VQSR removed real variants','Most of the 50,000 were false positives — raw variant calls always require filtering','The reference genome was wrong','The sample had too few reads']},
];

let examTimer = null;
let examSeconds = 45 * 60;
let examAnswers = {};

window.startExam = function() {
  clearInterval(examTimer);
  examAnswers = {};
  document.getElementById('examIntro').style.display = 'none';
  document.getElementById('examQuestions').style.display = 'block';
  renderExamQuestions();
  startTimer();
};

function renderExamQuestions() {
  const container = document.getElementById('examQList');
  container.innerHTML = EXAM_QUESTIONS.map((q, i) => `
    <div style="background:var(--bg-card);border:1px solid var(--border);border-radius:10px;padding:1.5rem;margin-bottom:1rem;">
      <p style="font-weight:600;margin-bottom:1rem;"><span style="color:var(--accent);">${i+1}.</span> ${q.q}</p>
      ${['a','b','c','d'].map((opt, j) => `
        <label style="display:flex;align-items:center;gap:.75rem;padding:.6rem .75rem;border-radius:8px;cursor:pointer;margin-bottom:.4rem;border:1px solid transparent;">
          <input type="radio" name="eq${i+1}" value="${opt}" onchange="examAnswers[${i+1}]='${opt}';updateExamProgress();" style="accent-color:var(--accent);">
          <span style="font-size:.9rem;">${q.opts[j]}</span>
        </label>
      `).join('')}
    </div>
  `).join('');
}

window.updateExamProgress = function() {
  const el = document.getElementById('examProgress');
  if (el) el.textContent = `${Object.keys(examAnswers).length} of 30 answered`;
};

function startTimer() {
  examSeconds = 45 * 60;
  examTimer = setInterval(() => {
    examSeconds--;
    const m = Math.floor(examSeconds / 60);
    const s = examSeconds % 60;
    const el = document.getElementById('examTimer');
    if (el) {
      el.textContent = `${m}:${s.toString().padStart(2,'0')}`;
      if (examSeconds <= 300) el.style.color = 'var(--red)';
    }
    if (examSeconds <= 0) { clearInterval(examTimer); window.submitExam(); }
  }, 1000);
}

window.submitExam = function() {
  clearInterval(examTimer);
  const unanswered = 30 - Object.keys(examAnswers).length;
  if (unanswered > 0 && examSeconds > 0) {
    if (!confirm(`You have ${unanswered} unanswered questions. Submit anyway?`)) { startTimer(); return; }
  }
  document.getElementById('examQuestions').style.display = 'none';
  document.getElementById('examResult').style.display = 'block';
  document.getElementById('examResult').innerHTML = '<p style="color:var(--text-muted);">Grading...</p>';
  fetch('/api/submit_exam.php', {
    method: 'POST', headers: {'Content-Type':'application/json'},
    body: JSON.stringify({answers: examAnswers, course: 'bioinfo'})
  })
  .then(r => r.json())
  .then(res => {
    if (res.error) { document.getElementById('examResult').innerHTML = `<p style="color:var(--red);">${res.error}</p>`; return; }
    if (res.passed) {
      document.getElementById('examResult').innerHTML = `
        <div style="background:linear-gradient(135deg,rgba(74,222,128,.1),rgba(56,189,248,.1));border:1px solid var(--green);border-radius:16px;padding:2.5rem;">
          <div style="margin-bottom:1.5rem;"><i data-lucide="trophy" style="width:56px;height:56px;color:var(--green);"></i></div>
          <h2 style="color:var(--green);margin-bottom:.5rem;">Congratulations!</h2>
          <p style="font-size:1.1rem;margin-bottom:.5rem;">You passed with <strong>${res.score}%</strong></p>
          <div style="background:var(--bg-card);border:1px solid var(--border);border-radius:10px;padding:1rem;margin-bottom:1.5rem;">
            <p style="font-size:.8rem;color:var(--text-muted);margin-bottom:.25rem;">Certificate ID</p>
            <p style="font-family:monospace;font-size:1.1rem;font-weight:700;color:var(--accent);">${res.cert_code}</p>
          </div>
          <button onclick="navigate('cert-${res.cert_code}')" style="padding:.75rem 2rem;background:var(--accent);color:#0f172a;border:none;border-radius:8px;font-weight:700;cursor:pointer;">View Certificate</button>
        </div>`;
    } else {
      document.getElementById('examResult').innerHTML = `
        <div style="background:var(--bg-card);border:1px solid var(--border);border-radius:16px;padding:2.5rem;">
          <div style="margin-bottom:1.5rem;"><i data-lucide="rotate-ccw" style="width:56px;height:56px;color:var(--orange);"></i></div>
          <h2 style="margin-bottom:.5rem;">Not quite there yet</h2>
          <p style="font-size:1.1rem;margin-bottom:.5rem;">You scored <strong style="color:var(--orange);">${res.score}%</strong> (${res.correct}/${res.total} correct)</p>
          <p style="color:var(--text-muted);font-size:.9rem;margin-bottom:1.5rem;">You need 80% to pass. Review the chapters and try again.</p>
          <p style="font-size:.9rem;">To request a reexam, email <a href="mailto:contact@bioskillslab.dev" style="color:var(--accent);">contact@bioskillslab.dev</a></p>
        </div>`;
    }
  })
  .catch(() => { document.getElementById('examResult').innerHTML = '<p style="color:var(--red);">Network error. Please contact contact@bioskillslab.dev</p>'; });
};


// ── STATS EXAM ──────────────────────────────────────────────
const STAT_EXAM_QUESTIONS = [
  // --- RECYCLED ---
  {q:'You test 20,000 genes at p < 0.05 with no real biological difference. How many false positives do you expect?', opts:['0','50','1,000','20,000']},
  {q:'Two genes are co-expressed across 50 patient samples. What can you conclude?', opts:['Gene A regulates Gene B','Their expression levels tend to move together, but you cannot determine causation','They are in the same pathway','One is upstream of the other']},
  {q:'Why do we need more than 1 replicate per condition?', opts:['To estimate biological variability and distinguish signal from noise','Because sequencing machines require multiple inputs','To increase the total number of reads','Because one sample might be contaminated']},
  {q:'A p-value of 0.03 means:', opts:['There is a 3% chance the null hypothesis is true','There is a 97% chance the treatment works','If there were no real effect, there is a 3% chance of seeing data this extreme','The effect size is 3%']},
  {q:'FDR < 0.05 means:', opts:['Less than 5% chance of any false positive','Exactly 5% of all genes are significant','Among your significant results, you expect no more than 5% to be false positives','The effect size is at least 5%']},
  {q:'In DESeq2 output, which column should you use for filtering significant genes?', opts:['padj (adjusted p-value)','pvalue (raw p-value)','log2FoldChange','baseMean']},
  {q:'A Type I error is:', opts:['Missing a real effect','Using the wrong statistical test','Claiming an effect exists when it does not (false positive)','Having too few replicates']},
  {q:'A cancer classifier has 95% accuracy on a dataset where 95% of samples are healthy. This classifier is:', opts:['Excellent','Useless — it probably just predicts healthy for everything','Good but could be improved','Overfitted']},
  {q:'Sensitivity measures:', opts:['How many true negatives you correctly identified','How many of your positive predictions were correct','How many true positive cases you correctly detected','The overall accuracy of the classifier']},
  {q:'AUC = 0.5 means:', opts:['The classifier performs no better than random chance','The classifier is 50% accurate','The classifier has 50% sensitivity','The model is overfitted']},
  {q:'Why are random forests better than single decision trees?', opts:['They are faster to train','They are easier to interpret','They require less data','They average many trees, reducing variance and overfitting']},
  {q:'Cross-validation is used to:', opts:['Speed up model training','Get an honest estimate of model performance on unseen data','Select the best features','Correct for multiple testing']},
  {q:'Why is Bonferroni correction too conservative for RNA-Seq?', opts:['It demands extremely small p-values, causing you to miss many real effects','It does not work with count data','It requires normally distributed data','It only works with fewer than 100 tests']},
  {q:'A study with n=10,000 finds a gene with log2FC = 0.01 and p = 0.0001. This result is:', opts:['Biologically important because the p-value is very small','Statistically significant but biologically meaningless (tiny effect size)','A false positive','Impossible']},
  {q:'Which is NOT a source of variability in a genomics experiment?', opts:['Biological differences between individuals','The programming language used for analysis','Batch effects from different sequencing runs','Differences in library preparation']},
  // --- NEW HARDER ---
  {q:'A 95% confidence interval for a mean gene expression difference is [1.2, 4.8]. What does this mean?', opts:['There is a 95% probability the true mean is in this range','If you repeated the experiment many times, 95% of such intervals would contain the true mean','The p-value is 0.05','The effect size is between 1.2 and 4.8 fold']},
  {q:'In a paired t-test vs an unpaired t-test, the paired test is preferred when:', opts:['Sample sizes are unequal','The same subjects are measured before and after treatment','Data is not normally distributed','You have more than 2 groups']},
  {q:'ANOVA tests whether:', opts:['Two groups have equal variance','Means differ across 3 or more groups','Data follows a normal distribution','Two variables are correlated']},
  {q:'In linear regression, R² = 0.75 means:', opts:['The slope is 0.75','75% of the variance in y is explained by x','The p-value is 0.25','The correlation is 0.75']},
  {q:'A logistic regression coefficient of 1.5 for a gene means:', opts:['The gene increases expression by 1.5 fold','The log-odds of the outcome increase by 1.5 for each unit increase in the gene','The probability of disease is 1.5%','The gene is 1.5 times more expressed']},
  {q:'Pseudoreplication occurs when:', opts:['You use too many replicates','Multiple measurements from the same biological unit are treated as independent samples','You apply the wrong statistical test','You fail to correct for multiple testing']},
  {q:'In PCA, the first principal component:', opts:['Has the smallest variance','Explains the most variance in the data','Is always correlated with batch effects','Represents the mean of all variables']},
  {q:'The negative binomial distribution is used in RNA-Seq because:', opts:['Read counts are always normally distributed','It handles overdispersion where variance exceeds the mean','It is simpler than the Poisson distribution','It does not require replicates']},
  {q:'HARKing stands for:', opts:['High Accuracy Ranking of Known Genes','Hypothesizing After Results are Known','Hierarchical Analysis of RNA-seq Kinetics','Haplotype Association with Regulatory Knockouts']},
  {q:'Statistical power is:', opts:['The probability of a Type I error','The probability of detecting a real effect when it exists','The sample size needed for significance','The effect size divided by standard deviation']},
  {q:'In experimental design, a confounder is:', opts:['A variable you are testing','A variable associated with both the predictor and outcome that can bias results','A technical replicate','A batch effect that has been corrected']},
  {q:'The Wilcoxon rank-sum test is preferred over a t-test when:', opts:['Sample sizes are large','Data is heavily skewed or has outliers','You have more than 2 groups','You need to correct for multiple testing']},
  {q:'Regression to the mean means:', opts:['All values eventually converge to the population mean','Extreme values on first measurement tend to be less extreme on remeasurement','Linear regression always predicts the mean','The regression coefficient equals the mean']},
  {q:'In a GWAS, the significance threshold is p < 5×10⁻⁸ rather than 0.05 because:', opts:['GWAS data is noisier than RNA-Seq','Millions of SNPs are tested simultaneously requiring extreme multiple testing correction','The effect sizes are smaller','The sample sizes are larger']},
  {q:'Overfitting in a machine learning model is best detected by:', opts:['High training accuracy','Large difference between training accuracy and test/cross-validation accuracy','Low p-values','High AUC on training data']},
];

let statExamTimer = null;
let statExamSeconds = 45 * 60;
let statExamAnswers = {};

window.startStatExam = function() {
  clearInterval(statExamTimer);
  statExamAnswers = {};
  document.getElementById('statExamIntro').style.display = 'none';
  document.getElementById('statExamQuestions').style.display = 'block';
  renderStatExamQuestions();
  startStatTimer();
};

function renderStatExamQuestions() {
  const container = document.getElementById('statExamQList');
  container.innerHTML = STAT_EXAM_QUESTIONS.map((q, i) => `
    <div style="background:var(--bg-card);border:1px solid var(--border);border-radius:10px;padding:1.5rem;margin-bottom:1rem;">
      <p style="font-weight:600;margin-bottom:1rem;"><span style="color:var(--accent);">${i+1}.</span> ${q.q}</p>
      ${['a','b','c','d'].map((opt, j) => `
        <label style="display:flex;align-items:center;gap:.75rem;padding:.6rem .75rem;border-radius:8px;cursor:pointer;margin-bottom:.4rem;border:1px solid transparent;">
          <input type="radio" name="seq${i+1}" value="${opt}" onchange="statExamAnswers[${i+1}]='${opt}';updateStatExamProgress();" style="accent-color:var(--accent);">
          <span style="font-size:.9rem;">${q.opts[j]}</span>
        </label>
      `).join('')}
    </div>
  `).join('');
}

window.updateStatExamProgress = function() {
  const el = document.getElementById('statExamProgress');
  if (el) el.textContent = `${Object.keys(statExamAnswers).length} of 30 answered`;
};

function startStatTimer() {
  statExamSeconds = 45 * 60;
  statExamTimer = setInterval(() => {
    statExamSeconds--;
    const m = Math.floor(statExamSeconds / 60);
    const s = statExamSeconds % 60;
    const el = document.getElementById('statExamTimer');
    if (el) {
      el.textContent = `${m}:${s.toString().padStart(2,'0')}`;
      if (statExamSeconds <= 300) el.style.color = 'var(--red)';
    }
    if (statExamSeconds <= 0) { clearInterval(statExamTimer); window.submitStatExam(); }
  }, 1000);
}

window.submitStatExam = function() {
  clearInterval(statExamTimer);
  const unanswered = 30 - Object.keys(statExamAnswers).length;
  if (unanswered > 0 && statExamSeconds > 0) {
    if (!confirm(`You have ${unanswered} unanswered questions. Submit anyway?`)) { startStatTimer(); return; }
  }
  document.getElementById('statExamQuestions').style.display = 'none';
  document.getElementById('statExamResult').style.display = 'block';
  document.getElementById('statExamResult').innerHTML = '<p style="color:var(--text-muted);">Grading...</p>';
  fetch('/api/submit_exam.php', {
    method: 'POST', headers: {'Content-Type':'application/json'},
    body: JSON.stringify({answers: statExamAnswers, course: 'stats'})
  })
  .then(r => r.json())
  .then(res => {
    if (res.error) { document.getElementById('statExamResult').innerHTML = `<p style="color:var(--red);">${res.error}</p>`; return; }
    if (res.passed) {
      document.getElementById('statExamResult').innerHTML = `
        <div style="background:linear-gradient(135deg,rgba(74,222,128,.1),rgba(56,189,248,.1));border:1px solid var(--green);border-radius:16px;padding:2.5rem;">
          <div style="margin-bottom:1.5rem;"><i data-lucide="trophy" style="width:56px;height:56px;color:var(--green);"></i></div>
          <h2 style="color:var(--green);margin-bottom:.5rem;">Congratulations!</h2>
          <p style="font-size:1.1rem;margin-bottom:.5rem;">You passed with <strong>${res.score}%</strong></p>
          <div style="background:var(--bg-card);border:1px solid var(--border);border-radius:10px;padding:1rem;margin-bottom:1.5rem;">
            <p style="font-size:.8rem;color:var(--text-muted);margin-bottom:.25rem;">Certificate ID</p>
            <p style="font-family:monospace;font-size:1.1rem;font-weight:700;color:var(--accent);">${res.cert_code}</p>
          </div>
          <button onclick="navigate('cert-${res.cert_code}')" style="padding:.75rem 2rem;background:var(--accent);color:#0f172a;border:none;border-radius:8px;font-weight:700;cursor:pointer;">View Certificate</button>
        </div>`;
      refreshIcons();
    } else {
      document.getElementById('statExamResult').innerHTML = `
        <div style="background:var(--bg-card);border:1px solid var(--border);border-radius:16px;padding:2.5rem;">
          <div style="margin-bottom:1.5rem;"><i data-lucide="rotate-ccw" style="width:56px;height:56px;color:var(--orange);"></i></div>
          <h2 style="margin-bottom:.5rem;">Not quite there yet</h2>
          <p style="font-size:1.1rem;margin-bottom:.5rem;">You scored <strong style="color:var(--orange);">${res.score}%</strong> (${res.correct}/${res.total} correct)</p>
          <p style="color:var(--text-muted);font-size:.9rem;margin-bottom:1.5rem;">You need 80% to pass. Review the chapters and try again.</p>
          <p style="font-size:.9rem;">To request a reexam, email <a href="mailto:contact@bioskillslab.dev" style="color:var(--accent);">contact@bioskillslab.dev</a></p>
        </div>`;
      refreshIcons();
    }
  })
  .catch(() => { document.getElementById('statExamResult').innerHTML = '<p style="color:var(--red);">Network error. Please contact contact@bioskillslab.dev</p>'; });
};

// ── EXAM PAGES: the learner sees what check_attempt reports ──
function stopExamTimers() {
  clearInterval(examTimer); examTimer = null;
  clearInterval(statExamTimer); statExamTimer = null;
}

async function loadExamPage(el, seq) {
  const r = await fetchHtml('chapters/exam.html', seq);
  if (r.kind) { showFetchProblem(el, 'exam', r, seq); return; }
  el.innerHTML = r.html;
  refreshIcons();
  checkAndInitExam(el, 'bioinfo');
  el.setAttribute('data-status', 'ready');
}

async function loadStatExamPage(el, seq) {
  const r = await fetchHtml('chapters/stats/statexam.html', seq);
  if (r.kind) { showFetchProblem(el, 'stat-exam', r, seq); return; }
  el.innerHTML = r.html;
  refreshIcons();
  checkAndInitExam(el, 'stats');
  el.setAttribute('data-status', 'ready');
}

function checkAndInitExam(el, course) {
  const authGate = el.querySelector('#' + (course === 'stats' ? 'statExamAuthGate' : 'examAuthGate'));
  const intro    = el.querySelector('#' + (course === 'stats' ? 'statExamIntro'    : 'examIntro'));
  const result   = el.querySelector('#' + (course === 'stats' ? 'statExamResult'   : 'examResult'));
  if (!authGate || !intro || !result) return;

  if (!window.currentUser) {
    authGate.style.display = 'block';
    intro.style.display    = 'none';
    return;
  }

  authGate.style.display = 'none';
  fetch('/api/check_attempt.php?course=' + course)
    .then(r => r.json())
    .then(data => {
      if (!el.contains(result)) return; // the learner has already left this page
      if (data && data.passed) {
        const code = String(data.cert_code == null ? '' : data.cert_code).replace(/[^A-Za-z0-9]/g, '');
        intro.style.display  = 'none';
        result.style.display = 'block';
        result.innerHTML = `
          <div style="background:linear-gradient(135deg,rgba(74,222,128,.1),rgba(56,189,248,.1));border:1px solid var(--green);border-radius:16px;padding:2.5rem;">
            <div style="margin-bottom:1.5rem;"><i data-lucide="trophy" style="width:56px;height:56px;color:var(--green);"></i></div>
            <h2 style="color:var(--green);margin-bottom:.5rem;">You already passed!</h2>
            <p style="font-size:.9rem;color:var(--text-muted);margin-bottom:1.5rem;">Score: ${escapeHtml(data.score)}%</p>
            <div style="background:var(--bg-card);border:1px solid var(--border);border-radius:10px;padding:1rem;margin-bottom:1.5rem;">
              <p style="font-size:.8rem;color:var(--text-muted);margin-bottom:.25rem;">Certificate ID</p>
              <p style="font-family:monospace;font-size:1.1rem;font-weight:700;color:var(--accent);">${escapeHtml(code)}</p>
            </div>
            <button type="button" data-cert="${escapeHtml(code)}" onclick="navigate('cert-' + this.dataset.cert)" style="padding:.75rem 2rem;background:var(--accent);color:#0f172a;border:none;border-radius:8px;font-weight:700;cursor:pointer;">View Certificate</button>
          </div>`;
        refreshIcons();
      } else if (data && data.attempted) {
        intro.style.display  = 'none';
        result.style.display = 'block';
        result.innerHTML = `
          <div style="background:var(--bg-card);border:1px solid var(--border);border-radius:16px;padding:2.5rem;">
            <div style="margin-bottom:1.5rem;"><i data-lucide="rotate-ccw" style="width:56px;height:56px;color:var(--orange);"></i></div>
            <h2 style="margin-bottom:.5rem;">Exam already attempted</h2>
            <p style="font-size:1rem;margin-bottom:.75rem;">You scored <strong style="color:var(--orange);">${escapeHtml(data.score)}%</strong></p>
            <p style="color:var(--text-muted);font-size:.9rem;margin-bottom:.5rem;">To request a reexam, email:</p>
            <p style="font-size:1rem;font-weight:600;color:var(--accent);">contact@bioskillslab.dev</p>
          </div>`;
        refreshIcons();
      } else {
        intro.style.display = 'block';
      }
    })
    .catch(() => {
      if (!el.contains(result)) return;
      // Could not check the attempt status: show the intro; the server still enforces the attempt limit on submit.
      intro.style.display = 'block';
      const note = document.createElement('p');
      note.setAttribute('role', 'alert');
      note.style.cssText = 'color:var(--red);font-size:.85rem;margin-top:1rem;';
      note.textContent = 'We could not check your earlier attempts (network or server problem). You can still start, but the server decides whether the attempt counts.';
      intro.appendChild(note);
    });
}


// Replace Formspree with own subscribe endpoint
function captureEmail() {
  const input = document.getElementById('emailCapture');
  const msg   = document.getElementById('emailMsg');
  if (!input || !msg) return;
  const email = input.value.trim();
  if (!email || !email.includes('@')) {
    msg.innerHTML = '<span style="color:var(--red)">Please enter a valid email.</span>';
    return;
  }
  msg.innerHTML = '<span style="color:var(--text-muted)">Subscribing...</span>';
  fetch('/api/subscribe.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email })
  }).then(r => r.json()).then(res => {
    if (res.success) {
      msg.innerHTML = '<span style="color:var(--green)">✓ Subscribed! We\'ll keep you posted.</span>';
      input.value = '';
    } else {
      msg.innerHTML = '<span style="color:var(--red)">' + escapeHtml(res.error || 'Something went wrong.') + '</span>';
    }
  }).catch(() => {
    msg.innerHTML = '<span style="color:var(--red)">Network error. Try again.</span>';
  });
}
window.captureEmail = captureEmail;
