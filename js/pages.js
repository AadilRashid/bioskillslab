/* BioSkills Lab: course overview pages and site search.
   Loaded before app.js. It only touches app.js globals (state, COURSES, navigate, ...) when a function runs. */
(function () {
  'use strict';

  var META = {
    bioinfo: {
      summary: 'Hands-on bioinformatics from first principles: Unix, Git, Python, R, sequence formats, alignment, RNA-Seq, variant calling and reproducible pipelines.',
      audience: 'Biologists, students and researchers who want to analyse sequencing data themselves.',
      prereq: 'None. The course starts from scratch with what bioinformatics is and how to set up your environment.',
      outcomes: [
        'Navigate Linux and process files with grep, awk, sed and pipes',
        'Parse FASTA/FASTQ files and automate tasks with Python and Biopython',
        'Visualize data and run differential expression analysis with R, ggplot2 and DESeq2',
        'Align reads with BWA or STAR and manipulate BAM files with samtools',
        'Call variants with GATK and annotate VCF files',
        'Build reproducible pipelines with Snakemake, Git and Docker'
      ],
      exam: true
    },
    stats: {
      summary: 'Statistics for biologists, with little heavy math: distributions, confidence intervals, p-values, multiple testing, regression, PCA and experimental design.',
      audience: 'Biologists who run experiments or analyse genomics data and want to use statistics correctly.',
      prereq: 'None formally. The course is written for biologists and avoids heavy mathematics.',
      outcomes: [
        'Explain what a sample, a distribution and a confidence interval tell you',
        'Interpret p-values and statistical significance, and correct for multiple testing',
        'Choose between t-tests, ANOVA, regression and generalized linear models',
        'Use classification, PCA and clustering on biological data',
        'Design experiments and recognize common statistical traps'
      ],
      exam: true
    },
    aiml: {
      summary: 'AI and machine learning for genomics, from first principles to foundation models, ending with a capstone that asks whether the added complexity actually helps.',
      audience: 'Biologists and data analysts who want to understand where machine learning helps in genomics, and where it does not.',
      prereq: 'No formal prerequisites are enforced. Some Python and basic statistics make the later chapters easier, so the Bioinformatics and Statistics courses are a good preparation.',
      outcomes: [
        'Tell AI, ML, deep learning and LLMs apart, and know when not to use AI',
        'Build and evaluate classifiers for biological data',
        'Work with neural networks, autoencoders and variational autoencoders',
        'Explore single-cell representations with scVI',
        'Understand DNA language models, AlphaGenome and graph neural networks'
      ],
      exam: false
    }
  };

  function esc(s) { return window.escapeHtml ? window.escapeHtml(s) : String(s); }

  function courseParts(course) {
    var nav = document.getElementById('nav-' + course);
    var parts = [];
    var cur = null;
    if (!nav) return parts;
    Array.prototype.forEach.call(nav.children, function (n) {
      if (n.classList && n.classList.contains('nav-section')) {
        cur = { title: n.textContent.trim(), links: [] };
        parts.push(cur);
      } else if (n.tagName === 'A' && n.dataset.page && !/^course-/.test(n.dataset.page) && n.dataset.page !== 'verify') {
        if (!cur) { cur = { title: 'Pages', links: [] }; parts.push(cur); }
        cur.links.push({ id: n.dataset.page, title: window.linkText ? window.linkText(n) : n.textContent.trim() });
      }
    });
    return parts.filter(function (p) { return p.links.length; });
  }

  window.renderCourseOverview = function (el, course) {
    var meta = META[course];
    if (!meta) { if (window.renderNotFound) window.renderNotFound(el, 'course-' + course); return; }
    var name = (window.COURSES && window.COURSES[course]) || course;
    var progress = (typeof state !== 'undefined' && state.progress) || {};
    var ids = window.courseTrackables ? window.courseTrackables(course) : [];
    var done = ids.filter(function (i) { return progress[i]; }).length;
    var next = ids.filter(function (i) { return !progress[i]; })[0];
    var navLink = function (id) { return document.querySelector('#sidebarNav a[data-page="' + id + '"]'); };
    var cta;
    if (!ids.length) cta = '';
    else if (!next) cta = '<span class="co-done">All ' + ids.length + ' chapters and projects completed.</span>';
    else {
      var label = (window.linkText && navLink(next)) ? window.linkText(navLink(next)) : next;
      cta = '<a class="hero-btn co-continue" href="#/' + esc(next) + '" style="text-decoration:none;display:inline-flex;">' + (done ? 'Continue: ' : 'Start: ') + esc(label) + '</a>';
    }
    var partsHtml = courseParts(course).map(function (p) {
      return '<section class="co-part"><h3>' + esc(p.title) + '</h3><ul>' + p.links.map(function (l) {
        return '<li><a href="#/' + esc(l.id) + '">' + esc(l.title) + '</a>' + (progress[l.id] ? ' <span class="co-check" aria-label="completed">\u2713</span>' : '') + '</li>';
      }).join('') + '</ul></section>';
    }).join('');
    var examText = meta.exam
      ? 'This course has a final exam and a verifiable certificate. You need a free account to sit the exam.'
      : 'This course does not have an exam or certificate. It ends with a capstone project.';
    el.innerHTML =
      '<div class="module-page course-overview">' +
      '<div class="module-header"><h1>' + esc(name) + '</h1><p>' + esc(meta.summary) + '</p></div>' +
      '<div class="co-actions">' + cta + (ids.length ? '<span class="co-count">' + done + ' of ' + ids.length + ' completed</span>' : '') + '</div>' +
      '<div class="co-grid">' +
      '<section class="co-card"><h2>Who it is for</h2><p>' + esc(meta.audience) + '</p></section>' +
      '<section class="co-card"><h2>Prerequisites</h2><p>' + esc(meta.prereq) + '</p></section>' +
      '<section class="co-card co-wide"><h2>What you will be able to do</h2><ul>' + meta.outcomes.map(function (o) { return '<li>' + esc(o) + '</li>'; }).join('') + '</ul></section>' +
      '<section class="co-card co-wide"><h2>Exam and certificate</h2><p>' + esc(examText) + '</p></section>' +
      '</div>' +
      '<h2 class="co-heading">Contents</h2><div class="co-parts">' + partsHtml + '</div>' +
      '</div>';
  };

  /* ---------- Search ---------- */
  var modal = null, input = null, list = null, items = [], shown = [], activeIdx = 0, lastFocus = null;

  function buildIndex() {
    var seen = {};
    items = [];
    Array.prototype.forEach.call(document.querySelectorAll('#sidebarNav a[data-page]'), function (a) {
      var id = a.dataset.page;
      if (seen[id]) return;
      seen[id] = true;
      var cont = a.closest('#nav-bioinfo, #nav-stats, #nav-aiml');
      var ckey = cont ? cont.id.replace('nav-', '') : '';
      var cname = ckey && window.COURSES ? window.COURSES[ckey] : '';
      var title = window.linkText ? window.linkText(a) : a.textContent.trim();
      if (id === 'verify') cname = '';
      items.push({ id: id, title: title, course: cname, href: a.getAttribute('href'), hay: (title + ' ' + id + ' ' + cname).toLowerCase() });
    });
  }

  function ensureModal() {
    if (modal) return;
    modal = document.createElement('div');
    modal.id = 'searchModal';
    modal.className = 'search-modal';
    modal.hidden = true;
    modal.innerHTML =
      '<div class="search-backdrop" data-close="1"></div>' +
      '<div class="search-panel" role="dialog" aria-modal="true" aria-label="Search lessons">' +
      '<input type="text" class="search-input" id="searchInput" placeholder="Search chapters, projects and pages" aria-label="Search lessons" role="combobox" aria-expanded="true" aria-controls="searchResults" aria-autocomplete="list" autocomplete="off" spellcheck="false">' +
      '<ul class="search-results" id="searchResults" role="listbox" aria-label="Results"></ul>' +
      '<div class="search-hint" aria-hidden="true"><kbd>\u2191</kbd> <kbd>\u2193</kbd> to move, <kbd>Enter</kbd> to open, <kbd>Esc</kbd> to close</div>' +
      '</div>';
    document.body.appendChild(modal);
    input = modal.querySelector('#searchInput');
    list = modal.querySelector('#searchResults');
    input.addEventListener('input', render);
    modal.addEventListener('click', function (e) {
      if (e.target && e.target.getAttribute('data-close')) close();
      var li = e.target.closest && e.target.closest('li[data-idx]');
      if (li) go(+li.getAttribute('data-idx'));
    });
    modal.addEventListener('keydown', onKey);
  }

  function render() {
    var q = input.value.trim().toLowerCase();
    var tokens = q ? q.split(/\s+/) : [];
    shown = items.filter(function (it) { return tokens.every(function (t) { return it.hay.indexOf(t) !== -1; }); });
    activeIdx = 0;
    if (!shown.length) {
      list.innerHTML = '<li class="search-empty" role="option" aria-disabled="true">No matching pages</li>';
      input.removeAttribute('aria-activedescendant');
      return;
    }
    list.innerHTML = shown.map(function (it, i) {
      return '<li role="option" id="sr-' + i + '" data-idx="' + i + '" aria-selected="' + (i === 0) + '" class="' + (i === 0 ? 'active' : '') + '"><span class="sr-title">' + esc(it.title) + '</span>' + (it.course ? '<span class="sr-course">' + esc(it.course) + '</span>' : '') + '</li>';
    }).join('');
    input.setAttribute('aria-activedescendant', 'sr-0');
  }

  function setActive(i) {
    if (!shown.length) return;
    activeIdx = (i + shown.length) % shown.length;
    Array.prototype.forEach.call(list.children, function (li, k) {
      var on = k === activeIdx;
      li.classList.toggle('active', on);
      li.setAttribute('aria-selected', on ? 'true' : 'false');
      if (on) { input.setAttribute('aria-activedescendant', li.id); li.scrollIntoView({ block: 'nearest' }); }
    });
  }

  function go(i) {
    var it = shown[i];
    if (!it) return;
    close(true);
    if (typeof navigate === 'function') navigate(it.id);
  }

  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setActive(activeIdx + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(activeIdx - 1); }
    else if (e.key === 'Enter') { e.preventDefault(); go(activeIdx); }
    else if (e.key === 'Tab') { e.preventDefault(); input.focus(); } // the input is the only tab stop: focus stays trapped
  }

  function open() {
    ensureModal();
    buildIndex();
    if (!modal.hidden) { input.focus(); return; }
    lastFocus = document.activeElement;
    input.value = '';
    modal.hidden = false;
    document.body.classList.add('search-open');
    render();
    input.focus();
  }

  function close(skipRestore) {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    document.body.classList.remove('search-open');
    if (!skipRestore && lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) { /* element gone */ } }
    lastFocus = null;
  }

  function isTyping(t) {
    if (!t) return false;
    var tag = (t.tagName || '').toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select' || t.isContentEditable;
  }

  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); open(); return; }
    if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !isTyping(e.target) && (!modal || modal.hidden)) { e.preventDefault(); open(); }
  });

  document.addEventListener('DOMContentLoaded', function () {
    var btn = document.getElementById('searchTrigger');
    if (btn) btn.addEventListener('click', open);
  });

  window.openSearch = open;
  window.closeSearch = close;
})();
