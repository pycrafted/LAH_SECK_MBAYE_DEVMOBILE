/* ============================================================
   Calculateur IMC — app.js
   ============================================================ */
(function () {
  'use strict';

  // ============================================================
  // Settings (theme persisted in localStorage)
  // ============================================================
  var SETTINGS_KEY = 'imc_settings_v1';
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

  // ============================================================
  // BMI + medical formulas (professional)
  // ============================================================
  function calculateBMI(weightKg, heightCm) {
    if (!weightKg || !heightCm || heightCm <= 0) return null;
    var h = heightCm / 100;
    return weightKg / (h * h);
  }

  // Lorentz formula — ideal weight (kg)
  function idealWeightLorentz(heightCm, sex) {
    if (!heightCm) return null;
    if (sex === 'M') return heightCm - 100 - (heightCm - 150) / 4;
    if (sex === 'F') return heightCm - 100 - (heightCm - 150) / 2.5;
    // Unknown: average
    return heightCm - 100 - (heightCm - 150) / 3.25;
  }

  // Deurenberg formula — body fat percentage estimate
  function bodyFatDeurenberg(bmi, age, sex) {
    if (!bmi || !age) return null;
    var sexCoef = sex === 'M' ? 1 : (sex === 'F' ? 0 : 0.5);
    return 1.20 * bmi + 0.23 * age - 10.8 * sexCoef - 5.4;
  }

  // Mifflin-St Jeor — Basal Metabolic Rate (kcal/day)
  function bmrMifflin(weightKg, heightCm, age, sex) {
    if (!weightKg || !heightCm || !age) return null;
    if (sex === 'M') return 10 * weightKg + 6.25 * heightCm - 5 * age + 5;
    if (sex === 'F') return 10 * weightKg + 6.25 * heightCm - 5 * age - 161;
    // Unknown: average of M and F
    return 10 * weightKg + 6.25 * heightCm - 5 * age - 78;
  }

  // Total Daily Energy Expenditure (sedentary multiplier)
  function tdeeSedentary(bmr) { return bmr ? bmr * 1.2 : null; }

  // Returns { key, label, color, interpretation, recommendation }
  function categoryFor(bmi) {
    if (bmi < 16.5) return CATEGORIES.severe_underweight;
    if (bmi < 18.5) return CATEGORIES.underweight;
    if (bmi < 25)   return CATEGORIES.normal;
    if (bmi < 30)   return CATEGORIES.overweight;
    if (bmi < 35)   return CATEGORIES.obese_1;
    if (bmi < 40)   return CATEGORIES.obese_2;
    return CATEGORIES.obese_3;
  }

  var CATEGORIES = {
    severe_underweight: {
      key: 'underweight', tableKey: 'severe_underweight',
      label: 'Dénutrition',
      motivation: 'Prenez soin de vous',
      interpretation: "Votre IMC indique une insuffisance pondérale sévère. Cet état peut résulter de divers facteurs (médicaux, nutritionnels, psychologiques) et nécessite une évaluation approfondie.",
      recommendation: "Il est vivement recommandé de consulter rapidement un médecin pour un bilan complet. Un suivi nutritionnel encadré peut être nécessaire pour retrouver un état de santé optimal."
    },
    underweight: {
      key: 'underweight', tableKey: 'underweight',
      label: 'Insuffisance pondérale',
      motivation: 'Une marge à combler',
      interpretation: "Votre IMC se situe sous la zone de référence définie par l'Organisation Mondiale de la Santé. Cela peut traduire un déficit nutritionnel, un métabolisme rapide ou une morphologie particulière.",
      recommendation: "Privilégiez une alimentation équilibrée et nutritive, riche en protéines et nutriments essentiels. Si la situation persiste, l'avis d'un nutritionniste ou d'un médecin peut être bénéfique."
    },
    normal: {
      key: 'normal', tableKey: 'normal',
      label: 'Corpulence normale',
      motivation: 'Excellent équilibre, continuez !',
      interpretation: "Votre IMC se situe dans la zone considérée comme optimale pour la santé selon les critères de l'Organisation Mondiale de la Santé. Félicitations pour votre équilibre.",
      recommendation: "Maintenez vos bonnes habitudes : alimentation variée et équilibrée, activité physique régulière (au moins 150 minutes par semaine), hydratation suffisante et sommeil de qualité."
    },
    overweight: {
      key: 'overweight', tableKey: 'overweight',
      label: 'Surpoids',
      motivation: 'Quelques ajustements suffiront',
      interpretation: "Votre IMC indique un léger excès pondéral. Cela ne traduit pas systématiquement un problème de santé, mais une attention particulière à l'hygiène de vie est conseillée.",
      recommendation: "Adoptez une alimentation équilibrée en privilégiant fruits, légumes et céréales complètes. Augmentez progressivement votre activité physique : visez 30 minutes d'exercice modéré par jour."
    },
    obese_1: {
      key: 'obese-1', tableKey: 'obese_1',
      label: 'Obésité classe I',
      motivation: 'Vous pouvez y arriver',
      interpretation: "Votre IMC se situe dans la zone d'obésité de classe I. Cette situation peut accroître le risque de certaines pathologies (diabète, troubles cardiovasculaires) et mérite un suivi attentif.",
      recommendation: "Un accompagnement par un professionnel de santé est recommandé pour établir un plan personnalisé. Une perte de 5 à 10 % du poids initial améliore déjà significativement les indicateurs de santé."
    },
    obese_2: {
      key: 'obese-2', tableKey: 'obese_2',
      label: 'Obésité classe II',
      motivation: 'Un accompagnement vous aidera',
      interpretation: "Votre IMC indique une obésité sévère. Cette situation présente des risques accrus pour votre santé et requiert une prise en charge structurée.",
      recommendation: "Un accompagnement pluridisciplinaire (médecin, nutritionniste, psychologue, professionnel de l'activité physique adaptée) est fortement recommandé pour une démarche durable et bienveillante."
    },
    obese_3: {
      key: 'obese-3', tableKey: 'obese_3',
      label: 'Obésité classe III',
      motivation: 'Une démarche s\'impose',
      interpretation: "Votre IMC se situe dans la zone d'obésité morbide. Cette situation présente des risques importants pour votre santé à court et long terme.",
      recommendation: "Une consultation auprès d'un service spécialisé en obésité est primordiale. Différentes options thérapeutiques (nutritionnelle, médicamenteuse, chirurgicale) peuvent être discutées avec votre médecin."
    }
  };

  // Position of the gauge pointer for a given BMI (in %)
  // Gauge segments: 16-18.5 / 18.5-25 / 25-30 / 30-35 / 35-40 / 40-45
  function bmiPointerPercent(bmi) {
    // Clamp visual range to [15, 45]
    var v = Math.max(15, Math.min(45, bmi));
    // Linear mapping over the visual gauge (15 → 0%, 45 → 100%)
    return ((v - 15) / 30) * 100;
  }

  function fmtBMI(bmi) { return bmi.toFixed(1).replace('.', ','); }
  function fmtDate(ts) {
    var d = new Date(ts);
    var date = d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
    var time = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    return date + ' à ' + time;
  }

  function haptic(ms) {
    if (navigator.vibrate) { try { navigator.vibrate(ms || 10); } catch (e) {} }
  }

  function escapeHtml(s) {
    return (s || '').toString()
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  // ============================================================
  // App init
  // ============================================================
  var app;

  function tpl(id) { var el = document.getElementById(id); return el ? el.innerHTML.trim() : ''; }

  function boot() {
    if (window._booted) return;
    window._booted = true;
    DB.init().then(function (mode) {
      console.log('[App] DB mode:', mode);
      initApp();
    }).catch(function (err) {
      console.error('[Boot] DB init failed', err);
      initApp();
    });
  }
  document.addEventListener('deviceready', boot, false);
  setTimeout(function () { if (!window._booted) boot(); }, 1500);

  function initApp() {
    app = new Framework7({
      el: '#app',
      name: 'Calculateur IMC',
      theme: 'md',
      colors: { primary: '#1A73E8' },
      view: { browserHistory: false },
      touch: { tapHold: true },
      routes: [
        { path: '/', content: tpl('page-home'), name: 'home' }
      ],
      on: {
        pageInit: function (page) {
          console.log('[App] pageInit:', page.name);
          if (page.name === 'home') initHome();
        }
      }
    });
    setTimeout(function () {
      if (navigator.splashscreen && navigator.splashscreen.hide) {
        try { navigator.splashscreen.hide(); } catch (e) {}
      }
    }, 600);

    // Global event delegation (clicks + changes)
    document.addEventListener('click', handleClick, true);
    document.addEventListener('change', handleChange, true);
  }

  function initHome() {
    var pollTries = 0;
    var poll = setInterval(function () {
      pollTries++;
      var pageEl = document.querySelector('.page.page-home');
      if (pageEl) {
        clearInterval(poll);
        setupHomeUI(pageEl);
      } else if (pollTries > 30) {
        clearInterval(poll);
      }
    }, 80);
  }

  function setupHomeUI(pageEl) {
    // Set theme toggle initial state
    var toggleInput = pageEl.querySelector('#toggle-dark input');
    if (toggleInput) {
      var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      toggleInput.checked = settings.theme === 'dark' || (settings.theme === null && prefersDark);
    }
    // Update hero + render history + tips on initial load
    updateHero('#tab-calc');
    renderHistory();
    renderTips();
  }

  // ============================================================
  // Global click delegation
  // ============================================================
  // Tracks the currently selected gender (M / F / '')
  var selectedSex = '';

  function handleClick(e) {
    var t = e.target;
    if (!t || !t.closest) return;

    // Tab change
    var tabLink = t.closest('.tab-link');
    if (tabLink) {
      setTimeout(function () {
        var href = tabLink.getAttribute('href') || '';
        updateHero(href);
        if (href === '#tab-history') renderHistory();
        if (href === '#tab-tips') renderTips();
      }, 50);
      return;
    }
    // Gender card selection
    var gc = t.closest('.gender-card');
    if (gc) {
      e.preventDefault(); haptic(8);
      selectedSex = gc.getAttribute('data-sex') || '';
      document.querySelectorAll('.gender-card').forEach(function (el) { el.classList.remove('active'); });
      gc.classList.add('active');
      return;
    }
    // Metric +/- button
    var mb = t.closest('.metric-btn');
    if (mb) {
      e.preventDefault(); haptic(6);
      var targetId = mb.getAttribute('data-target');
      var delta = parseFloat(mb.getAttribute('data-delta')) || 0;
      var inp = document.getElementById(targetId);
      if (inp) {
        var v = parseFloat(inp.value) || 0;
        var min = parseFloat(inp.min);
        var max = parseFloat(inp.max);
        v = v + delta;
        if (!isNaN(min) && v < min) v = min;
        if (!isNaN(max) && v > max) v = max;
        // Round to step
        var step = parseFloat(inp.step) || 1;
        v = Math.round(v / step) * step;
        inp.value = (step < 1 ? v.toFixed(1) : v.toString());
      }
      return;
    }
    // Calculate button
    if (t.closest('#btn-calc')) { e.preventDefault(); haptic(10); doCalculate(); return; }
    // Save record
    if (t.closest('#btn-save-record')) { e.preventDefault(); haptic(15); doSaveRecord(); return; }
    // Reset
    if (t.closest('#btn-reset')) { e.preventDefault(); haptic(8); doReset(); return; }
    // Clear history
    if (t.closest('#btn-clear-history')) { e.preventDefault(); haptic(8); doClearHistory(); return; }
    // Delete one history record
    var delBtn = t.closest('.history-delete');
    if (delBtn) {
      e.preventDefault(); haptic(8);
      var id = delBtn.getAttribute('data-id');
      app.dialog.confirm('Supprimer cette mesure ?', 'Confirmer', function () {
        DB.deleteRecord(id).then(function () {
          app.toast.show({ text: 'Mesure supprimée', position: 'center', closeTimeout: 1500 });
          renderHistory();
        });
      });
    }
  }

  function handleChange(e) {
    var t = e.target;
    if (!t) return;
    if (t.closest && t.closest('#toggle-dark')) {
      settings.theme = t.checked ? 'dark' : 'light';
      saveSettings();
      applyTheme();
      haptic(8);
    }
  }

  // ============================================================
  // Tab title update
  // ============================================================
  function updateHero(tabHref) {
    var titleEl = document.getElementById('hero-title');
    var subEl = document.getElementById('hero-subtitle');
    if (!titleEl || !subEl) return;
    if (tabHref === '#tab-history') {
      DB.listRecords().then(function (rs) {
        titleEl.textContent = 'Historique';
        subEl.textContent = rs.length + ' mesure' + (rs.length > 1 ? 's' : '') + ' enregistrée' + (rs.length > 1 ? 's' : '');
      });
    } else if (tabHref === '#tab-tips') {
      titleEl.textContent = 'Conseils';
      subEl.textContent = 'Recommandations personnalisées';
    } else if (tabHref === '#tab-settings') {
      titleEl.textContent = 'Réglages';
      subEl.textContent = 'Préférences et données';
    } else {
      titleEl.textContent = 'Calculateur IMC';
      subEl.textContent = 'Indice de Masse Corporelle';
    }
  }

  // ============================================================
  // Last computation cache (for "Enregistrer dans l'historique")
  // ============================================================
  var lastCalc = null;

  function doCalculate() {
    var w = parseFloat((document.getElementById('input-weight') || {}).value);
    var h = parseFloat((document.getElementById('input-height') || {}).value);
    var age = parseInt((document.getElementById('input-age') || {}).value, 10) || null;
    var sex = selectedSex || '';

    if (isNaN(w) || w < 20 || w > 300) {
      app.toast.show({ text: 'Poids invalide (entre 20 et 300 kg).', position: 'center', closeTimeout: 2000 });
      return;
    }
    if (isNaN(h) || h < 50 || h > 250) {
      app.toast.show({ text: 'Taille invalide (entre 50 et 250 cm).', position: 'center', closeTimeout: 2000 });
      return;
    }

    var bmi = calculateBMI(w, h);
    var cat = categoryFor(bmi);
    var ideal = idealWeightLorentz(h, sex);
    var fat = (age && bmi) ? bodyFatDeurenberg(bmi, age, sex) : null;
    var bmr = (age) ? bmrMifflin(w, h, age, sex) : null;
    var tdee = tdeeSedentary(bmr);

    lastCalc = {
      weight: w, height: h, age: age, sex: sex,
      bmi: bmi, category: cat.label, categoryKey: cat.key,
      idealWeight: ideal, bodyFat: fat, bmr: bmr, tdee: tdee,
      timestamp: Date.now()
    };

    displayResult(bmi, cat, { ideal: ideal, fat: fat, bmr: bmr, tdee: tdee });
  }

  function displayResult(bmi, cat, metrics) {
    var block = document.getElementById('result-block');
    if (!block) return;
    block.style.display = '';

    // Big BMI value
    var valueEl = document.getElementById('bmi-value');
    var catEl = document.getElementById('bmi-category');
    var motivEl = document.getElementById('bmi-motivation');
    if (valueEl) valueEl.textContent = fmtBMI(bmi);
    if (catEl) catEl.textContent = cat.label;
    if (motivEl) motivEl.textContent = '· ' + cat.motivation;

    // Color classes
    var classes = ['cat-underweight', 'cat-normal', 'cat-overweight', 'cat-obese-1', 'cat-obese-2', 'cat-obese-3'];
    classes.forEach(function (c) {
      if (valueEl) valueEl.classList.remove(c);
      if (catEl) catEl.classList.remove(c);
    });
    if (valueEl) valueEl.classList.add('cat-' + cat.key);
    if (catEl) catEl.classList.add('cat-' + cat.key);

    // Speedometer needle: BMI 15 → -90°, BMI 45 → +90°
    var needle = document.getElementById('speedo-needle');
    if (needle) {
      var v = Math.max(15, Math.min(45, bmi));
      var angle = ((v - 15) / 30) * 180 - 90;
      needle.setAttribute('transform', 'rotate(' + angle + ' 100 100)');
    }
    // Update the chip background to brand
    var chip = document.getElementById('bmi-chip-label');
    if (chip) chip.textContent = 'Votre IMC est';

    // Stats grid
    document.getElementById('stat-ideal').textContent = metrics.ideal ? metrics.ideal.toFixed(1).replace('.', ',') + ' kg' : '—';
    document.getElementById('stat-fat').textContent = (metrics.fat != null && !isNaN(metrics.fat)) ? metrics.fat.toFixed(1).replace('.', ',') + ' %' : '—';
    document.getElementById('stat-bmr').textContent = metrics.bmr ? Math.round(metrics.bmr) + ' kcal' : '—';
    document.getElementById('stat-tdee').textContent = metrics.tdee ? Math.round(metrics.tdee) + ' kcal' : '—';

    // Interpretation + recommendation
    document.getElementById('bmi-interpretation').textContent = cat.interpretation;
    document.getElementById('bmi-recommendation').textContent = cat.recommendation;

    // Classification table highlight
    document.querySelectorAll('.cl-row').forEach(function (row) {
      row.classList.remove('cl-row-active');
    });
    var activeRow = document.querySelector('.cl-row[data-cat="' + cat.tableKey + '"]');
    if (activeRow) activeRow.classList.add('cl-row-active');

    // Scroll into view
    setTimeout(function () { block.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 120);
  }

  function doSaveRecord() {
    if (!lastCalc) {
      app.toast.show({ text: 'Effectuez d\'abord un calcul.', position: 'center', closeTimeout: 1800 });
      return;
    }
    DB.addRecord(lastCalc).then(function () {
      app.toast.show({ text: 'Mesure enregistrée dans l\'historique', position: 'bottom', closeTimeout: 1800 });
      // Refresh tips since we now have new last record
      renderTips();
    });
  }

  function doReset() {
    document.getElementById('input-weight').value = '70';
    document.getElementById('input-height').value = '175';
    document.getElementById('input-age').value = '25';
    document.querySelectorAll('.gender-card').forEach(function (el) { el.classList.remove('active'); });
    selectedSex = '';
    var block = document.getElementById('result-block');
    if (block) block.style.display = 'none';
    lastCalc = null;
  }

  function doClearHistory() {
    app.dialog.confirm('Supprimer définitivement toutes vos mesures enregistrées ?', 'Effacer l\'historique', function () {
      DB.clearAll().then(function () {
        app.toast.show({ text: 'Historique effacé', position: 'center', closeTimeout: 1500 });
        renderHistory();
        renderTips();
      });
    });
  }

  // ============================================================
  // History rendering
  // ============================================================
  function renderHistory() {
    var listEl = document.getElementById('history-list');
    var emptyEl = document.getElementById('history-empty');
    if (!listEl) return;
    DB.listRecords().then(function (records) {
      if (!records.length) {
        listEl.innerHTML = '';
        if (emptyEl) emptyEl.style.display = '';
        return;
      }
      if (emptyEl) emptyEl.style.display = 'none';
      listEl.innerHTML = records.map(function (r) {
        var cat = categoryFor(r.bmi);
        return (
          '<li class="history-item">' +
            '<div class="history-bmi cat-' + cat.key + '">' + fmtBMI(r.bmi) + '</div>' +
            '<div class="history-info">' +
              '<div class="history-cat">' + escapeHtml(cat.label) + '</div>' +
              '<div class="history-date">' + escapeHtml(fmtDate(r.timestamp)) + '</div>' +
            '</div>' +
            '<div class="history-meta">' +
              escapeHtml(r.weight) + ' kg · ' + escapeHtml(r.height) + ' cm' +
              '<br>' +
              '<a href="#" class="history-delete" data-id="' + escapeHtml(r.id) + '" style="color:#EF4444;font-size:11px">Supprimer</a>' +
            '</div>' +
          '</li>'
        );
      }).join('');
    });
  }

  // ============================================================
  // Tips rendering (based on last record OR default)
  // ============================================================
  function renderTips() {
    var container = document.getElementById('tips-content');
    if (!container) return;

    DB.lastRecord().then(function (last) {
      var cat = last ? categoryFor(last.bmi) : null;
      var html = '';

      if (last) {
        html += '<div class="block">' +
          '<p style="font-size:13px;color:var(--text-3);margin:8px 20px;">Conseils basés sur votre dernière mesure : <strong style="color:var(--text)">IMC ' + fmtBMI(last.bmi) + '</strong> (' + escapeHtml(cat.label) + ')</p>' +
          '</div>';
      } else {
        html += '<div class="block">' +
          '<p style="font-size:13px;color:var(--text-3);margin:8px 20px;">Effectuez et enregistrez votre premier calcul pour obtenir des conseils personnalisés. Voici nos recommandations générales.</p>' +
          '</div>';
      }

      var catKey = cat ? cat.key : 'normal';

      html += tipsCard(catKey, 'leaf_arrow_circlepath', 'Alimentation',
        catKey === 'normal'
          ? "Continuez à privilégier les aliments bruts et peu transformés. Variez les sources de protéines (poissons, légumineuses, volailles), consommez 5 fruits et légumes par jour et limitez les sucres ajoutés."
          : catKey === 'underweight'
          ? "Augmentez progressivement votre apport calorique avec des aliments nutritifs : oléagineux, avocats, huiles végétales, féculents complets et protéines de qualité. Fractionnez les repas si nécessaire."
          : "Privilégiez les aliments à index glycémique bas, augmentez les fibres (légumes, légumineuses, céréales complètes) et limitez les boissons sucrées. Mangez en pleine conscience, sans distractions.");

      html += tipsCard(catKey, 'sportscourt_fill', 'Activité physique',
        "Visez au minimum 150 minutes d'activité modérée par semaine (marche rapide, vélo, natation), répartie sur plusieurs jours. Ajoutez 2 séances de renforcement musculaire si possible. Adaptez l'intensité à votre condition et progressez par paliers.");

      html += tipsCard(catKey, 'drop_fill', 'Hydratation et sommeil',
        "Buvez régulièrement de l'eau tout au long de la journée (1,5 à 2 litres). Visez 7 à 9 heures de sommeil de qualité par nuit : le manque de sommeil perturbe l'appétit et le métabolisme.");

      html += tipsCard(catKey, 'heart_fill', 'Suivi médical',
        catKey === 'normal'
          ? "Un bilan de santé annuel reste recommandé. Surveillez tension artérielle, glycémie et cholestérol selon votre âge et vos antécédents."
          : (catKey === 'underweight' || catKey === 'severe_underweight')
          ? "Consultez un médecin pour identifier les causes possibles (digestives, métaboliques, psychologiques). Un suivi par un nutritionniste peut être utile."
          : "Un suivi médical est recommandé pour évaluer les éventuels risques associés (cardiovasculaires, métaboliques). N'hésitez pas à solliciter un professionnel de santé pour vous accompagner.");

      html += '<div class="block legal-disclaimer" style="padding-bottom:100px">' +
        "Ces recommandations sont indicatives et ne se substituent en aucun cas à l'avis d'un professionnel de santé. Chaque situation est unique et mérite un accompagnement personnalisé." +
        '</div>';

      container.innerHTML = html;
    });
  }

  function tipsCard(catKey, icon, title, body) {
    return (
      '<div class="tips-card cat-' + catKey + '">' +
        '<h4><i class="f7-icons">' + icon + '</i>' + escapeHtml(title) + '</h4>' +
        '<p>' + escapeHtml(body) + '</p>' +
      '</div>'
    );
  }

})();
