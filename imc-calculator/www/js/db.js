/* ============================================================
   db.js — Persistence for BMI records
   SQLite on device, localStorage fallback in browser/emulator.
   ============================================================ */
(function () {
  'use strict';

  var DB_NAME = 'imc_calculator.db';
  var LS_KEY = 'imc_records_v1';

  var db = null;
  var useSqlite = false;
  var memRecords = [];

  function uuid() {
    return 'r_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 9);
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function lsLoad() {
    try {
      var raw = localStorage.getItem(LS_KEY);
      memRecords = raw ? JSON.parse(raw) : [];
    } catch (e) { memRecords = []; }
  }
  function lsSave() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(memRecords)); }
    catch (e) { console.error('lsSave failed', e); }
  }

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
      'CREATE TABLE IF NOT EXISTS records (' +
      ' id TEXT PRIMARY KEY,' +
      ' weight REAL,' +
      ' height REAL,' +
      ' age INTEGER,' +
      ' sex TEXT,' +
      ' bmi REAL,' +
      ' category TEXT,' +
      ' timestamp INTEGER)'
    );
  }
  function rowToRecord(r) {
    return {
      id: r.id,
      weight: r.weight || 0,
      height: r.height || 0,
      age: r.age || null,
      sex: r.sex || '',
      bmi: r.bmi || 0,
      category: r.category || '',
      timestamp: r.timestamp || 0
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
                  console.error('[DB] sqlInit error, fallback LS', err);
                  lsLoad(); self.isReady = true; resolve('localStorage');
                });
              },
              function (err) {
                console.error('[DB] openDatabase err', err);
                lsLoad(); self.isReady = true; resolve('localStorage');
              }
            );
          } catch (e) {
            console.error('[DB] sqlite exception', e);
            lsLoad(); self.isReady = true; resolve('localStorage');
          }
        } else {
          lsLoad(); self.isReady = true; console.log('[DB] localStorage ready'); resolve('localStorage');
        }
      });
    },

    listRecords: function () {
      if (useSqlite) {
        return sqlExec('SELECT * FROM records ORDER BY timestamp DESC')
          .then(function (rs) { return rsToArray(rs, rowToRecord); });
      }
      var arr = memRecords.slice().sort(function (a, b) { return b.timestamp - a.timestamp; });
      return Promise.resolve(arr.map(clone));
    },
    addRecord: function (r) {
      var data = {
        id: r.id || uuid(),
        weight: r.weight,
        height: r.height,
        age: r.age || null,
        sex: r.sex || '',
        bmi: r.bmi,
        category: r.category || '',
        timestamp: r.timestamp || Date.now()
      };
      if (useSqlite) {
        return sqlExec(
          'INSERT OR REPLACE INTO records (id, weight, height, age, sex, bmi, category, timestamp) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          [data.id, data.weight, data.height, data.age, data.sex, data.bmi, data.category, data.timestamp]
        ).then(function () { return data; });
      }
      memRecords.push(data); lsSave();
      return Promise.resolve(clone(data));
    },
    deleteRecord: function (id) {
      if (useSqlite) return sqlExec('DELETE FROM records WHERE id = ?', [id]);
      memRecords = memRecords.filter(function (r) { return r.id !== id; });
      lsSave();
      return Promise.resolve();
    },
    clearAll: function () {
      if (useSqlite) return sqlExec('DELETE FROM records');
      memRecords = []; lsSave();
      return Promise.resolve();
    },
    lastRecord: function () {
      return this.listRecords().then(function (records) {
        return records.length ? records[0] : null;
      });
    }
  };

  window.DB = DB;
})();
