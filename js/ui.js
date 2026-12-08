/* BioSkills Lab UI layer (2027). Progressive enhancement, loaded before app.js.
   If anything in this file fails, the original pages still render. */
(function () {
  'use strict';
  var BSL = window.BSL_UI = window.BSL_UI || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return window.escapeHtml ? window.escapeHtml(s) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var reduce = function () { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); };
  var svg = function (inner, s) { return '<svg viewBox="0 0 24 24" width="' + (s || 14) + '" height="' + (s || 14) + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + inner + '</svg>'; };
  var ICON = { copy: svg('<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>', 13), check: svg('<path d="M4 12l5 5L20 6"/>', 13) };

  function toast(msg) {
    var host = $('.toast-host');
    if (!host) { host = document.createElement('div'); host.className = 'toast-host'; host.setAttribute('role', 'status'); host.setAttribute('aria-live', 'polite'); document.body.appendChild(host); }
    var t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; host.appendChild(t);
    setTimeout(function () { t.classList.add('out'); setTimeout(function () { t.remove(); }, 320); }, 3400);
  }
  function confetti(x, y) {
    if (reduce() || !Element.prototype.animate) return;
    var colors = ['#34d399', '#22d3ee', '#60a5fa', '#a78bfa', '#fbbf24'];
    for (var i = 0; i < 28; i++) {
      var p = document.createElement('i'); p.className = 'confetti'; p.style.background = colors[i % colors.length]; document.body.appendChild(p);
      var a = Math.random() * Math.PI * 2, v = 110 + Math.random() * 230, dx = Math.cos(a) * v, dy = Math.sin(a) * v - 130;
      var anim = p.animate([{ transform: 'translate(' + x + 'px,' + y + 'px) rotate(0deg)', opacity: 1 }, { transform: 'translate(' + (x + dx) + 'px,' + (y + dy + 280) + 'px) rotate(' + Math.round(Math.random() * 720 - 360) + 'deg)', opacity: 0 }], { duration: 900 + Math.random() * 500, easing: 'cubic-bezier(.2,.7,.3,1)' });
      anim.onfinish = (function (el) { return function () { el.remove(); }; })(p);
    }
  }
  function courseNow() {
    var c = null;
    ['bioinfo', 'stats', 'aiml'].forEach(function (k) { var n = document.getElementById('nav-' + k); if (n && n.style.display !== 'none') c = k; });
    return c || 'bioinfo';
  }
  function progressFor(course) {
    var ids = window.courseTrackables ? window.courseTrackables(course) : [];
    var p = (typeof state !== 'undefined' && state.progress) || {};
    var done = ids.filter(function (i) { return p[i]; }).length;
    return { ids: ids, done: done, pct: ids.length ? Math.round(done / ids.length * 100) : 0, p: p };
  }
  function nextFor(course) { var pr = progressFor(course); return pr.ids.filter(function (i) { return !pr.p[i]; })[0] || null; }
  BSL.toast = toast; BSL.confetti = confetti;

  /* ---- Sidebar: course switcher and progress card ---- */
  var COURSE_META = { bioinfo: { name: 'Bioinformatics', icon: 'dna' }, stats: { name: 'Statistics', icon: 'bar-chart-3' }, aiml: { name: 'AI / ML', icon: 'cpu' } };
  function buildSwitch() {
    var head = $('.sidebar-header');
    if (!head || $('.course-switch', head)) return;
    var sw = document.createElement('div');
    sw.className = 'course-switch'; sw.setAttribute('role', 'group'); sw.setAttribute('aria-label', 'Course');
    sw.innerHTML = Object.keys(COURSE_META).map(function (k) { return '<button type="button" data-course="' + k + '" aria-pressed="false"><i data-lucide="' + COURSE_META[k].icon + '"></i><span>' + COURSE_META[k].name + '</span></button>'; }).join('');
    sw.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-course]'), sel = $('#courseSelector');
      if (!b || !sel) return;
      sel.value = b.dataset.course;
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    });
    var card = document.createElement('div'); card.className = 'sb-course'; card.id = 'sbCourse';
    head.appendChild(sw); head.appendChild(card);
  }
  function syncSidebar() {
    var cur = courseNow();
    $$('.course-switch button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.course === cur ? 'true' : 'false'); });
    var card = $('#sbCourse');
    if (!card) return;
    var pr = progressFor(cur), name = (window.COURSES && window.COURSES[cur]) || cur;
    card.innerHTML = '<div class="sb-course-top"><span>' + esc(name) + '</span><span class="sb-course-pct">' + pr.pct + '%</span></div><div class="sb-bar"><span style="width:' + pr.pct + '%"></span></div><div class="sb-course-sub">' + pr.done + ' of ' + pr.ids.length + ' completed</div>';
  }
  function watchSidebar() {
    var mo = new MutationObserver(syncSidebar);
    ['nav-bioinfo', 'nav-stats', 'nav-aiml'].forEach(function (id) { var n = document.getElementById(id); if (n) mo.observe(n, { attributes: true, attributeFilter: ['style'] }); });
    var pt = document.getElementById('progressText');
    if (pt) mo.observe(pt, { childList: true, characterData: true, subtree: true });
  }

  /* ---- Code blocks: language label, light syntax colour, copy button ---- */
  var TOOLS = 'ls|cd|pwd|cat|head|tail|less|grep|egrep|awk|sed|cut|sort|uniq|wc|tr|find|xargs|mkdir|rm|cp|mv|touch|chmod|echo|export|source|conda|mamba|micromamba|pip|git|docker|apptainer|singularity|snakemake|nextflow|samtools|bcftools|bedtools|bwa|bwa-mem2|bowtie2|hisat2|STAR|fastqc|fastp|multiqc|gatk|salmon|kallisto|curl|wget|tar|gzip|gunzip|zcat|ssh|scp|sbatch|srun|make|python|python3|Rscript|bash|sh|for|while|if|sudo|apt|brew|rsync|md5sum|file|du|df|man|history|time|nohup|tmux|screen|blastn|blastp|makeblastdb|minimap2|picard|vcftools|tabix|bgzip|jupyter|quarto|wsl';
  var TOOL_RE = new RegExp('^(?:\\$\\s*)?(?:' + TOOLS + ')(?:\\s|$)', 'm');
  var LABEL = { bash: 'bash', python: 'python', r: 'R', fasta: 'fasta', fastq: 'fastq', vcf: 'vcf', sam: 'sam', yaml: 'yaml', json: 'json', dockerfile: 'dockerfile', snakemake: 'snakemake', text: 'text' };
  function detect(src) {
    var s = src.replace(/^\s+/, '');
    if (/^#!.*\b(ba|z)?sh\b/.test(s)) return 'bash';
    if (/^>[^\n]*\n[ACGTNUacgtnu*\-\n]{10,}/.test(s)) return 'fasta';
    if (/^@[^\n]*\n[ACGTN]+\n\+/.test(s)) return 'fastq';
    if (/^##fileformat=VCF|^#CHROM\t/m.test(s)) return 'vcf';
    if (/^@(HD|SQ|RG|PG)\t/m.test(s)) return 'sam';
    if (/^FROM\s+\S+/m.test(s) && /^(RUN|COPY|CMD|ENTRYPOINT)\b/m.test(s)) return 'dockerfile';
    if (/^rule\s+\w+:/m.test(s)) return 'snakemake';
    if (/^(name|channels|dependencies):/m.test(s)) return 'yaml';
    if (/^\s*[{[][\s\S]*[}\]]\s*$/.test(s) && /"\s*:/.test(s)) return 'json';
    var py = /(^|\n)\s*(import \w|from [\w.]+ import|def \w+\(|class \w+|print\()|\b(pd|np|sc|plt|sns|adata)\.\w+/.test(s);
    var r = /(^|\n)\s*(library|require)\(|<-|%>%|\bggplot\(|\bdata\.frame\(|\bDESeq\w*\(/.test(s);
    if (r && !py) return 'r';
    if (py && !r) return 'python';
    if (TOOL_RE.test(s) || /^\$ /m.test(s)) return 'bash';
    return 'text';
  }
  var KW_PY = /\b(def|class|import|from|as|return|if|elif|else|for|while|in|not|and|or|with|try|except|finally|lambda|None|True|False|pass|raise|yield|assert|is|global|del|break|continue|async|await)\b/g;
  var KW_R = /\b(function|if|else|for|while|repeat|in|next|break|return|TRUE|FALSE|NULL|NA|Inf|NaN|library|require)\b/g;
  var STR = /("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')/g, NUM = /\b(\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?)\b/g;
  function notContinuation(src, i) {
    var ls = src.lastIndexOf('\n', i - 1) + 1;
    if (ls === 0 || src.slice(ls, i).replace(/^[ \t]*\$?[ \t]*/, '') !== '') return true;
    var ps = src.lastIndexOf('\n', ls - 2) + 1;
    return src.slice(ps, ls - 1).replace(/\s+$/, '').slice(-1) !== '\\';
  }
  function rulesFor(lang) {
    if (lang === 'python') return [{ re: /(#[^\n]*)/g, c: 'tok-c' }, { re: /("""[\s\S]*?"""|'''[\s\S]*?''')/g, c: 'tok-s' }, { re: STR, c: 'tok-s' }, { re: /^[ \t]*(@\w[\w.]*)/gm, c: 'tok-f' }, { re: /\b(?:def|class)\s+(\w+)/g, c: 'tok-f' }, { re: KW_PY, c: 'tok-k' }, { re: NUM, c: 'tok-n' }];
    if (lang === 'r') return [{ re: /(#[^\n]*)/g, c: 'tok-c' }, { re: STR, c: 'tok-s' }, { re: /(<<-|<-|->|%>%|%in%|\|>)/g, c: 'tok-k' }, { re: KW_R, c: 'tok-k' }, { re: /\b([A-Za-z_.][\w.]*)(?=\()/g, c: 'tok-f' }, { re: NUM, c: 'tok-n' }];
    return [{ re: /(?:^|\s)(#[^\n]*)/g, c: 'tok-c' }, { re: STR, c: 'tok-s' }, { re: /(\$\{?[A-Za-z_]\w*\}?|\$[0-9@#?$!*])/g, c: 'tok-v' }, { re: /(?:^|\s)(--?[A-Za-z][\w-]*)/g, c: 'tok-f' }, { re: /(?:^\$|^|[|;]|&&)[ \t]*([A-Za-z_.\/~][\w.\/~+-]*)/gm, c: 'tok-p', ok: notContinuation }, { re: NUM, c: 'tok-n' }];
  }
  /* Every pattern puts its highlighted group at the END of the match, so the span starts at index + length - group length. */
  function nextMatch(r, pos, src) {
    for (var guard = 0; guard < 400; guard++) {
      r.re.lastIndex = pos;
      var m = r.re.exec(src);
      if (!m) return null;
      var g = m[1] !== undefined ? m[1] : m[0], st = m.index + m[0].length - g.length;
      if (!g.length || st < pos) { pos = m.index + 1; continue; }
      if (r.ok && !r.ok(src, st)) { pos = st + g.length; continue; }
      return { s: st, t: g, c: r.c };
    }
    return null;
  }
  function highlight(src, lang) {
    var rules = rulesFor(lang), cache = rules.map(function () { return undefined; }), out = '', pos = 0;
    while (pos < src.length) {
      var best = null;
      rules.forEach(function (r, i) {
        var c = cache[i];
        if (c === undefined || (c && c.s < pos)) c = cache[i] = nextMatch(r, pos, src);
        if (c && (!best || c.s < best.s)) best = c;
      });
      if (!best) break;
      out += esc(src.slice(pos, best.s)) + '<span class="' + best.c + '">' + esc(best.t) + '</span>';
      pos = best.s + best.t.length;
    }
    return out + esc(src.slice(pos));
  }

  function copyText(text, btn) {
    var label = btn.lastElementChild;
    var done = function () { btn.dataset.state = 'ok'; label.textContent = 'Copied'; setTimeout(function () { btn.dataset.state = ''; label.textContent = 'Copy'; }, 1700); };
    var fallback = function () {
      var ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;top:0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { label.textContent = 'Press Ctrl+C'; }
      ta.remove();
    };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, fallback); else fallback();
  }
  function copyPayload(src, lang) {
    var lines = src.split('\n'), real = lines.filter(function (l) { return l.trim(); }), pr = real.filter(function (l) { return /^\$ /.test(l); });
    return lang === 'bash' && real.length && pr.length >= real.length / 2 ? lines.map(function (l) { return l.replace(/^\$ /, ''); }).join('\n') : src;
  }
  function enhanceCode(root) {
    $$('pre', root).forEach(function (pre) {
      if (pre.closest('.terminal, .code-wrap') || pre.children.length > 1) return;
      var code = pre.firstElementChild && pre.firstElementChild.tagName === 'CODE' ? pre.firstElementChild : pre;
      var src = code.textContent.replace(/\n+$/, ''), lang = detect(src);
      if (/^(bash|python|r)$/.test(lang) && src.length < 20000) { try { code.innerHTML = highlight(src, lang); } catch (e) { /* keep plain text */ } }
      var wrap = document.createElement('div'); wrap.className = 'code-wrap';
      pre.parentNode.insertBefore(wrap, pre);
      var bar = document.createElement('div'); bar.className = 'code-bar';
      bar.innerHTML = '<span class="code-lang">' + esc(LABEL[lang] || lang) + '</span><button type="button" class="code-copy" aria-label="Copy code to clipboard">' + ICON.copy + '<span>Copy</span></button>';
      wrap.appendChild(bar); wrap.appendChild(pre);
      bar.querySelector('button').addEventListener('click', function (e) { copyText(copyPayload(src, lang), e.currentTarget); });
    });
  }
  function wrapTables(root) {
    $$('table', root).forEach(function (t) {
      if (t.parentNode.classList.contains('table-wrap')) return;
      var w = document.createElement('div'); w.className = 'table-wrap'; w.tabIndex = 0; w.setAttribute('role', 'region'); w.setAttribute('aria-label', 'Table');
      t.parentNode.insertBefore(w, t); w.appendChild(t);
    });
  }
  function buildToc(page) {
    var lesson = $('.lesson', page);
    if (!lesson || $('.toc', page)) return;
    var hs = $$('h2', lesson);
    if (hs.length < 3) return;
    var aside = document.createElement('aside'); aside.className = 'toc'; aside.setAttribute('aria-label', 'On this page');
    aside.innerHTML = '<p class="toc-title">On this page</p><ol>' + hs.map(function (h, i) { h.id = h.id || 'sec-' + (i + 1); return '<li><a href="#' + h.id + '" data-t="' + h.id + '">' + esc(h.textContent.trim()) + '</a></li>'; }).join('') + '</ol>';
    page.appendChild(aside); page.classList.add('has-toc');
    aside.addEventListener('click', function (e) {
      var a = e.target.closest('a[data-t]'); if (!a) return;
      e.preventDefault();
      var h = document.getElementById(a.dataset.t);
      if (h) h.scrollIntoView({ behavior: reduce() ? 'auto' : 'smooth', block: 'start' });
    });
    if (!('IntersectionObserver' in window)) return;
    var links = {}; $$('a[data-t]', aside).forEach(function (a) { links[a.dataset.t] = a; });
    links[hs[0].id].setAttribute('aria-current', 'true');
    var io = new IntersectionObserver(function (ents) {
      ents.forEach(function (en) {
        if (!en.isIntersecting || !links[en.target.id]) return;
        Object.keys(links).forEach(function (k) { links[k].removeAttribute('aria-current'); });
        links[en.target.id].setAttribute('aria-current', 'true');
      });
    }, { rootMargin: '-90px 0px -70% 0px', threshold: 0 });
    hs.forEach(function (h) { io.observe(h); });
  }

  function eyebrow(page, route) {
    var head = $('.module-header', page);
    if (!head || $('.eyebrow', head) || !/^(ch\d+|project\d+|stat\d+|statproject|aiml\d+|aiml-project)$/.test(route)) return;
    var a = $('#sidebarNav a[data-page="' + route + '"]'), cont = a && a.closest('#nav-bioinfo, #nav-stats, #nav-aiml');
    var txt = (cont && window.COURSES && window.COURSES[cont.id.replace('nav-', '')]) || '', sec = a ? a.previousElementSibling : null;
    while (sec && !(sec.classList && sec.classList.contains('nav-section'))) sec = sec.previousElementSibling;
    if (sec) txt += (txt ? ' \u00b7 ' : '') + sec.textContent.trim();
    if (!txt) return;
    var e = document.createElement('span'); e.className = 'eyebrow'; e.style.cssText = 'display:flex;margin-bottom:.95rem'; e.textContent = txt;
    head.insertBefore(e, head.firstChild);
  }
  function markComplete(page, route) {
    var btn = $('#markComplete', page);
    if (!btn || btn.dataset.ui) return;
    btn.dataset.ui = '1';
    var sync = function () { btn.classList.toggle('is-done', /Completed|\u2713/.test(btn.textContent)); };
    sync();
    new MutationObserver(sync).observe(btn, { childList: true, characterData: true, subtree: true });
    btn.addEventListener('click', function () {
      var was = btn.classList.contains('is-done');
      setTimeout(function () {
        if (was || !btn.classList.contains('is-done')) return;
        var r = btn.getBoundingClientRect(), c = window.courseOfPage ? window.courseOfPage(route) : null, pr = progressFor(c || courseNow());
        confetti(r.left + r.width / 2, r.top + r.height / 2);
        toast('Chapter complete. ' + pr.done + ' of ' + pr.ids.length + ' done in this course.');
      }, 40);
    });
  }
  function overview(page, route) {
    var m = /^course-(bioinfo|stats|aiml)$/.exec(route), co = m && $('.course-overview', page);
    if (!co) return;
    co.dataset.course = m[1];
    var act = $('.co-actions', co), pr = progressFor(m[1]);
    if (act && pr.ids.length && !$('.co-progress', co)) {
      var b = document.createElement('div'); b.className = 'co-progress'; b.setAttribute('role', 'progressbar'); b.setAttribute('aria-label', 'Course progress');
      b.setAttribute('aria-valuemin', '0'); b.setAttribute('aria-valuemax', '100'); b.setAttribute('aria-valuenow', String(pr.pct));
      b.innerHTML = '<span style="width:' + pr.pct + '%"></span>'; act.appendChild(b);
    }
  }
  var bar = null, ticking = false;
  function readBar() {
    if (bar) return bar;
    bar = document.createElement('div'); bar.id = 'readProgress'; bar.setAttribute('aria-hidden', 'true'); document.body.appendChild(bar);
    window.addEventListener('scroll', onScroll, { passive: true }); window.addEventListener('resize', onScroll);
    return bar;
  }
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      var b = readBar(), l = $('#content #lesson.active .lesson');
      if (!l) { b.classList.remove('on'); return; }
      var r = l.getBoundingClientRect(), total = r.height - window.innerHeight * 0.55, p = total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 0;
      b.classList.add('on'); b.style.transform = 'scaleX(' + p.toFixed(4) + ')';
    });
  }
  function spotlight(e) {
    var c = e.target.closest && e.target.closest('.spot');
    if (!c) return;
    var r = c.getBoundingClientRect();
    c.style.setProperty('--mx', (e.clientX - r.left) + 'px'); c.style.setProperty('--my', (e.clientY - r.top) + 'px');
  }
  function enhance() {
    var el = $('#content');
    if (!el || el.dataset.status !== 'ready') return;
    var route = el.dataset.route || '', page = $('.module-page', el);
    try {
      if (page) { enhanceCode(page); wrapTables(page); eyebrow(page, route); buildToc(page); markComplete(page, route); overview(page, route); }
    } catch (err) { if (window.console) console.error('ui enhance', err); }
    readBar(); onScroll();
    if (window.lucide && window.lucide.createIcons) { try { window.lucide.createIcons(); } catch (e2) { /* icons are optional */ } }
  }
  BSL.enhance = enhance;

  /* ==== Home page ==== */
  var CMDS = ['ls -l', 'head -n 4 reads.fastq', 'grep -c ">" sequences.fasta', 'wc -l genes.bed', 'cat counts.tsv', 'help'];
  var CARDS = [
    { k: 'bioinfo', icon: 'dna', title: 'Bioinformatics Data Skills', text: 'Unix, Python, R, file formats, alignment, RNA-Seq, variant calling and reproducible pipelines.', tags: ['14 chapters', '4 projects', 'Exam & certificate'] },
    { k: 'stats', icon: 'bar-chart-3', title: 'Statistics for Biology', text: 'Distributions, confidence intervals, p-values, regression, PCA and experimental design, with little heavy math.', tags: ['15 chapters', '1 project', 'Exam & certificate'] },
    { k: 'aiml', icon: 'cpu', title: 'AI/ML for Genomics', text: 'Classifiers, neural networks, VAEs, single-cell models, DNA language models and AlphaGenome, ending with a capstone.', tags: ['15 chapters', '1 capstone', 'No exam'] }
  ];
  var PROJECTS = [
    { id: 'project1', k: 'bioinfo', tag: 'Bioinformatics', t: 'Mystery Microbe', d: 'Identify an unknown bacterium from raw sequencing reads using QC and BLAST.' },
    { id: 'project2', k: 'bioinfo', tag: 'Bioinformatics', t: 'RNA-Seq Analysis', d: 'Run a full differential expression analysis on real published data and find dexamethasone-responsive genes.' },
    { id: 'project3', k: 'bioinfo', tag: 'Bioinformatics', t: 'Variant Calling', d: 'Call, filter, annotate and benchmark germline variants on NA12878 with GATK.' },
    { id: 'project4', k: 'bioinfo', tag: 'Bioinformatics', t: 'Single-Cell RNA-Seq', d: 'Cluster 2,700 human blood cells and annotate cell types with the PBMC 3k dataset.' },
    { id: 'statproject', k: 'stats', tag: 'Statistics', t: 'RNA-Seq Statistics', d: 'Apply the course to real RNA-Seq data: hypothesis tests, FDR control and power.' },
    { id: 'aiml-project', k: 'aiml', tag: 'AI/ML capstone', t: 'Did It Actually Help?', d: 'Compare PCA, scVI and Geneformer embeddings on single-cell data and test whether the complexity pays off.' }
  ];
  var PITFALLS = ['Confusing FASTA and FASTQ formats', 'Using the wrong reference genome build (hg19 vs hg38)', 'Mixing up 0-based (BED) and 1-based (VCF, GFF) coordinates', 'Skipping multiple-testing correction when testing thousands of genes', 'Feeding normalized counts to DESeq2, which needs raw counts', 'Editing raw data instead of treating it as read-only'];
  var PCOL = { 'Foundations': 'var(--accent)', 'Programming': 'var(--purple)', 'Data & Formats': 'var(--green)', 'Analysis': 'var(--orange)', 'Projects': 'var(--red)' };
  var ic = function (name, s) { return '<i data-lucide="' + name + '"' + (s ? ' style="width:' + s + 'px;height:' + s + 'px"' : '') + '></i>'; };

  function startTarget() {
    var c = 'bioinfo';
    try { c = typeof savedCourse === 'function' ? savedCourse() : courseNow(); } catch (e) { c = courseNow(); }
    var pr = progressFor(c), n = pr.ids.filter(function (i) { return !pr.p[i]; })[0];
    return { id: n || pr.ids[0] || 'ch1', resume: pr.done > 0 };
  }
  function heroHtml() {
    var st = startTarget();
    return '<section class="hero2" aria-labelledby="h1home"><div class="hero2-copy">' +
      '<a class="pill" href="#/aiml-project"><span class="pulse" aria-hidden="true"></span>Updated November 2026 \u00b7 new AI/ML capstone ' + ic('arrow-right', 14) + '</a>' +
      '<h1 id="h1home">Turn raw sequencing data into <em>answers.</em></h1>' +
      '<p class="lede">Three free, hands-on courses in bioinformatics, statistics and AI for genomics. Practice in a built-in terminal, test yourself with quizzes, build real projects and earn a verifiable certificate.</p>' +
      '<div class="hero2-cta"><a class="btn btn-primary btn-lg" href="#/' + esc(st.id) + '">' + ic('play', 18) + (st.resume ? 'Continue learning' : 'Start learning') + '</a><a class="btn btn-ghost btn-lg" href="#courses" data-scroll="courses">Explore the courses</a></div>' +
      '<ul class="proof"><li><b>44</b> chapters</li><li><b>303</b> quiz questions</li><li><b>6</b> projects</li><li>Free, no sign-up to learn</li></ul></div>' +
      '<div class="hero2-visual" aria-hidden="true"><canvas id="heroHelix"></canvas>' +
      '<div class="demo"><div class="demo-bar"><i></i><i></i><i></i><span>~/project \u2014 bash</span></div><div class="demo-body" id="demoBody"></div><span class="demo-note">Illustrative output</span></div>' +
      '<span class="chipfloat cf-1"><b>' + ic('dna') + '</b>Bioinformatics</span><span class="chipfloat cf-2"><b>' + ic('bar-chart-3') + '</b>Statistics</span><span class="chipfloat cf-3"><b>' + ic('cpu') + '</b>AI for genomics</span></div></section>';
  }
  function coursesHtml() {
    var cards = CARDS.map(function (c) {
      var pr = progressFor(c.k), cta = pr.done === 0 ? 'Start course' : (pr.ids.length && pr.done >= pr.ids.length ? 'Review course' : 'Continue course');
      return '<a class="course-card spot" data-course="' + c.k + '" href="#/course/' + c.k + '"><span class="cc-icon">' + ic(c.icon) + '</span><h3>' + esc(c.title) + '</h3><p>' + esc(c.text) + '</p>' +
        '<div class="cc-tags">' + c.tags.map(function (t) { return '<span class="chip">' + esc(t) + '</span>'; }).join('') + '</div>' +
        '<div class="cc-prog"><div class="cc-prog-row"><span>' + pr.done + ' of ' + pr.ids.length + ' completed</span><span>' + pr.pct + '%</span></div><div class="cc-bar"><span style="width:' + pr.pct + '%"></span></div></div>' +
        '<div class="cc-go"><span>' + cta + '</span>' + ic('arrow-right') + '</div></a>';
    }).join('');
    return '<section id="courses" class="courses2" aria-labelledby="h-courses"><div class="sec-head"><span class="eyebrow">Courses</span><h2 id="h-courses">Pick a path. Start in minutes.</h2><p>Each course stands on its own. Take them in order, or jump to the one that matches your work.</p></div><div class="grid3">' + cards + '</div>' +
      '<div class="refbar"><span>Also:</span><a class="chip" href="#/resources">Resource library</a><a class="chip" href="#/glossary">Glossary</a><a class="chip" href="#/cheatsheets">Cheat sheets</a></div></section>';
  }

  function tryHtml() {
    return '<section class="try2" aria-labelledby="h-try"><div class="stage"><div><span class="eyebrow">Interactive terminal</span><h2 id="h-try">Practice real commands. Break nothing.</h2>' +
      '<p>A simulated Linux shell with a small genomics project inside. Click a command to run it, or type your own. Start with <code>help</code>.</p>' +
      '<div class="cmd-chips">' + CMDS.map(function (c) { return '<button type="button" class="cmd-chip" data-cmd="' + esc(c) + '">' + esc(c) + '</button>'; }).join('') + '</div></div>' +
      '<div class="terminal"><div class="terminal-bar"><div class="dot r"></div><div class="dot y"></div><div class="dot g"></div><span class="title">biolab \u2014 bash</span></div><div class="terminal-body">' +
      '<div class="line output">Welcome! Files: sequences.fasta, reads.fastq, genes.bed, counts.tsv</div><div class="line output">Type help to see the available commands.</div>' +
      '<div class="terminal-input-line"><span class="prompt">user@biolab:~$</span><input type="text" class="terminal-input" aria-label="Terminal input" autocomplete="off" autocapitalize="off" spellcheck="false"></div></div></div></div></section>';
  }
  function stepsHtml() {
    var S = [['book-open', 'Read short, focused lessons', 'Each chapter explains the why, then shows the commands, with code blocks you can copy in one click.'], ['terminal', 'Practice as you go', 'Try commands in the built-in terminal and check yourself with a quiz after every chapter.'], ['award', 'Prove what you can do', 'Finish the hands-on projects, then take the final exam for a verifiable certificate (Bioinformatics and Statistics).']];
    return '<section aria-labelledby="h-how"><div class="sec-head"><span class="eyebrow">How it works</span><h2 id="h-how">Learn it, use it, prove it.</h2></div><div class="steps">' + S.map(function (s) { return '<div class="step"><span class="cc-icon">' + ic(s[0]) + '</span><h3>' + s[1] + '</h3><p>' + s[2] + '</p></div>'; }).join('') + '</div></section>';
  }
  function pathHtml() {
    var list = typeof chapters !== 'undefined' ? chapters : [], parts = [], idx = {}, p = (typeof state !== 'undefined' && state.progress) || {};
    list.forEach(function (c) { if (!(c.part in idx)) { idx[c.part] = parts.length; parts.push({ name: c.part, items: [] }); } parts[idx[c.part]].items.push(c); });
    return '<section aria-labelledby="h-path"><div class="sec-head"><span class="eyebrow">Bioinformatics roadmap</span><h2 id="h-path">A clear path through the field.</h2><p>Fourteen chapters in four parts, then four projects that put it all together.</p></div><div class="path">' +
      parts.map(function (pt) { return '<div class="path-row" style="--pc:' + (PCOL[pt.name] || 'var(--accent)') + '"><h3>' + esc(pt.name) + '</h3><div class="path-links">' + pt.items.map(function (c) { return '<a href="#/' + esc(c.id) + '"' + (p[c.id] ? ' class="done"' : '') + '>' + esc(c.title.replace(/^Project: /, '')) + '</a>'; }).join('') + '</div></div>'; }).join('') + '</div></section>';
  }
  function projectsHtml() {
    var col = { bioinfo: 'var(--c-bioinfo)', stats: 'var(--c-stats)', aiml: 'var(--c-aiml)' };
    return '<section aria-labelledby="h-proj"><div class="sec-head"><span class="eyebrow">Projects</span><h2 id="h-proj">Build things that look like real work.</h2><p>Six projects on real datasets, from a mystery microbe to a single-cell capstone.</p></div><div class="proj-grid">' +
      PROJECTS.map(function (j) { return '<a class="proj-card spot" style="--cc:' + col[j.k] + '" href="#/' + j.id + '"><span class="eyebrow">' + esc(j.tag) + '</span><h3>' + esc(j.t) + '</h3><p>' + esc(j.d) + '</p></a>'; }).join('') + '</div></section>';
  }
  function pitsHtml() {
    return '<section aria-labelledby="h-pit"><div class="sec-head"><span class="eyebrow">Learn from others\u2019 mistakes</span><h2 id="h-pit">Six classic traps, covered early.</h2></div><div class="pit-grid">' +
      PITFALLS.map(function (t) { return '<div class="pit"><span aria-hidden="true">' + ic('triangle-alert', 18) + '</span>' + esc(t) + '</div>'; }).join('') + '</div></section>';
  }
  function bookHtml() {
    return '<section class="book2" aria-labelledby="h-book"><img src="img/book-cover.jpg" width="168" height="252" loading="lazy" alt="Cover of the book Artificial Intelligence for Biology"><div><span class="eyebrow">New book</span><h2 id="h-book">Artificial Intelligence for Biology</h2>' +
      '<p class="sub">How Machines Learned to Read, and Rewrite, Life</p><p style="margin:0 0 1.2rem;color:var(--text-muted)">By Aadil Rashid Bhat, PhD. The story of how AI changed biology, written for biologists, with no heavy math.</p>' +
      '<a class="btn btn-primary" href="https://www.amazon.com/dp/B0HC7P65QM" target="_blank" rel="noopener">' + ic('shopping-cart', 16) + 'View on Amazon</a></div></section>';
  }
  function newsHtml() {
    return '<section class="news2" aria-labelledby="h-news"><span class="eyebrow">Stay in the loop</span><h2 id="h-news">New lessons, straight to your inbox.</h2><p>Get a short note when we add chapters, datasets or projects.</p>' +
      '<div class="news-form"><input type="email" id="emailCapture" placeholder="you@example.com" aria-label="Email address" autocomplete="email"><button type="button" onclick="captureEmail()">Subscribe</button></div><div id="emailMsg" role="status" style="margin-top:.7rem;font-size:.85rem"></div>' +
      '<p class="fine">We email only about new lessons and projects. Write to contact@bioskillslab.dev to unsubscribe.</p></section>';
  }
  function authorHtml() {
    return '<section><div class="author2"><span class="avatar" aria-hidden="true">AB</span><div style="flex:1;min-width:14rem"><h3>Built by Aadil Rashid Bhat, PhD</h3><p>Bioinformatics developer and educator, making genomics accessible to everyone.</p>' +
      '<div class="links"><a href="mailto:contact@bioskillslab.dev">' + ic('mail', 15) + 'contact@bioskillslab.dev</a><a href="https://www.linkedin.com/in/aadil-bhat-phd-ba212b12a/" target="_blank" rel="noopener">' + ic('external-link', 15) + 'LinkedIn</a><a href="https://razorpay.me/@bioskillslab" target="_blank" rel="noopener">' + ic('coffee', 15) + 'Support this project</a></div></div></div></section>';
  }

  /* ---- Hero helix (canvas) and typing demo ---- */
  function startHelix(canvas) {
    var ctx = canvas.getContext && canvas.getContext('2d');
    if (!ctx) return;
    var W = 0, H = 0, t = 0, raf = 0, onscreen = true, still = reduce(), N = 54, BASES = ['#34d399', '#fbbf24', '#a78bfa', '#38bdf8'];
    function size() { var d = Math.min(2, window.devicePixelRatio || 1), r = canvas.getBoundingClientRect(); W = r.width; H = r.height; canvas.width = Math.max(1, Math.round(W * d)); canvas.height = Math.max(1, Math.round(H * d)); ctx.setTransform(d, 0, 0, d, 0, 0); }
    function dot(x, y, r, col, a, glow) { ctx.globalAlpha = a; ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = glow; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill(); ctx.shadowBlur = 0; }
    function frame() {
      ctx.clearRect(0, 0, W, H); ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(-0.2); ctx.translate(-W / 2, -H / 2);
      var amp = Math.min(H * 0.2, 92), x0 = W * 0.03, x1 = W * 0.97, pts = [], i;
      for (i = 0; i < N; i++) { var s = i / (N - 1), th = s * Math.PI * 7 + t, env = 0.5 + 0.5 * Math.sin(s * Math.PI); pts.push({ x: x0 + (x1 - x0) * s, a: H / 2 + Math.sin(th) * amp * env, b: H / 2 - Math.sin(th) * amp * env, d: Math.cos(th), i: i }); }
      [['a', 'rgba(52,211,153,.55)'], ['b', 'rgba(96,165,250,.55)']].forEach(function (st) { ctx.globalAlpha = 1; ctx.beginPath(); pts.forEach(function (p, k) { k ? ctx.lineTo(p.x, p[st[0]]) : ctx.moveTo(p.x, p[st[0]]); }); ctx.strokeStyle = st[1]; ctx.lineWidth = 2.2; ctx.stroke(); });
      pts.slice().sort(function (p, q) { return p.d - q.d; }).forEach(function (p) {
        var c1 = BASES[p.i % 4], c2 = BASES[(p.i % 4) ^ 1], my = (p.a + p.b) / 2, k = 0.3 + 0.7 * Math.abs(Math.sin(Math.acos(p.d)));
        ctx.lineWidth = 1.6; ctx.globalAlpha = 0.5 * k;
        ctx.strokeStyle = c1; ctx.beginPath(); ctx.moveTo(p.x, p.a); ctx.lineTo(p.x, my); ctx.stroke();
        ctx.strokeStyle = c2; ctx.beginPath(); ctx.moveTo(p.x, my); ctx.lineTo(p.x, p.b); ctx.stroke();
        var fa = p.d > 0;
        dot(p.x, fa ? p.b : p.a, 2.6 + 1.2 * (1 - Math.abs(p.d)), fa ? c2 : c1, 0.45, 0);
        dot(p.x, fa ? p.a : p.b, 3.2 + 2.2 * Math.abs(p.d), fa ? c1 : c2, 0.95, 14 * Math.abs(p.d));
      });
      ctx.restore(); ctx.globalAlpha = 1;
    }
    function loop() { if (!canvas.isConnected || !onscreen || document.hidden) { raf = 0; return; } frame(); t += 0.012; raf = requestAnimationFrame(loop); }
    function resume() { if (canvas.isConnected) { if (!raf && !still && onscreen && !document.hidden) loop(); } else document.removeEventListener('visibilitychange', resume); }
    size(); frame();
    if (window.ResizeObserver) new ResizeObserver(function () { size(); if (!raf) frame(); }).observe(canvas);
    if (window.IntersectionObserver) new IntersectionObserver(function (es) { onscreen = es[0].isIntersecting; resume(); }).observe(canvas);
    document.addEventListener('visibilitychange', resume);
    if (!still) loop();
  }
  var DEMO = [
    { c: 'fastqc sample_R1.fastq.gz', o: ['Analysis complete for sample_R1.fastq.gz'] },
    { c: 'bwa mem -t 8 ref.fa R1.fq R2.fq | samtools sort -o aligned.bam', o: [] },
    { c: 'samtools flagstat aligned.bam', o: ['2408678 + 0 in total (QC-passed reads + QC-failed reads)', '2377145 + 0 mapped (98.69% : N/A)'] },
    { c: 'bcftools view -H variants.vcf.gz | wc -l', o: ['12481'] }
  ];
  function runDemo(host) {
    if (!host) return;
    var row = function (c, o) { return '<div class="demo-line">' + (c ? '<span class="p">$ </span><span class="c">' + esc(c) + '</span>' : '<span class="o">' + esc(o) + '</span>') + '</div>'; };
    if (reduce()) { host.innerHTML = DEMO.map(function (s) { return row(s.c) + s.o.map(function (o) { return row('', o); }).join(''); }).join(''); return; }
    var wait = function (ms, fn) { setTimeout(function () { if (host.isConnected) fn(); }, ms); };
    function step(i) {
      if (i >= DEMO.length) { wait(3400, function () { host.innerHTML = ''; step(0); }); return; }
      var s = DEMO[i], d = document.createElement('div'), n = 0, c;
      d.className = 'demo-line'; d.innerHTML = '<span class="p">$ </span><span class="c"></span><span class="demo-cursor"></span>'; host.appendChild(d); c = d.querySelector('.c');
      (function type() { if (!host.isConnected) return; if (n <= s.c.length) { c.textContent = s.c.slice(0, n++); setTimeout(type, 20 + Math.random() * 28); } else { d.querySelector('.demo-cursor').remove(); out(0); } })();
      function out(k) { if (k >= s.o.length) { wait(500, function () { step(i + 1); }); return; } wait(240, function () { host.insertAdjacentHTML('beforeend', row('', s.o[k])); out(k + 1); }); }
    }
    step(0);
  }

  /* ---- Public hooks and boot ---- */
  BSL.renderHome = function (el) {
    el.innerHTML = '<div class="home">' + heroHtml() + coursesHtml() + tryHtml() + stepsHtml() + pathHtml() + projectsHtml() + pitsHtml() + bookHtml() + newsHtml() + authorHtml() + '</div>';
    if (window.lucide && window.lucide.createIcons) { try { window.lucide.createIcons(); } catch (e) { /* icons are optional */ } }
    var term = $('.terminal', el);
    if (term && typeof initTerminal === 'function') initTerminal(term);
    $$('[data-scroll]', el).forEach(function (a) { a.addEventListener('click', function (ev) { var t = document.getElementById(a.dataset.scroll); if (t) { ev.preventDefault(); t.scrollIntoView({ behavior: reduce() ? 'auto' : 'smooth', block: 'start' }); } }); });
    var chips = $('.cmd-chips', el);
    if (chips) chips.addEventListener('click', function (ev) {
      var b = ev.target.closest('.cmd-chip'), inp = $('.terminal-input', el);
      if (!b || !inp) return;
      inp.focus({ preventScroll: true }); inp.value = b.dataset.cmd;
      inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    var cv = $('#heroHelix', el);
    if (cv) startHelix(cv);
    runDemo($('#demoBody', el));
    return true;
  };
  function init() {
    try { buildSwitch(); syncSidebar(); watchSidebar(); } catch (e) { if (window.console) console.error('ui sidebar', e); }
    var el = $('#content');
    if (!el) return;
    new MutationObserver(function () { if (el.dataset.status === 'ready') enhance(); }).observe(el, { attributes: true, attributeFilter: ['data-status'] });
    el.addEventListener('pointermove', spotlight, { passive: true });
    if (el.dataset.status === 'ready') enhance();
    if (window.lucide && window.lucide.createIcons) { try { window.lucide.createIcons(); } catch (e2) { /* icons are optional */ } }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
