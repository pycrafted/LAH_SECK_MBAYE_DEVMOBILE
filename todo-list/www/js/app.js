/* ============================================================
   To-Do List — app.js
   ============================================================ */
(function () {
  'use strict';

  // ============================================================
  // Settings (theme persistence)
  // ============================================================
  var SETTINGS_KEY = 'todo_settings_v1';
  var settings = { theme: null };
  try {
    var raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) Object.assign(settings, JSON.parse(raw));
  } catch (e) {}
  function saveSettings() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) {}
  }
  function applyTheme() {
    var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    var dark = settings.theme === 'dark' || (settings.theme === null && prefersDark);
    document.documentElement.classList.toggle('theme-dark', dark);
    document.documentElement.classList.toggle('theme-light', !dark);
    if (window.StatusBar) {
      try {
        window.StatusBar.styleLightContent();
        window.StatusBar.backgroundColorByHexString(dark ? '#0B1020' : '#1A73E8');
      } catch (e) {}
    }
  }
  applyTheme();

  function haptic(ms) {
    if (navigator.vibrate) { try { navigator.vibrate(ms || 10); } catch (e) {} }
  }

  function escapeHtml(s) {
    return (s || '').toString()
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  // ============================================================
  // Date helpers
  // ============================================================
  function startOfDay(d) { var x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime(); }
  function endOfDay(d)   { var x = new Date(d); x.setHours(23, 59, 59, 999); return x.getTime(); }
  function endOfWeek(d)  {
    var x = new Date(d);
    var diff = (7 - x.getDay()) % 7; // assume week ends on Saturday/Sunday — keep simple: 7 days ahead
    x.setDate(x.getDate() + diff);
    x.setHours(23, 59, 59, 999);
    return x.getTime();
  }

  function sectionForActive(task) {
    if (!task.dueAt) return 'nodate';
    var now = Date.now();
    var todayEnd = endOfDay(now);
    var tomorrowEnd = endOfDay(now + 86400000);
    var weekEnd = endOfDay(now + 6 * 86400000);
    if (task.dueAt < startOfDay(now)) return 'overdue';
    if (task.dueAt <= todayEnd) return 'today';
    if (task.dueAt <= tomorrowEnd) return 'tomorrow';
    if (task.dueAt <= weekEnd) return 'week';
    return 'later';
  }
  function sectionForDone(task) {
    if (!task.doneAt) return 'older';
    var now = Date.now();
    var todayStart = startOfDay(now);
    var yesterdayStart = startOfDay(now - 86400000);
    var weekStart = startOfDay(now - 6 * 86400000);
    var monthStart = startOfDay(now - 30 * 86400000);
    if (task.doneAt >= todayStart) return 'today';
    if (task.doneAt >= yesterdayStart) return 'yesterday';
    if (task.doneAt >= weekStart) return 'week';
    if (task.doneAt >= monthStart) return 'month';
    return 'older';
  }

  var ACTIVE_SECTIONS = [
    { key: 'overdue',  label: 'En retard',     cls: 'section-overdue' },
    { key: 'today',    label: "Aujourd'hui",   cls: 'section-today' },
    { key: 'tomorrow', label: 'Demain',        cls: 'section-tomorrow' },
    { key: 'week',     label: 'Cette semaine', cls: 'section-week' },
    { key: 'later',    label: 'Plus tard',     cls: 'section-later' },
    { key: 'nodate',   label: 'Sans date',     cls: 'section-nodate' }
  ];
  var DONE_SECTIONS = [
    { key: 'today',     label: "Aujourd'hui",    cls: 'section-today' },
    { key: 'yesterday', label: 'Hier',           cls: 'section-tomorrow' },
    { key: 'week',      label: 'Cette semaine',  cls: 'section-week' },
    { key: 'month',     label: 'Ce mois',        cls: 'section-later' },
    { key: 'older',     label: 'Plus ancien',    cls: 'section-later' }
  ];

  function fmtDue(dueAt) {
    if (!dueAt) return '';
    var d = new Date(dueAt);
    var now = new Date();
    var todayKey = startOfDay(now);
    var tomorrowKey = startOfDay(now.getTime() + 86400000);
    var dueDay = startOfDay(d);
    var time = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    if (dueDay === todayKey) return "Aujourd'hui, " + time;
    if (dueDay === tomorrowKey) return 'Demain, ' + time;
    return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' }) + ', ' + time;
  }
  function fmtDoneAt(ts) {
    if (!ts) return '';
    var d = new Date(ts);
    var date = d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
    var time = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    return date + ' à ' + time;
  }

  var LIST_COLORS = { 'Personnel': '#22C55E', 'Travail': '#1A73E8', 'Courses': '#F97316', 'Maison': '#A855F7' };
  function listDotColor(name) { return LIST_COLORS[name] || '#94A3B8'; }

  // ============================================================
  // Edit state
  // ============================================================
  var currentEdit = { id: null, priority: 'medium', list: 'Personnel' };

  window.goAdd = function (ev) {
    if (ev) { ev.preventDefault(); ev.stopPropagation(); }
    haptic(8);
    currentEdit = { id: null, priority: 'medium', list: 'Personnel' };
    if (app && app.views && app.views.main) app.views.main.router.navigate('/add/');
    setTimeout(function () { resetEditForm(); }, 200);
  };

  function resetEditForm() {
    var t = document.getElementById('input-title');
    if (t) t.value = '';
    var n = document.getElementById('input-notes');
    if (n) n.value = '';
    var d = document.getElementById('input-due');
    if (d) d.value = '';
    var et = document.getElementById('edit-title');
    if (et) et.textContent = 'Nouvelle tâche';
    document.querySelectorAll('.priority-card').forEach(function (c) {
      c.classList.toggle('active', c.getAttribute('data-prio') === currentEdit.priority);
    });
    document.querySelectorAll('.list-pill').forEach(function (c) {
      c.classList.toggle('active', c.getAttribute('data-list') === currentEdit.list);
    });
  }

  function populateEditForm(task) {
    document.getElementById('input-title').value = task.title || '';
    document.getElementById('input-notes').value = task.notes || '';
    var dueInput = document.getElementById('input-due');
    if (dueInput) {
      if (task.dueAt) {
        var d = new Date(task.dueAt);
        var pad = function (n) { return ('0' + n).slice(-2); };
        dueInput.value = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
      } else {
        dueInput.value = '';
      }
    }
    currentEdit.priority = task.priority || 'medium';
    currentEdit.list = task.list || 'Personnel';
    document.querySelectorAll('.priority-card').forEach(function (c) {
      c.classList.toggle('active', c.getAttribute('data-prio') === currentEdit.priority);
    });
    document.querySelectorAll('.list-pill').forEach(function (c) {
      c.classList.toggle('active', c.getAttribute('data-list') === currentEdit.list);
    });
    var et = document.getElementById('edit-title');
    if (et) et.textContent = 'Modifier la tâche';
  }

  // ============================================================
  // Framework7 init
  // ============================================================
  var app;
  function tpl(id) { var el = document.getElementById(id); return el ? el.innerHTML.trim() : ''; }

  var booted = false;
  function boot() {
    if (booted) return;
    booted = true;
    DB.init().then(function (mode) {
      console.log('[App] DB mode:', mode);
      initApp();
    });
  }
  document.addEventListener('deviceready', boot, false);
  setTimeout(function () { if (!booted) boot(); }, 1500);

  function initApp() {
    app = new Framework7({
      el: '#app',
      name: 'To-Do List',
      theme: 'md',
      colors: { primary: '#1A73E8' },
      view: { browserHistory: false },
      touch: { tapHold: true },
      routes: [
        { path: '/',     content: tpl('page-home'), name: 'home' },
        { path: '/add/', content: tpl('page-edit'), name: 'edit' },
        { path: '/edit/:id/', content: tpl('page-edit'), name: 'edit' }
      ],
      on: {
        pageInit: function (page) {
          console.log('[App] pageInit:', page.name);
          if (page.name === 'home') initHome();
          if (page.name === 'edit') initEdit(page);
        }
      }
    });
    setTimeout(function () {
      if (navigator.splashscreen && navigator.splashscreen.hide) {
        try { navigator.splashscreen.hide(); } catch (e) {}
      }
    }, 600);

    document.addEventListener('click', handleClick, true);
    document.addEventListener('change', handleChange, true);
  }

  function initHome() {
    var tries = 0;
    var poll = setInterval(function () {
      tries++;
      var pageEl = document.querySelector('.page.page-home');
      if (pageEl) {
        clearInterval(poll);
        var toggleInput = pageEl.querySelector('#toggle-dark input');
        if (toggleInput) {
          var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
          toggleInput.checked = settings.theme === 'dark' || (settings.theme === null && prefersDark);
        }
        updateHero('#tab-active');
        renderActive();
        renderDone();
      } else if (tries > 30) clearInterval(poll);
    }, 80);
  }

  function initEdit(page) {
    var id = page.route && page.route.params && page.route.params.id;
    if (id) {
      DB.getTask(id).then(function (t) {
        if (!t) return;
        currentEdit.id = id;
        currentEdit.priority = t.priority;
        currentEdit.list = t.list;
        setTimeout(function () { populateEditForm(t); }, 80);
      });
    } else {
      currentEdit.id = null;
      setTimeout(resetEditForm, 80);
    }
  }

  // ============================================================
  // Global click delegation
  // ============================================================
  function handleClick(e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var router = app && app.views && app.views.main && app.views.main.router;

    // Tab change
    var tabLink = t.closest('.tab-link');
    if (tabLink) {
      setTimeout(function () {
        var href = tabLink.getAttribute('href') || '';
        updateHero(href);
        if (href === '#tab-active') renderActive();
        if (href === '#tab-done')   renderDone();
        if (href === '#tab-stats')  renderStats();
      }, 50);
      return;
    }
    // FAB or empty state CTA
    if (t.closest('.fab a') || t.closest('a[onclick*="goAdd"]')) {
      e.preventDefault(); e.stopPropagation();
      window.goAdd(e);
      return;
    }
    // Task checkbox toggle (complete / restore)
    var cb = t.closest('.task-checkbox');
    if (cb) {
      e.preventDefault(); haptic(15);
      var taskId = cb.getAttribute('data-id');
      var card = cb.closest('.task-card');
      var isDone = cb.classList.contains('checked');
      cb.classList.toggle('checked');
      if (card) card.classList.toggle('done');
      // Animate out, then update + re-render
      setTimeout(function () {
        if (card) card.style.opacity = '0.3';
        if (!isDone) {
          DB.completeTask(taskId).then(function () {
            app.toast.show({ text: 'Tâche terminée — déplacée vers Terminées', position: 'bottom', closeTimeout: 1800 });
            renderActive(); renderDone();
          });
        } else {
          DB.restoreTask(taskId).then(function () {
            app.toast.show({ text: 'Tâche restaurée', position: 'bottom', closeTimeout: 1500 });
            renderActive(); renderDone();
          });
        }
      }, 250);
      return;
    }
    // Task open (edit) — tap on body
    var body = t.closest('.task-body');
    if (body) {
      var id = body.getAttribute('data-id');
      if (id) {
        haptic(6);
        currentEdit.id = id;
        if (router) router.navigate('/edit/' + encodeURIComponent(id) + '/');
      }
      return;
    }
    // Restore button in done card
    var restoreBtn = t.closest('.btn-restore');
    if (restoreBtn) {
      e.preventDefault(); haptic(8);
      var rid = restoreBtn.getAttribute('data-id');
      DB.restoreTask(rid).then(function () {
        app.toast.show({ text: 'Tâche restaurée vers En cours', position: 'bottom', closeTimeout: 1500 });
        renderActive(); renderDone();
      });
      return;
    }
    // Delete button
    var delBtn = t.closest('.btn-delete');
    if (delBtn) {
      e.preventDefault(); haptic(8);
      var did = delBtn.getAttribute('data-id');
      app.dialog.confirm('Supprimer définitivement cette tâche ?', 'Confirmer', function () {
        DB.deleteTask(did).then(function () {
          app.toast.show({ text: 'Tâche supprimée', position: 'center', closeTimeout: 1500 });
          renderActive(); renderDone();
        });
      });
      return;
    }
    // Priority card selection
    var prio = t.closest('.priority-card');
    if (prio) {
      e.preventDefault(); haptic(6);
      currentEdit.priority = prio.getAttribute('data-prio') || 'medium';
      document.querySelectorAll('.priority-card').forEach(function (c) { c.classList.remove('active'); });
      prio.classList.add('active');
      return;
    }
    // List pill selection
    var listPill = t.closest('.list-pill');
    if (listPill) {
      e.preventDefault(); haptic(6);
      currentEdit.list = listPill.getAttribute('data-list') || 'Personnel';
      document.querySelectorAll('.list-pill').forEach(function (p) { p.classList.remove('active'); });
      listPill.classList.add('active');
      return;
    }
    // Save buttons (top + bottom)
    if (t.closest('#btn-save') || t.closest('#btn-save-large')) {
      e.preventDefault(); haptic(15);
      doSave();
      return;
    }
    // Settings buttons
    if (t.closest('#btn-seed'))      { e.preventDefault(); doSeed(); return; }
    if (t.closest('#btn-clear-done')){ e.preventDefault(); doClearDone(); return; }
    if (t.closest('#btn-clear-all')) { e.preventDefault(); doClearAll(); return; }
  }

  function handleChange(e) {
    var t = e.target;
    if (!t) return;
    if (t.closest && t.closest('#toggle-dark')) {
      settings.theme = t.checked ? 'dark' : 'light';
      saveSettings(); applyTheme(); haptic(8);
    }
  }

  // ============================================================
  // Save / Seed / Clear
  // ============================================================
  function doSave() {
    var title = (document.getElementById('input-title') || {}).value || '';
    var notes = (document.getElementById('input-notes') || {}).value || '';
    var dueRaw = (document.getElementById('input-due') || {}).value || '';
    var dueAt = dueRaw ? new Date(dueRaw).getTime() : null;
    var data = {
      title: title.trim(),
      notes: notes.trim(),
      dueAt: dueAt,
      priority: currentEdit.priority,
      list: currentEdit.list
    };
    if (!data.title) {
      app.toast.show({ text: "Donnez un titre à votre tâche.", position: 'center', closeTimeout: 1800 });
      return;
    }
    var p;
    if (currentEdit.id) p = DB.updateTask(currentEdit.id, data);
    else p = DB.addTask(data);
    p.then(function () {
      app.toast.show({ text: currentEdit.id ? 'Tâche mise à jour' : 'Tâche ajoutée', position: 'bottom', closeTimeout: 1500 });
      currentEdit = { id: null, priority: 'medium', list: 'Personnel' };
      app.views.main.router.back();
      setTimeout(function () { renderActive(); renderDone(); }, 200);
    });
  }

  function doSeed() {
    app.dialog.confirm("Ajouter 6 tâches d'exemple ?", "Charger des exemples", function () {
      DB.seedDemo().then(function () {
        app.toast.show({ text: 'Tâches ajoutées', position: 'bottom', closeTimeout: 1500 });
        renderActive(); renderDone();
      });
    });
  }
  function doClearDone() {
    app.dialog.confirm("Effacer toutes les tâches terminées ?", "Confirmer", function () {
      DB.clearDone().then(function () {
        app.toast.show({ text: 'Tâches terminées effacées', position: 'center', closeTimeout: 1500 });
        renderActive(); renderDone();
      });
    });
  }
  function doClearAll() {
    app.dialog.confirm("Supprimer définitivement TOUTES les tâches ?", "Tout effacer", function () {
      DB.clearAll().then(function () {
        app.toast.show({ text: 'Toutes les tâches supprimées', position: 'center', closeTimeout: 1500 });
        renderActive(); renderDone();
      });
    });
  }

  // ============================================================
  // Hero
  // ============================================================
  function updateHero(tabHref) {
    var titleEl = document.getElementById('hero-title');
    var subEl = document.getElementById('hero-subtitle');
    if (!titleEl || !subEl) return;
    DB.listTasks().then(function (tasks) {
      var active = tasks.filter(function (t) { return !t.done; }).length;
      var done = tasks.filter(function (t) { return t.done; }).length;
      if (tabHref === '#tab-done') {
        titleEl.textContent = 'Tâches terminées';
        subEl.textContent = done + ' tâche' + (done > 1 ? 's' : '') + ' accomplie' + (done > 1 ? 's' : '');
      } else if (tabHref === '#tab-stats') {
        titleEl.textContent = 'Statistiques';
        subEl.textContent = 'Aperçu de votre productivité';
      } else if (tabHref === '#tab-settings') {
        titleEl.textContent = 'Réglages';
        subEl.textContent = 'Préférences et données';
      } else {
        titleEl.textContent = 'Mes Tâches';
        subEl.textContent = active + ' tâche' + (active > 1 ? 's' : '') + ' en cours';
      }
    });
  }

  // ============================================================
  // Render Active tab
  // ============================================================
  function renderActive() {
    var container = document.getElementById('active-content');
    var emptyEl = document.getElementById('empty-active');
    if (!container) return;
    DB.listActive().then(function (tasks) {
      if (!tasks.length) {
        container.innerHTML = '';
        if (emptyEl) emptyEl.style.display = '';
        updateHero('#tab-active');
        return;
      }
      if (emptyEl) emptyEl.style.display = 'none';

      // Group tasks by section
      var groups = {};
      tasks.forEach(function (t) {
        var s = sectionForActive(t);
        if (!groups[s]) groups[s] = [];
        groups[s].push(t);
      });
      // Sort tasks inside each section by dueAt (ascending, no-date last)
      Object.keys(groups).forEach(function (k) {
        groups[k].sort(function (a, b) {
          if (a.dueAt == null && b.dueAt == null) return b.createdAt - a.createdAt;
          if (a.dueAt == null) return 1;
          if (b.dueAt == null) return -1;
          return a.dueAt - b.dueAt;
        });
      });

      var html = '';
      ACTIVE_SECTIONS.forEach(function (sec) {
        var list = groups[sec.key];
        if (!list || !list.length) return;
        html += '<div class="section-header ' + sec.cls + '">' + sec.label +
                '<span class="section-count">' + list.length + '</span></div>';
        html += list.map(activeCardHtml).join('');
      });
      container.innerHTML = html + '<div style="height:100px"></div>';
      updateHero('#tab-active');
    });
  }

  function activeCardHtml(t) {
    var section = sectionForActive(t);
    var cardClass = 'task-card';
    if (section === 'overdue') cardClass += ' task-overdue';
    else if (section === 'today') cardClass += ' task-today';
    var dueClass = '';
    if (section === 'overdue') dueClass = 'due-overdue';
    else if (section === 'today') dueClass = 'due-today';

    var meta = '';
    if (t.dueAt) {
      meta += '<span class="task-due ' + dueClass + '"><i class="f7-icons">clock_fill</i>' + escapeHtml(fmtDue(t.dueAt)) + '</span>';
    }
    if (t.list) {
      meta += '<span class="task-list-dot" style="background:' + listDotColor(t.list) + '"></span>' +
              '<span class="task-list-name">' + escapeHtml(t.list) + '</span>';
    }
    meta += '<span class="task-prio task-prio-' + (t.priority || 'medium') + '" title="Priorité"></span>';

    return (
      '<div class="' + cardClass + '">' +
        '<div class="task-checkbox" data-id="' + escapeHtml(t.id) + '"></div>' +
        '<div class="task-body" data-id="' + escapeHtml(t.id) + '">' +
          '<div class="task-title">' + escapeHtml(t.title) + '</div>' +
          (meta ? '<div class="task-meta">' + meta + '</div>' : '') +
        '</div>' +
        '<div class="task-actions">' +
          '<a href="#" class="task-action-btn btn-delete" data-id="' + escapeHtml(t.id) + '" aria-label="Supprimer">' +
            '<i class="f7-icons">trash</i>' +
          '</a>' +
        '</div>' +
      '</div>'
    );
  }

  // ============================================================
  // Render Done tab
  // ============================================================
  function renderDone() {
    var container = document.getElementById('done-content');
    var emptyEl = document.getElementById('empty-done');
    if (!container) return;
    DB.listDone().then(function (tasks) {
      if (!tasks.length) {
        container.innerHTML = '';
        if (emptyEl) emptyEl.style.display = '';
        return;
      }
      if (emptyEl) emptyEl.style.display = 'none';

      var groups = {};
      tasks.forEach(function (t) {
        var s = sectionForDone(t);
        if (!groups[s]) groups[s] = [];
        groups[s].push(t);
      });
      Object.keys(groups).forEach(function (k) {
        groups[k].sort(function (a, b) { return (b.doneAt || 0) - (a.doneAt || 0); });
      });
      var html = '';
      DONE_SECTIONS.forEach(function (sec) {
        var list = groups[sec.key];
        if (!list || !list.length) return;
        html += '<div class="section-header ' + sec.cls + '">' + sec.label +
                '<span class="section-count">' + list.length + '</span></div>';
        html += list.map(doneCardHtml).join('');
      });
      container.innerHTML = html + '<div style="height:100px"></div>';
    });
  }

  function doneCardHtml(t) {
    var dot = '<span class="task-list-dot" style="background:' + listDotColor(t.list) + '"></span><span class="task-list-name">' + escapeHtml(t.list) + '</span>';
    var completion = '<div class="task-completion"><i class="f7-icons">checkmark_seal_fill</i>Terminée le ' + escapeHtml(fmtDoneAt(t.doneAt)) + '</div>';
    return (
      '<div class="task-card done">' +
        '<div class="task-checkbox checked" data-id="' + escapeHtml(t.id) + '"></div>' +
        '<div class="task-body" data-id="' + escapeHtml(t.id) + '">' +
          '<div class="task-title">' + escapeHtml(t.title) + '</div>' +
          '<div class="task-meta">' + dot + '</div>' +
          completion +
        '</div>' +
        '<div class="task-actions">' +
          '<a href="#" class="task-action-btn btn-restore" data-id="' + escapeHtml(t.id) + '" aria-label="Restaurer">' +
            '<i class="f7-icons">arrow_uturn_left</i>' +
          '</a>' +
          '<a href="#" class="task-action-btn btn-delete" data-id="' + escapeHtml(t.id) + '" aria-label="Supprimer">' +
            '<i class="f7-icons">trash</i>' +
          '</a>' +
        '</div>' +
      '</div>'
    );
  }

  // ============================================================
  // Render Stats tab
  // ============================================================
  function renderStats() {
    DB.listTasks().then(function (tasks) {
      var now = Date.now();
      var todayEnd = endOfDay(now);
      var todayStart = startOfDay(now);
      var active = tasks.filter(function (t) { return !t.done; }).length;
      var done   = tasks.filter(function (t) { return t.done; }).length;
      var overdue = tasks.filter(function (t) { return !t.done && t.dueAt && t.dueAt < todayStart; }).length;
      var todayTasks = tasks.filter(function (t) { return !t.done && t.dueAt && t.dueAt >= todayStart && t.dueAt <= todayEnd; }).length;

      var setText = function (id, v) { var el = document.getElementById(id); if (el) el.textContent = v; };
      setText('stat-active', active);
      setText('stat-done', done);
      setText('stat-overdue', overdue);
      setText('stat-today', todayTasks);

      // Weekly chart (last 7 days completion)
      var chart = document.getElementById('weekly-chart');
      if (chart) {
        var days = [];
        var maxCount = 1;
        for (var i = 6; i >= 0; i--) {
          var dayStart = startOfDay(now - i * 86400000);
          var dayEnd = endOfDay(now - i * 86400000);
          var count = tasks.filter(function (t) { return t.done && t.doneAt && t.doneAt >= dayStart && t.doneAt <= dayEnd; }).length;
          if (count > maxCount) maxCount = count;
          var dayName = new Date(dayStart).toLocaleDateString('fr-FR', { weekday: 'short' }).substring(0, 3);
          days.push({ name: dayName, count: count });
        }
        chart.innerHTML = days.map(function (d) {
          var pct = (d.count / maxCount) * 100;
          return '<div class="chart-bar">' +
            '<div class="chart-bar-value">' + d.count + '</div>' +
            '<div class="chart-bar-fill" style="height:' + pct + '%"></div>' +
            '<div class="chart-bar-label">' + d.name + '</div>' +
          '</div>';
        }).join('');
      }

      // List distribution
      var dist = {};
      tasks.forEach(function (t) {
        var l = t.list || 'Personnel';
        dist[l] = (dist[l] || 0) + 1;
      });
      var distEl = document.getElementById('list-distribution');
      if (distEl) {
        var keys = Object.keys(dist).sort(function (a, b) { return dist[b] - dist[a]; });
        if (!keys.length) {
          distEl.innerHTML = '<div style="text-align:center;color:var(--text-3);padding:12px;font-size:13px">Aucune tâche pour l\'instant.</div>';
        } else {
          distEl.innerHTML = keys.map(function (k) {
            return '<div class="list-dist-row">' +
              '<span class="list-dot" style="background:' + listDotColor(k) + '"></span>' +
              '<span class="list-dist-name">' + escapeHtml(k) + '</span>' +
              '<span class="list-dist-count">' + dist[k] + '</span>' +
            '</div>';
          }).join('');
        }
      }
    });
  }

})();
