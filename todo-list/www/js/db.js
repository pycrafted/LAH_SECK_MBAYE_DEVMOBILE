/* ============================================================
   db.js — Persistence for tasks with full traceability
   Tracks: createdAt + dueAt + doneAt
   SQLite on device, localStorage fallback in browser/emulator.
   ============================================================ */
(function () {
  'use strict';

  var DB_NAME = 'todo_list.db';
  var LS_KEY  = 'todo_tasks_v1';

  var db = null;
  var useSqlite = false;
  var memTasks = [];

  function uuid() {
    return 't_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 9);
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  // ---- localStorage ----
  function lsLoad() {
    try {
      var raw = localStorage.getItem(LS_KEY);
      memTasks = raw ? JSON.parse(raw) : [];
    } catch (e) { memTasks = []; }
  }
  function lsSave() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(memTasks)); }
    catch (e) { console.error('lsSave failed', e); }
  }

  // ---- SQLite ----
  function sqlExec(sql, params) {
    return new Promise(function (resolve, reject) {
      db.executeSql(sql, params || [],
        function (rs) { resolve(rs); },
        function (err) { reject(err); }
      );
    });
  }
  function sqlInit() {
    return sqlExec(
      'CREATE TABLE IF NOT EXISTS tasks (' +
      ' id TEXT PRIMARY KEY,' +
      ' title TEXT,' +
      ' notes TEXT,' +
      ' priority TEXT,' +
      ' list TEXT,' +
      ' dueAt INTEGER,' +
      ' done INTEGER DEFAULT 0,' +
      ' doneAt INTEGER,' +
      ' createdAt INTEGER,' +
      ' updatedAt INTEGER)'
    );
  }
  function rowToTask(r) {
    return {
      id: r.id,
      title: r.title || '',
      notes: r.notes || '',
      priority: r.priority || 'medium',
      list: r.list || 'Personnel',
      dueAt: r.dueAt || null,
      done: !!r.done,
      doneAt: r.doneAt || null,
      createdAt: r.createdAt || 0,
      updatedAt: r.updatedAt || 0
    };
  }
  function rsToArray(rs, mapper) {
    var arr = [];
    for (var i = 0; i < rs.rows.length; i++) arr.push(mapper(rs.rows.item(i)));
    return arr;
  }

  var DB = {
    isReady: false,

    init: function () {
      var self = this;
      return new Promise(function (resolve) {
        if (window.sqlitePlugin && typeof window.sqlitePlugin.openDatabase === 'function') {
          try {
            db = window.sqlitePlugin.openDatabase({ name: DB_NAME, location: 'default' },
              function () {
                useSqlite = true;
                sqlInit().then(function () {
                  self.isReady = true;
                  console.log('[DB] SQLite ready');
                  resolve('sqlite');
                }).catch(function (err) {
                  console.error('[DB] sqlInit error → LS fallback', err);
                  lsLoad(); self.isReady = true; resolve('localStorage');
                });
              },
              function (err) {
                console.error('[DB] openDatabase err', err);
                lsLoad(); self.isReady = true; resolve('localStorage');
              }
            );
          } catch (e) {
            lsLoad(); self.isReady = true; resolve('localStorage');
          }
        } else {
          lsLoad(); self.isReady = true; console.log('[DB] localStorage ready');
          resolve('localStorage');
        }
      });
    },

    listTasks: function () {
      if (useSqlite) {
        return sqlExec('SELECT * FROM tasks ORDER BY done ASC, createdAt DESC')
          .then(function (rs) { return rsToArray(rs, rowToTask); });
      }
      return Promise.resolve(memTasks.slice().sort(function (a, b) {
        if (a.done !== b.done) return a.done ? 1 : -1;
        return b.createdAt - a.createdAt;
      }).map(clone));
    },
    listActive: function () {
      return this.listTasks().then(function (tasks) {
        return tasks.filter(function (t) { return !t.done; });
      });
    },
    listDone: function () {
      return this.listTasks().then(function (tasks) {
        return tasks.filter(function (t) { return t.done; }).sort(function (a, b) { return (b.doneAt || 0) - (a.doneAt || 0); });
      });
    },

    getTask: function (id) {
      if (useSqlite) {
        return sqlExec('SELECT * FROM tasks WHERE id = ? LIMIT 1', [id])
          .then(function (rs) { return rs.rows.length ? rowToTask(rs.rows.item(0)) : null; });
      }
      var found = memTasks.find(function (t) { return t.id === id; });
      return Promise.resolve(found ? clone(found) : null);
    },

    addTask: function (data) {
      var now = Date.now();
      var t = {
        id: data.id || uuid(),
        title: (data.title || '').trim(),
        notes: (data.notes || '').trim(),
        priority: data.priority || 'medium',
        list: data.list || 'Personnel',
        dueAt: data.dueAt || null,
        done: false,
        doneAt: null,
        createdAt: now,
        updatedAt: now
      };
      if (useSqlite) {
        return sqlExec(
          'INSERT INTO tasks (id, title, notes, priority, list, dueAt, done, doneAt, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, 0, NULL, ?, ?)',
          [t.id, t.title, t.notes, t.priority, t.list, t.dueAt, t.createdAt, t.updatedAt]
        ).then(function () { return t; });
      }
      memTasks.push(t); lsSave();
      return Promise.resolve(clone(t));
    },

    updateTask: function (id, patch) {
      var self = this;
      return this.getTask(id).then(function (t) {
        if (!t) return null;
        Object.assign(t, patch);
        t.updatedAt = Date.now();
        if (useSqlite) {
          return sqlExec(
            'UPDATE tasks SET title = ?, notes = ?, priority = ?, list = ?, dueAt = ?, done = ?, doneAt = ?, updatedAt = ? WHERE id = ?',
            [t.title, t.notes, t.priority, t.list, t.dueAt, t.done ? 1 : 0, t.doneAt, t.updatedAt, t.id]
          ).then(function () { return t; });
        }
        memTasks = memTasks.map(function (m) { return m.id === id ? t : m; });
        lsSave();
        return Promise.resolve(clone(t));
      });
    },

    completeTask: function (id) {
      return this.updateTask(id, { done: true, doneAt: Date.now() });
    },
    restoreTask: function (id) {
      return this.updateTask(id, { done: false, doneAt: null });
    },

    deleteTask: function (id) {
      if (useSqlite) return sqlExec('DELETE FROM tasks WHERE id = ?', [id]);
      memTasks = memTasks.filter(function (t) { return t.id !== id; });
      lsSave();
      return Promise.resolve();
    },
    clearDone: function () {
      if (useSqlite) return sqlExec('DELETE FROM tasks WHERE done = 1');
      memTasks = memTasks.filter(function (t) { return !t.done; });
      lsSave();
      return Promise.resolve();
    },
    clearAll: function () {
      if (useSqlite) return sqlExec('DELETE FROM tasks');
      memTasks = []; lsSave();
      return Promise.resolve();
    },

    // ---- Demo seed ----
    seedDemo: function () {
      var self = this;
      var now = Date.now();
      var H = 3600 * 1000; // 1 hour in ms
      var D = 24 * H;       // 1 day
      var demo = [
        { title: 'Appeler Christophe pour le projet', priority: 'high',   list: 'Travail',   dueAt: now - 5*H },                        // overdue
        { title: 'Réunion équipe — point hebdo',     priority: 'medium', list: 'Travail',   dueAt: now + 3*H },                        // today
        { title: 'Régler les factures',              priority: 'medium', list: 'Personnel', dueAt: now + 8*H },                        // today
        { title: 'Rendez-vous dentiste',             priority: 'high',   list: 'Personnel', dueAt: now + 1*D + 5*H },                  // tomorrow
        { title: 'Réserver le restaurant de vendredi', priority: 'low',   list: 'Personnel', dueAt: now + 3*D + 2*H },                  // this week
        { title: 'Acheter du lait et du pain',       priority: 'low',    list: 'Courses',   dueAt: now + 2*D }                          // tomorrow
      ];
      var p = Promise.resolve();
      demo.forEach(function (d) { p = p.then(function () { return self.addTask(d); }); });
      return p;
    }
  };

  window.DB = DB;
})();
