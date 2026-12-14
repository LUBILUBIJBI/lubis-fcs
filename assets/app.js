/* LUBI's Flashcards – main app. */
(function () {
  'use strict';

  const KK = window.KK;
  const UI = window.UI;
  const CLOUD = window.LUBI_CLOUD;
  const STORAGE_KEY = 'lubi.flashcards.v1';
  // Sicherheitskopie: bleibt erhalten, falls der Haupt-Eintrag einmal
  // beschaedigt ist. Wird nur geschrieben, wenn das Speichern geklappt hat.
  const BACKUP_KEY = 'lubi.flashcards.backup.v1';
  const $ = UI.$;
  const $$ = UI.$$;
  const escape = KK.escapeHtml;
  /* ======================================================================
     Zustand und Helfer
     ====================================================================== */
  const ALL_I18N = window.LUBI_I18N || { de: {}, en: {} };
  // Italienisch und Türkisch liegen in eigenen Dateien (languages-it.js / languages-tr.js)
  if (window.LUBI_IT) ALL_I18N.it = window.LUBI_IT;
  if (window.LUBI_TR) ALL_I18N.tr = window.LUBI_TR;

  let state;
  let ui;
  let els = {};
  let installPrompt = null;
  let installMode = 'prompt';
  const INSTALL_DISMISS_KEY = 'lubi.install.dismissed';

  function t(key, vars) {
    const langCode = state && state.locale ? state.locale : 'de';
    const dict = ALL_I18N[langCode] || ALL_I18N.de || {};
    const fallback = ALL_I18N.en || {};
    let text = dict[key] != null ? dict[key]
      : fallback[key] != null ? fallback[key]
      : ALL_I18N.de && ALL_I18N.de[key] != null ? ALL_I18N.de[key] : key;
    if (vars) {
      text = text.replace(/\{(\w+)\}/g, function (_, name) {
        return vars[name] != null ? String(vars[name]) : '';
      });
    }
    return text;
  }

  const THEME_KEY = 'lubi.theme';
  const THEME_ORDER = ['auto', 'light', 'dark'];

  function themeChoice() {
    try {
      const stored = localStorage.getItem(THEME_KEY);
      return THEME_ORDER.indexOf(stored) >= 0 ? stored : 'light';
    } catch (_) {
      return 'light';
    }
  }

  function systemTheme() {
    try {
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch (_) {
      return 'light';
    }
  }

  function currentTheme() {
    return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  }

  function applyTheme(choice) {
    const value = choice === 'dark' ? 'dark' : (choice === 'light' ? 'light' : systemTheme());
    document.documentElement.setAttribute('data-theme', value);
    document.documentElement.setAttribute('data-theme-choice', choice);
    updateThemeButton();
  }

  function setTheme(theme, remember) {
    if (remember) {
      try { localStorage.setItem(THEME_KEY, theme); } catch (_) {}
    }
    applyTheme(theme);
  }

  // Reihenfolge: Automatisch (System) -> Hell -> Dunkel -> Automatisch
  function toggleTheme() {
    const next = THEME_ORDER[(THEME_ORDER.indexOf(themeChoice()) + 1) % THEME_ORDER.length];
    setTheme(next, true);
    if (next === 'auto') UI.toast(t('themeAuto'), 'info');
  }

  function selectTheme(choice) {
    if (THEME_ORDER.indexOf(choice) < 0) return;
    setTheme(choice, true);
    if (choice === 'auto') UI.toast(t('themeAuto'), 'info');
  }

  function updateThemeButton() {
    const wrap = document.getElementById('themeSwitch');
    if (!wrap) return;
    const choice = themeChoice();
    const dark = currentTheme() === 'dark';
    wrap.setAttribute('data-choice', choice);
    const labels = {
      auto: t('themeAutoShort') + ' (' + t(dark ? 'themeDarkShort' : 'themeLightShort') + ')',
      light: t('themeLightShort'),
      dark: t('themeDarkShort')
    };
    Array.prototype.forEach.call(wrap.querySelectorAll('[data-theme-value]'), function (btn) {
      const value = btn.getAttribute('data-theme-value');
      const label = labels[value] || value;
      btn.setAttribute('aria-checked', value === choice ? 'true' : 'false');
      btn.setAttribute('aria-label', label);
      btn.setAttribute('title', label);
    });
  }

  function plural(n, oneKey, manyKey, vars) {
    const key = Number(n) === 1 ? oneKey : manyKey;
    return t(key, Object.assign({ n: n }, vars || {}));
  }

  function cardsLabel(n) {
    return plural(n, 'oneCard', 'cardsCount', { n: n });
  }

  function decksLabel(n) {
    return plural(n, 'oneDeck', 'deckCount', { n: n });
  }

  function quizzesLabel(n) {
    return plural(n, 'oneQuiz', 'quizCount', { n: n });
  }

  function questionsLabel(n) {
    return plural(n, 'oneQuestion', 'questionsCount', { n: n });
  }

  function unitsLabel(n) {
    return plural(n, 'oneUnit', 'unitsCount', { n: n });
  }

  function defaultState() {
    return {
      version: 2,
      locale: KK.detectUiLocale(),
      localeChoice: 'auto',
      decks: [],
      deletedDecks: {},
      activity: { byDate: {}, lastDate: '', streak: 0 },
      settings: {}
    };
  }

  function parseStoredState(raw) {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.decks)) {
      throw new Error('invalid state');
    }
    const merged = Object.assign(defaultState(), parsed);
    merged.activity = Object.assign({ byDate: {}, lastDate: '', streak: 0 }, parsed.activity || {});
    merged.decks = Array.isArray(parsed.decks) ? parsed.decks : [];
    merged.deletedDecks = parsed.deletedDecks && typeof parsed.deletedDecks === 'object' ? parsed.deletedDecks : {};
    merged.localeChoice = parsed.localeChoice === 'auto' ? 'auto' : (KK.normalizeUiLocale(parsed.localeChoice) || '');
    merged.locale = merged.localeChoice === 'auto'
      ? KK.detectUiLocale()
      : (merged.localeChoice || KK.normalizeUiLocale(parsed.locale) || KK.detectUiLocale());
    return merged;
  }

  function loadState() {
    let raw = null;
    try {
      raw = localStorage.getItem(STORAGE_KEY);
    } catch (_) {
      // Speicher gar nicht lesbar (z. B. gesperrt): leer starten, aber warnen.
      warnStorageFailed();
      return defaultState();
    }
    if (!raw) {
      return defaultState();
    }
    try {
      return parseStoredState(raw);
    } catch (_) {
      // Haupt-Eintrag beschaedigt: Sicherheitskopie versuchen.
      try {
        const backup = localStorage.getItem(BACKUP_KEY);
        if (backup) {
          const restored = parseStoredState(backup);
          restored.restoredFromBackup = true;
          return restored;
        }
      } catch (_) {}
      return defaultState();
    }
  }

  let storageWarned = false;

  function warnStorageFailed() {
    if (storageWarned) return;
    storageWarned = true;
    try {
      UI.toast(t('storageFailed'), 'error');
    } catch (_) {}
  }

  function saveState(options) {
    let text;
    try {
      text = JSON.stringify(state);
    } catch (_) {
      warnStorageFailed();
      return false;
    }
    try {
      localStorage.setItem(STORAGE_KEY, text);
    } catch (_) {
      // Speicher voll oder gesperrt - der Nutzer muss das wissen, sonst
      // glaubt er, seine Karten seien gesichert.
      warnStorageFailed();
      return false;
    }
    // Sicherheitskopie (Fehler hier sind unkritisch)
    try { localStorage.setItem(BACKUP_KEY, text); } catch (_) {}
    scheduleBackup();
    if (!options || !options.skipCloud) scheduleCloudPush();
    return true;
  }

  /* ======================================================================
     Automatische Sicherung in einen Ordner (Chrome / Edge)
     ====================================================================== */
  const BACKUP_LAST_KEY = 'lubi.backup.last';
  const BACKUP_DB = 'lubi.backup';
  const BACKUP_STORE = 'handles';

  let backupDir = null;
  let backupTimer = 0;
  let backupBusy = false;

  function backupSupported() {
    return typeof window.showDirectoryPicker === 'function';
  }

  function idb() {
    return new Promise(function (resolve, reject) {
      if (!window.indexedDB) { reject(new Error('no idb')); return; }
      const req = indexedDB.open(BACKUP_DB, 1);
      req.onupgradeneeded = function () {
        const db = req.result;
        if (!db.objectStoreNames.contains(BACKUP_STORE)) db.createObjectStore(BACKUP_STORE);
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error || new Error('idb error')); };
    });
  }

  function idbGet(key) {
    return idb().then(function (db) {
      return new Promise(function (resolve) {
        const tx = db.transaction(BACKUP_STORE, 'readonly');
        const req = tx.objectStore(BACKUP_STORE).get(key);
        req.onsuccess = function () { resolve(req.result || null); };
        req.onerror = function () { resolve(null); };
      });
    }).catch(function () { return null; });
  }

  function idbSet(key, value) {
    return idb().then(function (db) {
      return new Promise(function (resolve) {
        const tx = db.transaction(BACKUP_STORE, 'readwrite');
        tx.objectStore(BACKUP_STORE).put(value, key);
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { resolve(false); };
      });
    }).catch(function () { return false; });
  }

  function idbDelete(key) {
    return idb().then(function (db) {
      return new Promise(function (resolve) {
        const tx = db.transaction(BACKUP_STORE, 'readwrite');
        tx.objectStore(BACKUP_STORE).delete(key);
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { resolve(false); };
      });
    }).catch(function () { return false; });
  }

  function backupFileName(date) {
    const d = date || new Date();
    const pad = function (n) { return String(n).padStart(2, '0'); };
    return 'lubi-sicherung-' + d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + '.lub';
  }

  async function dirPermission(handle, request) {
    if (!handle) return 'denied';
    const opts = { mode: 'readwrite' };
    try {
      if (typeof handle.queryPermission === 'function') {
        let state = await handle.queryPermission(opts);
        if (state === 'granted') return 'granted';
        if (state === 'prompt' && request && typeof handle.requestPermission === 'function') {
          state = await handle.requestPermission(opts);
        }
        return state;
      }
      return 'granted';
    } catch (_) {
      return 'denied';
    }
  }

  async function writeBackupTo(dir) {
    const decks = (state.decks || []).filter(function (deck) {
      return deck && Array.isArray(deck.cards) && deck.cards.length > 0;
    });
    if (!decks.length) throw new Error('no decks');
    const bytes = await LUB.encryptLub(decks, { password: '' });
    const name = backupFileName();
    const write = async function (fileName) {
      const handle = await dir.getFileHandle(fileName, { create: true });
      const stream = await handle.createWritable();
      await stream.write(bytes);
      await stream.close();
    };
    await write(name);
    try { await write('lubi-sicherung-aktuell.lub'); } catch (_) {}
    try { localStorage.setItem(BACKUP_LAST_KEY, String(Date.now())); } catch (_) {}
    return name;
  }

  async function runBackup(manual) {
    if (!backupDir || backupBusy) return false;
    backupBusy = true;
    try {
      const permission = await dirPermission(backupDir, !!manual);
      if (permission !== 'granted') {
        renderBackupBar();
        return false;
      }
      const name = await writeBackupTo(backupDir);
      renderBackupBar();
      if (manual) UI.toast(t('backupDone', { file: name }), 'success');
      return true;
    } catch (err) {
      renderBackupBar();
      if (manual) UI.toast(err && err.message === 'no decks' ? t('backupNoDecks') : t('backupFailed'), 'error');
      return false;
    } finally {
      backupBusy = false;
    }
  }

  function scheduleBackup() {
    if (!backupDir || !backupSupported()) return;
    clearTimeout(backupTimer);
    backupTimer = window.setTimeout(function () { runBackup(false); }, 4000);
  }

  function renderBackupBar() {
    if (!els.backupBar) return;
    if (!backupSupported()) {
      els.backupBar.hidden = false;
      els.backupBar.classList.remove('is-on');
      els.backupBar.classList.add('is-warn');
      els.backupStatus.textContent = t('backupUnsupported');
      els.backupChooseBtn.hidden = true;
      els.backupNowBtn.hidden = true;
      els.backupForgetBtn.hidden = true;
      return;
    }
    els.backupBar.hidden = false;
    els.backupChooseBtn.hidden = false;
    els.backupNowBtn.hidden = !backupDir;
    els.backupForgetBtn.hidden = !backupDir;
    if (!backupDir) {
      els.backupBar.classList.remove('is-on', 'is-warn');
      els.backupStatus.textContent = t('backupOff');
      return;
    }
    els.backupBar.classList.add('is-on');
    els.backupBar.classList.remove('is-warn');
    els.backupStatus.textContent = t('backupReady', { folder: backupDir.name || '' });
  }

  async function loadBackupDir() {
    if (!backupSupported()) return;
    backupDir = await idbGet('dir');
    renderBackupBar();
    if (backupDir) runBackup(false);
  }

  async function chooseBackupDir() {
    if (!backupSupported()) { UI.toast(t('backupUnsupported'), 'error'); return; }
    try {
      const dir = await window.showDirectoryPicker({ id: 'lubi-backup', mode: 'readwrite', startIn: 'documents' });
      const permission = await dirPermission(dir, true);
      if (permission !== 'granted') return;
      backupDir = dir;
      await idbSet('dir', dir);
      renderBackupBar();
      await runBackup(true);
    } catch (err) {
      // Abbruch durch den Nutzer ist kein Fehler
    }
  }

  async function forgetBackupDir() {
    backupDir = null;
    await idbDelete('dir');
    renderBackupBar();
  }

  function blankCard() {
    return { id: KK.uid('card'), type: 'normal_card', front: '', back: '' };
  }

  function blankQuizCard() {
    return {
      id: KK.uid('card'),
      type: 'quiz_card',
      front: '',
      back: '',
      options: ['', '', ''],
      correctIndex: 0
    };
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function deckById(id) {
    return state.decks.find(function (deck) { return deck.id === id; }) || null;
  }

  function deckUpdatedAt(deck) {
    return Number(deck && (deck.updatedAt || deck.createdAt)) || 0;
  }

  function markDeckDeleted(id) {
    if (!id) return;
    state.deletedDecks[id] = Date.now();
  }

  function cardCount(deck) {
    return (deck.cards || []).filter(function (card) {
      return String(card.front || '').trim() && String(card.back || '').trim();
    }).length;
  }

  function isQuizDeck(deck) {
    if (!deck) return false;
    if (deck.kind === 'quiz') return true;
    return (deck.cards || []).length > 0 && (deck.cards || []).every(function (card) {
      return card.type === 'quiz_card';
    });
  }

  function totalCards() {
    return state.decks.reduce(function (sum, deck) { return sum + cardCount(deck); }, 0);
  }

  function getStreak() {
    const today = KK.dateKey();
    const yesterday = KK.dateKey(new Date(Date.now() - 86400000));
    if (state.activity.lastDate === today || state.activity.lastDate === yesterday) {
      return state.activity.streak || 0;
    }
    return 0;
  }

  function recordReview() {
    const today = KK.dateKey();
    const yesterday = KK.dateKey(new Date(Date.now() - 86400000));
    if (state.activity.lastDate !== today) {
      state.activity.streak = state.activity.lastDate === yesterday ? (state.activity.streak || 0) + 1 : 1;
      state.activity.lastDate = today;
    }
    state.activity.byDate[today] = (state.activity.byDate[today] || 0) + 1;
    saveState();
  }

  function uniqueDeckName(name) {
    const base = String(name || 'Import').trim() || 'Import';
    const names = state.decks.map(function (deck) { return deck.name.toLowerCase(); });
    if (names.indexOf(base.toLowerCase()) === -1) return base;
    let counter = 2;
    let candidate = base + ' (' + counter + ')';
    while (names.indexOf(candidate.toLowerCase()) !== -1) {
      counter += 1;
      candidate = base + ' (' + counter + ')';
    }
    return candidate;
  }

  function normalizeDeckTimestamps() {
    const now = Date.now();
    (state.decks || []).forEach(function (deck) {
      if (!deck || !deck.id) return;
      if (!deck.createdAt) deck.createdAt = now;
      if (!deck.updatedAt) deck.updatedAt = Number(deck.createdAt) || now;
    });
    Object.keys(state.deletedDecks || {}).forEach(function (id) {
      const value = Number(state.deletedDecks[id]);
      if (!value) delete state.deletedDecks[id];
    });
  }

  function makeDeckFromImport(raw) {
    const now = Date.now();
    return {
      id: KK.uid('deck'),
      name: uniqueDeckName(raw.name),
      description: raw.description || '',
      kind: raw.kind || 'cards',
      createdAt: now,
      updatedAt: now,
      progress: null,
      cards: (raw.cards || []).map(function (card) {
        const type = card.type || 'normal_card';
        if (type === 'quiz_card' && Array.isArray(card.options) && card.options.length >= 2) {
          const correctIndex = Math.max(0, Math.min(card.options.length - 1, Number(card.correctIndex) || 0));
          return {
            id: KK.uid('card'),
            type: 'quiz_card',
            front: String(card.front || '').trim(),
            back: String(card.options[correctIndex] || card.back || '').trim(),
            options: card.options.map(function (option) { return String(option || '').trim(); }),
            correctIndex: correctIndex
          };
        }
        return {
          id: KK.uid('card'),
          type: type,
          front: String(card.front || '').trim(),
          back: String(card.back || '').trim()
        };
      })
    };
  }

  /* ======================================================================
     Übersetzungen anwenden
     ====================================================================== */
  function applyTranslations() {
    document.documentElement.lang = KK.bcp47(state.locale);
    document.title = t('pageTitle');
    updateLanguageSelect();
    $$('[data-i18n]').forEach(function (el) {
      el.textContent = t(el.getAttribute('data-i18n'));
    });
    $$('[data-i18n-html]').forEach(function (el) {
      el.innerHTML = t(el.getAttribute('data-i18n-html'));
    });
    $$('[data-i18n-placeholder]').forEach(function (el) {
      el.placeholder = t(el.getAttribute('data-i18n-placeholder'));
    });
    $$('[data-i18n-aria]').forEach(function (el) {
      el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria')));
      el.setAttribute('title', t(el.getAttribute('data-i18n-aria')));
    });
    renderAiPrompt();
    renderInstallBanner();
    renderBackupBar();
    updateThemeButton();
    updateAccountButton();
    if (document.getElementById('cloudModal') && document.getElementById('cloudModal').classList.contains('is-open')) {
      renderCloudModal();
    }
  }

  function updateLanguageSelect() {
    const select = $('#uiLangSelect');
    if (!select) return;
    // Auf schmalen Handys nur die Kurzcodes, damit der App-Name Platz hat.
    const compact = window.innerWidth <= 470;
    const wanted = state.localeChoice || state.locale;
    select.innerHTML = '<option value="auto"></option>' +
      KK.UI_LANGUAGES.map(function (lang) {
        return '<option value="' + lang.code + '">' + escape(compact ? lang.short : lang.label) + '</option>';
      }).join('');
    const autoOption = select.querySelector('option[value="auto"]');
    if (autoOption) autoOption.textContent = compact ? 'Auto' : t('langAuto');
    select.value = wanted === 'auto' ? 'auto' : (KK.normalizeUiLocale(wanted) || state.locale);
    if (!select.value) select.value = state.locale;
    select.title = t('uiLanguage');
  }

  function setLocale(choice) {
    const value = String(choice == null ? '' : choice);
    state.localeChoice = value === 'auto' ? 'auto' : (KK.normalizeUiLocale(value) || 'auto');
    state.locale = state.localeChoice === 'auto' ? KK.detectUiLocale() : state.localeChoice;
    ui.promptLang = normalizePromptLang(state.locale);
    saveState();
    applyTranslations();
    renderCurrentView();
    if (ui.view === 'study' && ui.study && ui.study.active) renderStudySession();
    if (ui.view === 'test' && ui.test && ui.test.active) renderTestSession();
  }

  /* ======================================================================
     App installieren (Handy / Tablet / PWA)
     ====================================================================== */
  function isStandaloneApp() {
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
      window.navigator.standalone === true;
  }

  function isIosDevice() {
    const ua = navigator.userAgent || '';
    return /iPad|iPhone|iPod/i.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }

  function isTouchDevice() {
    return (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
      /Android|iPad|iPhone|iPod|Mobile/i.test(navigator.userAgent || '');
  }

  function installDismissedRecently() {
    try {
      const stamp = Number(localStorage.getItem(INSTALL_DISMISS_KEY) || 0);
      return stamp > 0 && Date.now() - stamp < 30 * 24 * 60 * 60 * 1000;
    } catch (_) {
      return false;
    }
  }

  function markInstallDismissed() {
    try { localStorage.setItem(INSTALL_DISMISS_KEY, String(Date.now())); } catch (_) {}
  }

  function renderInstallBanner() {
    if (!els.installBanner) return;
    const textKey = installMode === 'ios' ? 'installIosText'
      : installMode === 'manual' ? 'installManualText'
      : 'installText';
    els.installBannerTitle.textContent = t('installTitle');
    els.installBannerText.textContent = t(textKey);
    els.installBannerAction.textContent = t('installAction');
    els.installBannerAction.hidden = installMode !== 'prompt';
    els.installBannerClose.setAttribute('aria-label', t('installClose'));
  }

  function showInstallBanner(mode) {
    installMode = mode || 'prompt';
    renderInstallBanner();
    if (!els.installBanner) return;
    els.installBanner.hidden = false;
    document.body.classList.add('has-install-banner');
  }

  function hideInstallBanner() {
    if (els.installBanner) els.installBanner.hidden = true;
    document.body.classList.remove('has-install-banner');
  }

  function requestInstall() {
    if (isStandaloneApp()) {
      UI.toast(t('installAlready'));
      return;
    }
    if (installPrompt) {
      showInstallBanner('prompt');
      return;
    }
    if (isIosDevice()) {
      showInstallBanner('ios');
      return;
    }
    if (isTouchDevice()) {
      showInstallBanner('manual');
      return;
    }
    UI.toast(t('installUnavailable'), 'error');
  }

  function setupInstall() {
    window.addEventListener('beforeinstallprompt', function (event) {
      event.preventDefault();
      installPrompt = event;
      if (isTouchDevice() && !isStandaloneApp() && !installDismissedRecently()) {
        showInstallBanner('prompt');
      }
    });

    window.addEventListener('appinstalled', function () {
      installPrompt = null;
      hideInstallBanner();
      UI.toast(t('installDone'));
    });

    if (isIosDevice() && !isStandaloneApp() && !installDismissedRecently()) {
      window.setTimeout(function () {
        if (!installPrompt) showInstallBanner('ios');
      }, 2600);
    }
  }


  function cacheElements() {
    els = {
      statsRow: $('#statsRow'),
      deckGrid: $('#deckGrid'),
      deckCountLabel: $('#deckCountLabel'),
      deckSearch: $('#deckSearch'),
      langSelect: $('#uiLangSelect'),
      studySetup: $('#studySetup'),
      studySession: $('#studySession'),
      studyFinish: $('#studyFinish'),
      studyDeckLabel: $('#studyDeckLabel'),
      studySetupTitle: $('#studySetupTitle'),
      studyGoalValue: $('#studyGoalValue'),
      studyDirection: $('#studyDirection'),
      studyShuffle: $('#studyShuffle'),
      studySetupMeta: $('#studySetupMeta'),
      startStudyBtn: $('#startStudyBtn'),
      studyProgressBar: $('#studyProgressBar'),
      studyProgressText: $('#studyProgressText'),
      studyCardCounter: $('#studyCardCounter'),
      studyStreakPill: $('#studyStreakPill'),
      studyFrontLang: $('#studyFrontLang'),
      studyFrontText: $('#studyFrontText'),
      studyBackLang: $('#studyBackLang'),
      studyBackText: $('#studyBackText'),
      studyAnswerDivider: $('#studyAnswerDivider'),
      studyAnswerBlock: $('#studyAnswerBlock'),
      studyRevealBtn: $('#studyRevealBtn'),
      studyGradeActions: $('#studyGradeActions'),
      studyWrongBtn: $('#studyWrongBtn'),
      studyRightBtn: $('#studyRightBtn'),
      studyStreakDots: $('#studyStreakDots'),
      flashcard: $('#flashcard'),
      studyFinishText: $('#studyFinishText'),
      finishCards: $('#finishCards'),
      finishAnswers: $('#finishAnswers'),
      finishTime: $('#finishTime'),
      testSetup: $('#testSetup'),
      testSession: $('#testSession'),
      testResult: $('#testResult'),
      testCount: $('#testCount'),
      testDeckList: $('#testDeckList'),
      testSelectionMeta: $('#testSelectionMeta'),
      testDirection: $('#testDirection'),
      testModeList: $('#testModeList'),
      testMaxPointsCard: $('#testMaxPointsCard'),
      testMaxPointsValue: $('#testMaxPointsValue'),
      testEliminateCard: $('#testEliminateCard'),
      testEliminateToggle: $('#testEliminateToggle'),
      testMinPointsCard: $('#testMinPointsCard'),
      testMinPointsValue: $('#testMinPointsValue'),
      testGoalCard: $('#testGoalCard'),
      testGoalValue: $('#testGoalValue'),
      testCountCard: $('#testCountCard'),
      startTestBtn: $('#startTestBtn'),
      testProgressBar: $('#testProgressBar'),
      testProgressText: $('#testProgressText'),
      testDeckBadge: $('#testDeckBadge'),
      testQuestionCounter: $('#testQuestionCounter'),
      testPromptLang: $('#testPromptLang'),
      testPromptText: $('#testPromptText'),
      testInstruction: $('#testInstruction'),
      testAnswerForm: $('#testAnswerForm'),
      testAnswerInput: $('#testAnswerInput'),
      testBeforeSubmit: $('#testBeforeSubmit'),
      testPointsBadge: $('#testPointsBadge'),
      testSelf: $('#testSelf'),
      testRevealBox: $('#testRevealBox'),
      testRevealText: $('#testRevealText'),
      testRevealBtn: $('#testRevealBtn'),
      testGradeActions: $('#testGradeActions'),
      testRightBtn: $('#testRightBtn'),
      testWrongBtn: $('#testWrongBtn'),
      testQuiz: $('#testQuiz'),
      testQuizOptions: $('#testQuizOptions'),
      quizGrid: $('#quizGrid'),
      quizCountLabel: $('#quizCountLabel'),
      quizCreateName: $('#quizCreateName'),
      quizCreateJson: $('#quizCreateJson'),
      quizCreateStatus: $('#quizCreateStatus'),
      quizCreateBtn: $('#quizCreateBtn'),
      quizCreateExampleBtn: $('#quizCreateExampleBtn'),
      testFeedback: $('#testFeedback'),
      scoreRing: $('#scoreRing'),
      scoreValue: $('#scoreValue'),
      resultTitle: $('#resultTitle'),
      resultText: $('#resultText'),
      resultEliminated: $('#resultEliminated'),
      retryMistakesBtn: $('#retryMistakesBtn'),
      retryEliminatedBtn: $('#retryEliminatedBtn'),
      downloadLessonBtn: $('#downloadLessonBtn'),
      resultReview: $('#resultReview'),
      reviewList: $('#reviewList'),
      editorTitle: $('#editorTitle'),
      editorName: $('#editorName'),
      editorDescription: $('#editorDescription'),
      editorCardCount: $('#editorCardCountMeta'),
      editorSavedBadge: $('#editorSavedBadge'),
      deleteDeckBtn: $('#deleteDeckBtn'),
      editorQuizHint: $('#editorQuizHint'),
      editorEyebrow: $('#editorEyebrow'),
      editorDetailsTitle: $('#editorDetailsTitle'),
      editorNameLabel: $('#editorNameLabel'),
      saveDeckTopBtn: $('#saveDeckTopBtn'),
      saveDeckBottomBtn: $('#saveDeckBottomBtn'),
      editorCardsTitle: $('#editorCardsTitle'),
      editorAddCardLabel: $('#editorAddCardLabel'),
      cardEditorList: $('#cardEditorList'),
      importPreview: $('#importPreview'),
      importSummary: $('#importSummary'),
      importFileInput: $('#importFileInput'),
      importPasteArea: $('#importPasteArea'),
      dropzone: $('#dropzone'),
      importConfirmBtn: $('#importConfirmBtn'),
      importFilePane: $('#importFilePane'),
      importPastePane: $('#importPastePane'),
      aiPromptText: $('#aiPromptText'),
      formatExample: $('#formatExample'),
      exportDeckName: $('#exportDeckName'),
      exportPassword: $('#exportPassword'),
      exportPasswordWrap: $('#exportPasswordWrap'),
      downloadExportBtn: $('#downloadExportBtn'),
      accountBtn: $('#accountBtn'),
      accountDot: $('#accountDot'),
      cloudSetupPane: $('#cloudSetupPane'),
      cloudAuthPane: $('#cloudAuthPane'),
      cloudAccountPane: $('#cloudAccountPane'),
      cloudSetupSql: $('#cloudSetupSql'),
      cloudUrlInput: $('#cloudUrlInput'),
      cloudKeyInput: $('#cloudKeyInput'),
      cloudSetupError: $('#cloudSetupError'),
      cloudSaveConfigBtn: $('#cloudSaveConfigBtn'),
      cloudCopySqlBtn: $('#cloudCopySqlBtn'),
      cloudEmailInput: $('#cloudEmailInput'),
      cloudUsernameInput: $('#cloudUsernameInput'),
      cloudEmailField: $('#cloudEmailField'),
      cloudUsernameField: $('#cloudUsernameField'),
      cloudPasswordInput: $('#cloudPasswordInput'),
      cloudPasswordToggle: $('#cloudPasswordToggle'),
      cloudPasswordHint: $('#cloudPasswordHint'),
      cloudSyncChoice: $('#cloudSyncChoice'),
      cloudSyncModeNote: $('#cloudSyncModeNote'),
      cloudAuthNote: $('#cloudAuthNote'),
      cloudAccountPaneSub: $('#cloudAccountSub'),
      cloudTempInfo: $('#cloudTempInfo'),
      cloudAuthError: $('#cloudAuthError'),
      cloudAuthSubmit: $('#cloudAuthSubmit'),
      cloudAuthForm: $('#cloudAuthForm'),
      cloudOAuth: $('#cloudOAuth'),
      cloudAccountEmail: $('#cloudAccountEmail'),
      cloudAvatar: $('#cloudAvatar'),
      cloudStatus: $('#cloudStatus'),
      cloudSyncBtn: $('#cloudSyncBtn'),
      cloudSignOutBtn: $('#cloudSignOutBtn'),
      cloudChangeConfigBtn: $('#cloudChangeConfigBtn'),
      cloudChangeConfigBtn2: $('#cloudChangeConfigBtn2'),
      installBanner: $('#installBanner'),
      installBannerTitle: $('#installBannerTitle'),
      installBannerText: $('#installBannerText'),
      installBannerAction: $('#installBannerAction'),
      installBannerClose: $('#installBannerClose'),
      backupBar: $('#backupBar'),
      backupStatus: $('#backupStatus'),
      backupChooseBtn: $('#backupChooseBtn'),
      backupNowBtn: $('#backupNowBtn'),
      backupForgetBtn: $('#backupForgetBtn')
    };
  }

  function init() {
    state = loadState();
    const restoredFromBackup = state && state.restoredFromBackup;
    if (restoredFromBackup) delete state.restoredFromBackup;
    ui = {
      view: 'library',
      search: '',
      studyDeckId: null,
      study: null,
      studyFinishStats: null,
      studySettings: { goal: 3, shuffle: true, direction: 'front' },
      test: null,
      testResult: null,
      testSettings: { selected: [], count: 'all', direction: 'front', mode: 'type', maxPoints: 3, goal: 3, eliminate: false, minPoints: -3 },
      editor: null,
      importData: { decks: [], files: [], rejected: [], locked: [], error: '' },
      exportDeckId: null,
      cloudTab: 'login',
      cloudKind: 'email',
      cloudPasswordVisible: false,
      cloudBusy: false,
      cloudStatus: '',
      cloudError: '',
      cloudSetupOpen: false,
      promptLang: normalizePromptLang(state.locale),
      promptKind: 'cards'
    };
    normalizeDeckTimestamps();
    cacheElements();
    bindEvents();
    applyTranslations();
    showView('library');
    updateThemeButton();
    window.addEventListener('resize', UI.debounce(function () {
      updateLanguageSelect();
    }, 200));
    // Systemwechsel nur uebernehmen, solange der Nutzer "auto" nicht
    // selbst ueberschrieben hat.
    if (window.matchMedia) {
      const media = window.matchMedia('(prefers-color-scheme: dark)');
      const onChange = function () {
        if (themeChoice() !== 'auto') return;
        applyTheme('auto');
      };
      if (media.addEventListener) media.addEventListener('change', onChange);
      else if (media.addListener) media.addListener(onChange);
    }
    if (restoredFromBackup) {
      // Haupt-Eintrag sofort wieder reparieren, damit der naechste Start
      // nicht erneut auf die Sicherung zurueckgreifen muss.
      saveState();
      UI.toast(t('storageRestored'), 'info');
    }
    loadBackupDir();
    updateAccountButton();
    if (CLOUD && CLOUD.isConfigured() && CLOUD.hasSession() && cloudSyncEnabled()) {
      window.setTimeout(function () { syncCloud('full', true); }, 1200);
    }
    if (CLOUD && CLOUD.consumeOAuthError) {
      const oauthError = CLOUD.consumeOAuthError();
      if (oauthError) UI.toast(t('accountOAuthError'), 'info');
    }
    scheduleCloudPoll();
    window.addEventListener('online', function () {
      if (cloudSyncEnabled()) syncCloud('full', true);
    });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState !== 'visible') return;
      if (cloudSyncEnabled() && navigator.onLine) syncCloud('full', true);
    });
    window.addEventListener('focus', function () {
      if (cloudSyncEnabled() && navigator.onLine) syncCloud('full', true);
    });
    if (cloudSyncEnabled()) {
      window.setTimeout(function () { syncCloud('full', true); }, 1200);
    }
  }

  function showView(name) {
    ui.view = name;
    $$('.view').forEach(function (view) {
      view.classList.toggle('lubi-view--active', view.id === 'view-' + name);
    });
    $$('[data-lubi-nav]').forEach(function (link) {
      link.classList.toggle('is-active', link.getAttribute('data-lubi-nav') === name);
    });
    renderCurrentView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderCurrentView() {
    if (ui.view === 'library') renderLibrary();
    else if (ui.view === 'study') renderStudy();
    else if (ui.view === 'test') renderTest();
    else if (ui.view === 'editor') renderEditor();
  }

  function resetStudy() {
    ui.study = null;
    ui.studyFinishStats = null;
  }

  function resetTest() {
    ui.test = null;
    ui.testResult = null;
  }

  /* ======================================================================
     Bibliothek
     ====================================================================== */
  function icon(name) {
    const icons = {
      layers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5"/><path d="m3 16 9 5 9-5"/></svg>',
      cards: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="13" height="17" rx="2.5"/><path d="M8 1.8h10.5A1.5 1.5 0 0 1 20 3.3v13.2"/><path d="M8 9h5M8 13h4"/></svg>',
      check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>',
      flame: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22c4.4 0 7-2.8 7-6.5 0-3-1.8-5.3-4.1-7.4-.6 2-1.7 3-2.9 3.5.2-3.1-1.1-6.2-3.5-8.1.1 3.3-1.6 5.1-2.8 7.2C5 12.4 5 14.1 5 15.5 5 19.2 7.6 22 12 22Z"/></svg>',
      book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15Z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5A2.5 2.5 0 0 1 4 20.5Z"/></svg>',
      quiz: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="4" width="17" height="16" rx="3"/><path d="M8 9.5a1.8 1.8 0 1 1 3 1.3c-.7.6-1.3 1-1.3 2"/><path d="M9.7 15.4h.01"/><path d="M15.5 10.5v3M14 12h3"/></svg>',
      edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4L16.5 3.5Z"/></svg>',
      download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>',
      trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14"/><path d="M10 11v6M14 11v6"/></svg>',
      plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>'
    };
    return icons[name] || '';
  }

  function renderStats() {
    const today = state.activity.byDate[KK.dateKey()] || 0;
    const stats = [
      { icon: 'layers', value: state.decks.length, label: t('statDecks') },
      { icon: 'cards', value: totalCards(), label: t('statCards') },
      { icon: 'check', value: today, label: t('statToday') },
      { icon: 'flame', value: getStreak(), label: t('statStreak') }
    ];
    els.statsRow.innerHTML = stats.map(function (stat) {
      return '<div class="stat-card"><span class="stat-card__icon">' + icon(stat.icon) + '</span><div><div class="stat-card__value">' + stat.value + '</div><div class="stat-card__label">' + escape(stat.label) + '</div></div></div>';
    }).join('');
  }

  function renderLibrary() {
    renderStats();
    renderDeckGrid();
  }

  function deckMatchesSearch(deck, query) {
    if (!query) return true;
    const haystack = [
      deck.name,
      deck.description,
      (deck.cards || []).map(function (card) { return card.front + ' ' + card.back; }).join(' ')
    ].join(' ').toLowerCase();
    return haystack.indexOf(query) !== -1;
  }

  function deckCardMarkup(deck, colorIndex, quiz) {
    const count = cardCount(deck);
    const color = DECK_COLORS[Math.max(0, colorIndex) % DECK_COLORS.length];
    const progress = deck.progress && deck.progress.total ? deck.progress : null;
    const percent = progress ? Math.round((progress.mastered / progress.total) * 100) : 0;
    const progressLabel = progress
      ? t('lastRound', { mastered: progress.mastered, total: progress.total })
      : t('notStudied');
    const disabled = count ? '' : ' disabled';
    const actions = quiz
      ? [
        '    <button class="btn" type="button" data-lubi-action="test-deck" data-id="' + deck.id + '"' + disabled + '>' + escape(t('testStart')) + '</button>',
        '    <button class="btn btn--ghost" type="button" data-lubi-action="edit-deck" data-id="' + deck.id + '">' + escape(t('edit')) + '</button>'
      ].join('')
      : [
        '    <button class="btn" type="button" data-lubi-action="study-deck" data-id="' + deck.id + '"' + disabled + '>' + escape(t('learn')) + '</button>',
        '    <button class="btn btn--ghost" type="button" data-lubi-action="test-deck" data-id="' + deck.id + '"' + disabled + '>' + escape(t('test')) + '</button>'
      ].join('');
    return [
      '<article class="deck-card' + (quiz ? ' deck-card--quiz' : '') + '" style="--deck-color:' + color + '">',
      '  <div class="deck-card__top">',
      '    <span class="deck-card__icon">' + icon(quiz ? 'quiz' : 'book') + '</span>',
      '    <div class="deck-card__menu">',
      '      <button class="icon-btn" type="button" data-lubi-action="edit-deck" data-id="' + deck.id + '" title="' + escape(t('edit')) + '" aria-label="' + escape(t('edit')) + '">' + icon('edit') + '</button>',
      '      <button class="icon-btn" type="button" data-lubi-action="export-deck" data-id="' + deck.id + '" title="' + escape(t('export')) + '" aria-label="' + escape(t('export')) + '">' + icon('download') + '</button>',
      '      <button class="icon-btn icon-btn--danger" type="button" data-lubi-action="delete-deck-from-card" data-id="' + deck.id + '" title="' + escape(t('delete')) + '" aria-label="' + escape(t('delete')) + '">' + icon('trash') + '</button>',
      '    </div>',
      '  </div>',
      '  <h3>' + escape(deck.name) + '</h3>',
      '  <p class="deck-card__meta">' + escape(quiz ? questionsLabel(count) : cardsLabel(count)) + '</p>',
      '  <div class="deck-card__progress">',
      '    <div class="deck-card__progress-head"><span>' + escape(progressLabel) + '</span><span>' + percent + '%</span></div>',
      '    <div class="progress-track"><div class="progress-track__bar" style="width:' + percent + '%"></div></div>',
      '  </div>',
      '  <div class="deck-card__actions">',
      actions,
      '  </div>',
      '</article>'
    ].join('');
  }

  function renderDeckGrid() {
    const query = String(ui.search || '').trim().toLowerCase();
    const filtered = state.decks.filter(function (deck) {
      return deckMatchesSearch(deck, query);
    });
    const normalAll = state.decks.filter(function (deck) { return !isQuizDeck(deck); });
    const quizAll = state.decks.filter(isQuizDeck);
    const normal = filtered.filter(function (deck) { return !isQuizDeck(deck); });
    const quizzes = filtered.filter(isQuizDeck);

    if (els.deckCountLabel) els.deckCountLabel.textContent = decksLabel(normalAll.length);
    if (els.quizCountLabel) els.quizCountLabel.textContent = quizzesLabel(quizAll.length);

    if (!normalAll.length) {
      els.deckGrid.innerHTML = emptyStateMarkup(t('emptyTitle'), t('emptyText'), t('emptyAction'), true, 'new-deck', 'cards');
    } else if (!normal.length) {
      els.deckGrid.innerHTML = emptyStateMarkup(t('noResultsTitle'), t('noResultsText'), '', false, '', 'cards');
    } else {
      els.deckGrid.innerHTML = normal.map(function (deck) {
        return deckCardMarkup(deck, state.decks.indexOf(deck), false);
      }).join('');
    }

    if (!els.quizGrid) return;
    if (!quizAll.length) {
      els.quizGrid.innerHTML = emptyStateMarkup(t('quizEmptyTitle'), t('quizEmptyText'), t('quizEmptyAction'), true, 'new-quiz', 'quiz');
    } else if (!quizzes.length) {
      els.quizGrid.innerHTML = emptyStateMarkup(t('noResultsTitle'), t('noResultsText'), '', false, '', 'quiz');
    } else {
      els.quizGrid.innerHTML = quizzes.map(function (deck) {
        return deckCardMarkup(deck, state.decks.indexOf(deck), true);
      }).join('');
    }
  }

  function emptyStateMarkup(title, text, actionLabel, withAction, action, iconName) {
    return [
      '<div class="empty-state" style="grid-column:1/-1">',
      '  <span class="empty-state__art">' + icon(iconName || 'cards') + '</span>',
      '  <h3>' + escape(title) + '</h3>',
      '  <p>' + escape(text) + '</p>',
      withAction && actionLabel ? '  <button class="btn btn--primary" type="button" data-lubi-action="' + escape(action || 'new-deck') + '">' + escape(actionLabel) + '</button>' : '',
      '</div>'
    ].join('');
  }

  async function deleteDeckById(id) {
    const deck = deckById(id);
    if (!deck) return;
    const quizDeck = deck.kind === 'quiz';
    const ok = await UI.confirm({
      title: t(quizDeck ? 'deleteDeckTitleQuiz' : 'deleteDeckTitle'),
      message: t(quizDeck ? 'deleteDeckTextQuiz' : 'deleteDeckText', { name: deck.name }),
      confirmText: t('deleteDeckConfirm'),
      cancelText: t('cancel'),
      danger: true
    });
    if (!ok) return;
    markDeckDeleted(id);
    state.decks = state.decks.filter(function (item) { return item.id !== id; });
    if (ui.studyDeckId === id) resetStudy();
    saveState();
    renderLibrary();
    UI.toast(t(quizDeck ? 'deckDeletedQuiz' : 'deckDeleted'));
  }

  /* ======================================================================
     Lernen
     ====================================================================== */
  function openStudy(id) {
    const deck = deckById(id);
    if (!deck) return;
    if (!cardCount(deck)) {
      UI.toast(t('studyDeckEmpty'), 'error');
      return;
    }
    ui.studyDeckId = id;
    ui.study = null;
    ui.studyFinishStats = null;
    showView('study');
  }

  function renderStudy() {
    const deck = deckById(ui.studyDeckId);
    if (!deck) {
      showView('library');
      return;
    }
    els.studyDeckLabel.textContent = deck.name;
    if (ui.study && ui.study.active) {
      els.studySetup.hidden = true;
      els.studyFinish.hidden = true;
      els.studySession.hidden = false;
      renderStudySession();
    } else if (ui.studyFinishStats) {
      els.studySetup.hidden = true;
      els.studySession.hidden = true;
      els.studyFinish.hidden = false;
      renderStudyFinish();
    } else {
      els.studySession.hidden = true;
      els.studyFinish.hidden = true;
      els.studySetup.hidden = false;
      renderStudySetup();
    }
  }

  function renderStudySetup() {
    const deck = deckById(ui.studyDeckId);
    if (!deck) return;
    const count = cardCount(deck);
    els.studySetupTitle.textContent = t('studySetupTitle', { name: deck.name });
    els.studyGoalValue.textContent = String(ui.studySettings.goal);
    els.studyShuffle.checked = !!ui.studySettings.shuffle;
    els.studySetupMeta.innerHTML = '<strong>' + count + '</strong> ' + escape(count === 1 ? t('cardWord') : t('cardsWord'));
    els.startStudyBtn.disabled = count === 0;
    renderStudyDirectionButtons();
  }

  function renderStudyDirectionButtons() {
    const options = [
      { id: 'front', label: t('directionFrontBack') },
      { id: 'back', label: t('directionBackFront') },
      { id: 'mixed', label: t('dirMixed') }
    ];
    els.studyDirection.innerHTML = options.map(function (option) {
      return '<button class="segmented__btn' + (ui.studySettings.direction === option.id ? ' is-active' : '') + '" type="button" data-study-direction="' + option.id + '">' + escape(option.label) + '</button>';
    }).join('');
  }

  function adjustGoal(delta) {
    ui.studySettings.goal = KK.clamp((ui.studySettings.goal || 3) + delta, 1, 10);
    if (els.studyGoalValue) els.studyGoalValue.textContent = String(ui.studySettings.goal);
  }

  function startStudy() {
    const deck = deckById(ui.studyDeckId);
    if (!deck) return;
    const cards = (deck.cards || []).filter(function (card) {
      return String(card.front || '').trim() && String(card.back || '').trim();
    });
    if (!cards.length) {
      UI.toast(t('studyDeckEmpty'), 'error');
      return;
    }
    const cardsById = {};
    cards.forEach(function (card) { cardsById[card.id] = card; });
    const ids = cards.map(function (card) { return card.id; });
    ui.studyFinishStats = null;
    ui.study = {
      deckId: deck.id,
      deckName: deck.name,
      goal: KK.clamp(ui.studySettings.goal || 3, 1, 10),
      direction: ui.studySettings.direction || 'front',
      shuffle: !!ui.studySettings.shuffle,
      total: cards.length,
      cardsById: cardsById,
      queue: ui.studySettings.shuffle ? KK.shuffleArray(ids) : ids.slice(),
      streaks: {},
      mastered: [],
      currentId: null,
      currentDir: 'front',
      revealed: false,
      locked: false,
      answers: 0,
      correct: 0,
      wrong: 0,
      startedAt: Date.now(),
      active: true
    };
    cards.forEach(function (card) { ui.study.streaks[card.id] = 0; });
    nextStudyCard();
  }

  function nextStudyCard() {
    const study = ui.study;
    if (!study || !study.active) return;
    if (!study.queue.length) {
      const remaining = Object.keys(study.cardsById).filter(function (id) {
        return study.mastered.indexOf(id) === -1;
      });
      if (!remaining.length) {
        finishStudy();
        return;
      }
      study.queue = study.shuffle === false ? remaining : KK.shuffleArray(remaining);
    }
    const id = study.queue.shift();
    study.currentId = id;
    study.currentDir = study.direction === 'mixed'
      ? (Math.random() < 0.5 ? 'front' : 'back')
      : study.direction;
    study.revealed = false;
    study.locked = false;
    renderStudySession();
  }

  function renderStudySession() {
    const study = ui.study;
    if (!study || !study.active) return;
    const card = study.cardsById[study.currentId];
    if (!card) return;

    els.studySetup.hidden = true;
    els.studyFinish.hidden = true;
    els.studySession.hidden = false;

    const frontSide = study.currentDir !== 'back';
    const promptText = frontSide ? card.front : card.back;
    const answerText = frontSide ? card.back : card.front;
    const streak = study.streaks[study.currentId] || 0;
    const mastered = study.mastered.length;

    els.studyProgressBar.style.width = (mastered / study.total * 100) + '%';
    els.studyProgressText.textContent = t('studyProgress', { mastered: mastered, total: study.total });
    els.studyCardCounter.textContent = t('studyRemaining', { n: study.total - mastered });
    els.studyStreakPill.textContent = t('studyStreak', { n: streak, goal: study.goal });
    els.studyFrontLang.textContent = frontSide ? t('question') : t('answer');
    els.studyFrontText.textContent = promptText;
    els.studyBackLang.textContent = frontSide ? t('answer') : t('question');
    els.studyBackText.textContent = answerText;
    els.studyAnswerDivider.hidden = !study.revealed;
    els.studyAnswerBlock.hidden = !study.revealed;
    els.studyRevealBtn.hidden = study.revealed;
    els.studyGradeActions.hidden = !study.revealed;
    els.flashcard.classList.remove('is-right', 'is-wrong');

    let dots = '';
    for (let i = 0; i < study.goal; i += 1) {
      dots += '<span class="streak-dot' + (i < streak ? ' is-filled' : '') + '"></span>';
    }
    els.studyStreakDots.innerHTML = dots;
  }

  function revealStudyAnswer() {
    if (!ui.study || !ui.study.active || ui.study.revealed || ui.study.locked) return;
    ui.study.revealed = true;
    renderStudySession();
    if (els.studyRightBtn && !els.studyRightBtn.hidden) {
      try { els.studyRightBtn.focus(); } catch (_) {}
    }
  }

  function gradeStudy(known) {
    const study = ui.study;
    if (!study || !study.active || !study.revealed || study.locked) return;
    study.locked = true;
    const id = study.currentId;
    recordReview();
    els.flashcard.classList.add(known ? 'is-right' : 'is-wrong');
    els.studyWrongBtn.disabled = true;
    els.studyRightBtn.disabled = true;
    setTimeout(function () {
      if (ui.study !== study || !study.active) return;
      study.answers += 1;
      const currentStreak = study.streaks[id] || 0;
      if (known) {
        study.correct += 1;
        const nextStreak = currentStreak + 1;
        study.streaks[id] = nextStreak;
        if (nextStreak >= study.goal) {
          if (study.mastered.indexOf(id) === -1) study.mastered.push(id);
        } else {
          study.queue.push(id);
        }
      } else {
        study.wrong += 1;
        study.streaks[id] = 0;
        study.queue.push(id);
      }
      els.studyWrongBtn.disabled = false;
      els.studyRightBtn.disabled = false;
      if (study.mastered.length >= study.total) finishStudy();
      else nextStudyCard();
    }, 240);
  }

  function finishStudy() {
    const study = ui.study;
    if (!study) return;
    study.active = false;
    const stats = {
      cards: study.total,
      answers: study.answers,
      correct: study.correct,
      wrong: study.wrong,
      time: Date.now() - study.startedAt,
      goal: study.goal,
      deckId: study.deckId
    };
    const deck = deckById(study.deckId);
    if (deck) {
      deck.progress = { mastered: study.total, total: study.total, date: Date.now() };
      saveState();
    }
    ui.study = null;
    ui.studyFinishStats = stats;
    renderStudy();
  }

  function renderStudyFinish() {
    const stats = ui.studyFinishStats;
    if (!stats) return;
    els.studyFinishText.textContent = t('studyFinishText', { goal: stats.goal });
    els.finishCards.textContent = String(stats.cards);
    els.finishAnswers.textContent = String(stats.answers);
    els.finishTime.textContent = KK.formatDuration(stats.time);
  }

  async function handleStudyBack() {
    if (ui.study && ui.study.active) {
      const ok = await UI.confirm({
        title: t('studyExitTitle'),
        message: t('studyExitText'),
        confirmText: t('leave'),
        cancelText: t('stay'),
        danger: true
      });
      if (!ok) return false;
    }
    resetStudy();
    showView('library');
    return true;
  }

  /* ======================================================================
     Test
     ====================================================================== */
  function showTestSetup() {
    resetTest();
    // Ohne Vorauswahl sind alle Pakete mit Karten aktiv - so kann man nach
    // dem Oeffnen direkt auf "Test starten" tippen.
    const existing = ui.testSettings.selected.filter(function (id) { return !!deckById(id); });
    const withCards = state.decks.filter(function (deck) { return cardCount(deck) > 0; });
    ui.testSettings.selected = existing.length
      ? existing
      : withCards.map(function (deck) { return deck.id; });
    if (ui.view !== 'test') showView('test');
    else renderTest();
  }

  function openTestWithDeck(id) {
    const deck = deckById(id);
    if (!deck || !cardCount(deck)) {
      UI.toast(t('studyDeckEmpty'), 'error');
      return;
    }
    ui.testSettings.selected = [id];
    if (isQuizDeck(deck)) ui.testSettings.mode = 'quiz';
    resetTest();
    showView('test');
  }

  function renderTest() {
    if (ui.test && ui.test.active) {
      els.testSetup.hidden = true;
      els.testResult.hidden = true;
      els.testSession.hidden = false;
      renderTestSession();
    } else if (ui.testResult) {
      els.testSetup.hidden = true;
      els.testSession.hidden = true;
      els.testResult.hidden = false;
      renderTestResult();
    } else {
      els.testSession.hidden = true;
      els.testResult.hidden = true;
      els.testSetup.hidden = false;
      renderTestSetup();
    }
  }

  function renderTestSetup() {
    ui.testSettings.selected = ui.testSettings.selected.filter(function (id) {
      const deck = deckById(id);
      return deck && cardCount(deck) > 0;
    });
    els.testCount.value = ui.testSettings.count || 'all';
    renderTestDeckList();
    renderTestDirectionButtons();
    renderTestModeList();
    els.testMaxPointsCard.hidden = ui.testSettings.mode !== 'points';
    els.testMaxPointsValue.textContent = String(ui.testSettings.maxPoints || 3);
    els.testEliminateCard.hidden = ui.testSettings.mode !== 'points';
    els.testEliminateToggle.checked = !!ui.testSettings.eliminate;
    els.testMinPointsCard.hidden = ui.testSettings.mode !== 'points' || !ui.testSettings.eliminate;
    els.testMinPointsValue.textContent = formatPoints(ui.testSettings.minPoints || -3);
    els.testGoalCard.hidden = ui.testSettings.mode !== 'self';
    els.testGoalValue.textContent = String(ui.testSettings.goal || 3);
    els.testCountCard.hidden = ui.testSettings.mode === 'self';

    const selectedDecks = ui.testSettings.selected.map(deckById).filter(Boolean);
    const selectedCards = selectedDecks.reduce(function (sum, deck) { return sum + cardCount(deck); }, 0);
    if (selectedDecks.length) {
      els.testSelectionMeta.textContent = t('testSelected', { decks: unitsLabel(selectedDecks.length), cards: cardsLabel(selectedCards) });
    } else {
      els.testSelectionMeta.textContent = t('testSelectHint');
    }
    els.startTestBtn.disabled = selectedCards === 0;

    const allWithCards = state.decks.filter(function (deck) { return cardCount(deck) > 0; });
    const allSelected = allWithCards.length > 0 && allWithCards.every(function (deck) {
      return ui.testSettings.selected.indexOf(deck.id) !== -1;
    });
    const selectAllBtn = $('[data-lubi-action="test-select-all"]');
    if (selectAllBtn) selectAllBtn.textContent = allSelected ? t('deselectAll') : t('selectAll');
  }

  function renderTestDeckList() {
    if (!state.decks.length) {
      els.testDeckList.innerHTML = '<div class="test-empty"><strong>' + escape(t('testNoDecksTitle')) + '</strong><br>' + escape(t('testNoDecksText')) + '<br><button class="btn btn--primary btn--sm" type="button" data-lubi-action="new-deck" style="margin-top:14px">' + escape(t('newDeck')) + '</button></div>';
      return;
    }
    els.testDeckList.innerHTML = state.decks.map(function (deck, index) {
      const count = cardCount(deck);
      const selected = ui.testSettings.selected.indexOf(deck.id) !== -1;
      const color = DECK_COLORS[index % DECK_COLORS.length];
      return [
        '<label class="deck-check' + (selected ? ' is-selected' : '') + '" style="--deck-color:' + color + '">',
        '  <input type="checkbox" data-lubi-deck-id="' + deck.id + '"' + (selected ? ' checked' : '') + (count ? '' : ' disabled') + '>',
        '  <span class="deck-check__dot"></span>',
        '  <span class="deck-check__body">',
        '    <span class="deck-check__name">' + escape(deck.name) + '</span>',
        '    <span class="deck-check__meta">' + escape(cardsLabel(count)) + '</span>',
        '  </span>',
        '</label>'
      ].join('');
    }).join('');
  }

  function renderTestDirectionButtons() {
    const options = [
      { id: 'front', label: t('directionFrontBack') },
      { id: 'back', label: t('directionBackFront') },
      { id: 'mixed', label: t('dirMixed') }
    ];
    els.testDirection.innerHTML = options.map(function (option) {
      return '<button class="segmented__btn' + (ui.testSettings.direction === option.id ? ' is-active' : '') + '" type="button" data-test-direction="' + option.id + '">' + escape(option.label) + '</button>';
    }).join('');
  }

  function renderTestModeList() {
    const modes = [
      { id: 'type', name: t('testModeType'), desc: t('testModeTypeDesc') },
      { id: 'quiz', name: t('testModeQuiz'), desc: t('testModeQuizDesc') },
      { id: 'self', name: t('testModeSelf'), desc: t('testModeSelfDesc') },
      { id: 'points', name: t('testModePoints'), desc: t('testModePointsDesc') }
    ];
    els.testModeList.innerHTML = modes.map(function (mode) {
      const active = (ui.testSettings.mode || 'type') === mode.id;
      return [
        '<button class="mode-option' + (active ? ' is-active' : '') + '" type="button" role="radio" aria-checked="' + (active ? 'true' : 'false') + '" data-test-mode="' + mode.id + '">',
        '  <span class="mode-option__name">' + escape(mode.name) + '</span>',
        '  <span class="mode-option__desc">' + escape(mode.desc) + '</span>',
        '</button>'
      ].join('');
    }).join('');
  }

  function adjustTestMaxPoints(delta) {
    ui.testSettings.maxPoints = KK.clamp((ui.testSettings.maxPoints || 3) + delta, 1, 10);
    if (els.testMaxPointsValue) els.testMaxPointsValue.textContent = String(ui.testSettings.maxPoints);
  }

  function adjustTestGoal(delta) {
    ui.testSettings.goal = KK.clamp((ui.testSettings.goal || 3) + delta, 1, 10);
    if (els.testGoalValue) els.testGoalValue.textContent = String(ui.testSettings.goal);
  }

  function adjustTestMinPoints(delta) {
    ui.testSettings.minPoints = KK.clamp((ui.testSettings.minPoints || -3) + delta, -10, -1);
    if (els.testMinPointsValue) els.testMinPointsValue.textContent = formatPoints(ui.testSettings.minPoints);
  }

  function handleDeckCheckChange(event) {
    const input = event.target.closest('input[data-lubi-deck-id]');
    if (!input) return;
    const id = input.getAttribute('data-lubi-deck-id');
    if (input.checked) {
      if (ui.testSettings.selected.indexOf(id) === -1) ui.testSettings.selected.push(id);
    } else {
      ui.testSettings.selected = ui.testSettings.selected.filter(function (item) { return item !== id; });
    }
    renderTestSetup();
  }

  function toggleSelectAllDecks() {
    const allWithCards = state.decks.filter(function (deck) { return cardCount(deck) > 0; });
    const allSelected = allWithCards.length > 0 && allWithCards.every(function (deck) {
      return ui.testSettings.selected.indexOf(deck.id) !== -1;
    });
    ui.testSettings.selected = allSelected ? [] : allWithCards.map(function (deck) { return deck.id; });
    renderTestSetup();
  }

  function startTest() {
    const selectedDecks = ui.testSettings.selected.map(deckById).filter(Boolean);
    const cards = [];
    selectedDecks.forEach(function (deck) {
      (deck.cards || []).forEach(function (card) {
        if (String(card.front || '').trim() && String(card.back || '').trim()) {
          cards.push({ deck: deck, card: card });
        }
      });
    });
    if (!cards.length) {
      UI.toast(t('testSelectHint'), 'error');
      return;
    }
    let pool = KK.shuffleArray(cards);
    const mode = ui.testSettings.mode || 'type';
    // Selbst pruefen laeuft wie der Lernmodus ueber alle Karten; die
    // einzige Zahl, die zaehlt, ist die Serie (nicht die Gesamtzahl).
    if (mode !== 'self' && ui.testSettings.count !== 'all') {
      const limit = parseInt(ui.testSettings.count, 10);
      if (limit > 0) pool = pool.slice(0, limit);
    }
    const questions = pool.map(function (entry) {
      const direction = mode === 'quiz' ? 'front' : (ui.testSettings.direction === 'mixed'
        ? (Math.random() < 0.5 ? 'front' : 'back')
        : ui.testSettings.direction);
      const frontSide = direction !== 'back';
      const question = {
        deckId: entry.deck.id,
        deckName: entry.deck.name,
        cardId: entry.card.id,
        front: entry.card.front,
        back: entry.card.back,
        direction: direction,
        prompt: frontSide ? entry.card.front : entry.card.back,
        answer: frontSide ? entry.card.back : entry.card.front
      };
      if (entry.card.type === 'quiz_card' && Array.isArray(entry.card.options) && entry.card.options.length >= 2) {
        const correctIndex = Math.max(0, Math.min(entry.card.options.length - 1, Number(entry.card.correctIndex) || 0));
        question.options = entry.card.options.slice();
        question.correctIndex = correctIndex;
        question.prompt = entry.card.front;
        question.answer = entry.card.options[correctIndex];
      }
      return question;
    });
    if (mode === 'quiz') buildQuizOptions(questions);
    ui.testResult = null;
    ui.test = createTestSession(mode, createTestSettings(ui.testSettings), questions);
    renderTest();
  }

  // Baut für jede Frage drei Antwortoptionen (A/B/C). Eigene Antworten aus
  // dem Quiz-JSON bleiben erhalten; fehlende Optionen kommen aus anderen Karten.
  function buildQuizOptions(questions) {
    const pool = [];
    questions.forEach(function (question) {
      const answer = String(question.answer || '').trim();
      if (answer && pool.indexOf(answer) === -1) pool.push(answer);
    });
    questions.forEach(function (question) {
      const answer = String(question.answer || '').trim();
      if (Array.isArray(question.options) && question.options.length >= 2) {
        question.options = question.options.map(function (option) { return String(option || '').trim(); });
        if (typeof question.correctIndex !== 'number' || question.correctIndex < 0 || question.correctIndex >= question.options.length) {
          question.correctIndex = Math.max(0, question.options.indexOf(answer));
        }
        return;
      }
      const distractors = KK.shuffleArray(pool.filter(function (item) { return item !== answer; })).slice(0, 2);
      question.options = KK.shuffleArray([answer].concat(distractors));
      question.correctIndex = question.options.indexOf(answer);
      if (question.correctIndex < 0) question.correctIndex = 0;
    });
  }

  function createTestSettings(source) {
    return {
      goal: KK.clamp(source.goal || 3, 1, 10),
      maxPoints: KK.clamp(source.maxPoints || 3, 1, 10),
      eliminate: !!source.eliminate,
      minPoints: KK.clamp(source.minPoints || -3, -10, -1)
    };
  }

  function createTestSession(mode, settings, questions) {
    const queueMode = mode === 'points' || mode === 'self';
    const eliminate = mode === 'points' && !!settings.eliminate;
    return {
      mode: mode,
      goal: settings.goal || 3,
      maxPoints: settings.maxPoints || 3,
      eliminate: eliminate,
      minPoints: KK.clamp(settings.minPoints || -3, -10, -1),
      questions: questions,
      queue: queueMode ? questions.map(function (_, index) { return index; }) : [],
      index: 0,
      answers: [],
      submitted: false,
      revealed: false,
      currentAnswer: '',
      points: {},
      streaks: {},
      eliminated: {},
      masteredCount: 0,
      eliminatedCount: 0,
      startedAt: Date.now(),
      active: true
    };
  }

  function currentTestQuestion() {
    const test = ui.test;
    if (!test) return null;
    if (test.mode === 'points' || test.mode === 'self') {
      const index = test.queue[0];
      return typeof index === 'number' ? test.questions[index] : null;
    }
    return test.questions[test.index] || null;
  }

  function testQuestionKey(question) {
    return question.deckId + '|' + question.cardId + '|' + question.direction;
  }

  function formatPoints(value) {
    return String(value).replace('-', '−');
  }

  function renderTestSession() {
    const test = ui.test;
    if (!test || !test.active) return;
    if (test.mode === 'quiz') {
      renderQuizSession();
      return;
    }
    const isPoints = test.mode === 'points';
    const isSelf = test.mode === 'self' || isPoints;
    const queueMode = isPoints || test.mode === 'self';
    const graded = test.submitted ? test.answers[test.answers.length - 1] : null;
    // Bei Punkte/Selbst-pruefen steht nach der Bewertung schon die naechste Karte
    // vorne. Deshalb im Feedback immer die gerade bewertete Frage zeigen.
    const question = graded ? graded.question : currentTestQuestion();
    if (!question) return;

    els.testSetup.hidden = true;
    els.testResult.hidden = true;
    els.testSession.hidden = false;

    const done = queueMode ? test.masteredCount + test.eliminatedCount : test.index;
    const progress = (done / test.questions.length) * 100;
    els.testProgressBar.style.width = progress + '%';
    if (queueMode) {
      if (isPoints && test.eliminate) {
        els.testProgressText.textContent = t('testPointsProgressEliminated', {
          done: done,
          total: test.questions.length,
          eliminated: test.eliminatedCount
        });
      } else {
        els.testProgressText.textContent = t('testPointsProgress', { done: done, total: test.questions.length });
      }
    } else {
      els.testQuestionCounter.hidden = queueMode;
      els.testProgressText.textContent = t('testQuestionCounter', { current: test.index + 1, total: test.questions.length });
    }

    if (isPoints) {
      const pointsNow = graded ? graded.pointsAfter : (test.points[test.queue[0]] || 0);
      els.testPointsBadge.textContent = t('testPointsBadge', { points: formatPoints(pointsNow), max: test.maxPoints });
    } else if (test.mode === 'self') {
      const streakNow = graded ? graded.streakAfter : (test.streaks[test.queue[0]] || 0);
      els.testPointsBadge.textContent = t('studyStreak', { n: streakNow, goal: test.goal });
    }
    els.testPointsBadge.hidden = !isSelf;

    els.testDeckBadge.textContent = question.deckName;
    els.testQuestionCounter.hidden = queueMode;
    els.testQuestionCounter.textContent = t('testQuestionCounter', { current: test.index + 1, total: test.questions.length });
    els.testPromptLang.textContent = t('question');
    els.testPromptText.textContent = question.prompt;
    els.testInstruction.textContent = isSelf ? t('testSelfInstruction') : t('testInstruction');

    const showForm = test.mode === 'type' && !test.submitted;
    els.testAnswerInput.value = test.currentAnswer || '';
    els.testAnswerInput.disabled = false;
    els.testAnswerForm.hidden = !showForm;
    els.testBeforeSubmit.hidden = !showForm;

    els.testSelf.hidden = !isSelf || test.submitted;
    els.testQuiz.hidden = true;
    els.testRevealBox.hidden = !isSelf || !test.revealed;
    els.testRevealText.textContent = question.answer;
    els.testRevealBtn.hidden = !isSelf || test.revealed;
    els.testGradeActions.hidden = !isSelf || !test.revealed;

    els.testFeedback.hidden = !test.submitted;
    els.testFeedback.innerHTML = '';

    if (showForm) {
      els.testAnswerInput.focus();
    }

    if (test.submitted) {
      const answer = graded;
      els.testFeedback.className = 'feedback ' + (answer.correct ? 'feedback--correct' : 'feedback--wrong');
      const title = answer.correct ? t('testCorrect') : t('testWrong');
      const answerText = '<div class="feedback__answer">' + escape(t('testCorrectAnswer')) + ': <strong>' + escape(question.answer) + '</strong></div>';
      let pointsText = '';
      if (isPoints) {
        const delta = answer.delta > 0 ? t('testPointPlus') : t('testPointMinus');
        pointsText = '<div class="feedback__points">' + escape(delta) +
          (answer.mastered ? ' · ' + escape(t('testMastered')) : '') +
          (answer.eliminated ? ' · ' + escape(t('testEliminated')) : '') + '</div>';
      } else if (test.mode === 'self') {
        pointsText = '<div class="feedback__points">' + escape(t('studyStreak', { n: answer.streakAfter, goal: test.goal })) +
          (answer.mastered ? ' · ' + escape(t('testMastered')) : '') + '</div>';
      }
      const last = queueMode ? test.queue.length === 0 : test.index >= test.questions.length - 1;
      els.testFeedback.innerHTML = [
        '<div class="feedback__title">' + escape(title) + '</div>',
        answerText,
        pointsText,
        '<div class="feedback__actions">',
        '  <button class="btn btn--primary btn--sm" type="button" data-lubi-action="test-next">' + escape(last ? t('showResult') : t('nextQuestion')) + '</button>',
        '</div>'
      ].join('');
      const nextBtn = els.testFeedback.querySelector('[data-lubi-action="test-next"]');
      if (nextBtn) {
        setTimeout(function () { try { nextBtn.focus(); } catch (_) {} }, 30);
      }
    }
  }

  function renderQuizSession() {
    const test = ui.test;
    if (!test || !test.active) return;
    const question = test.questions[test.index];
    if (!question) return;

    els.testSetup.hidden = true;
    els.testResult.hidden = true;
    els.testSession.hidden = false;

    const progress = ((test.index) / test.questions.length) * 100;
    els.testProgressBar.style.width = progress + '%';
    els.testProgressText.textContent = t('testQuestionCounter', {
      current: test.index + 1,
      total: test.questions.length
    });
    els.testQuestionCounter.hidden = true;
    els.testPointsBadge.hidden = true;
    els.testDeckBadge.textContent = question.deckName;
    els.testPromptLang.textContent = t('question');
    els.testPromptText.textContent = question.prompt;
    els.testInstruction.textContent = t('testQuizInstruction');

    els.testSelf.hidden = true;
    els.testAnswerForm.hidden = true;
    els.testBeforeSubmit.hidden = true;
    els.testFeedback.hidden = true;
    els.testFeedback.innerHTML = '';
    els.testQuiz.hidden = false;

    els.testQuizOptions.innerHTML = (question.options || []).map(function (option, index) {
      return [
        '<button class="quiz-option" type="button" data-quiz-index="' + index + '">',
        '  <span class="quiz-option__key">' + String.fromCharCode(65 + index) + '</span>',
        '  <span class="quiz-option__text">' + escape(option) + '</span>',
        '</button>'
      ].join('');
    }).join('');
  }

  function answerQuiz(optionIndex) {
    const test = ui.test;
    if (!test || !test.active || test.mode !== 'quiz') return;
    const question = test.questions[test.index];
    if (!question) return;
    const chosen = (question.options || [])[optionIndex];
    if (typeof chosen !== 'string') return;
    const correct = typeof question.correctIndex === 'number'
      ? optionIndex === question.correctIndex
      : chosen === question.answer;
    test.answers.push({
      question: question,
      userAnswer: chosen,
      skipped: false,
      correct: correct
    });
    if (test.index >= test.questions.length - 1) {
      finishTest();
      return;
    }
    test.index += 1;
    renderTestSession();
  }

  function revealTestAnswer() {
    const test = ui.test;
    if (!test || !test.active || test.submitted || test.mode === 'type' || test.revealed) return;
    test.revealed = true;
    renderTestSession();
    setTimeout(function () { try { els.testRightBtn.focus(); } catch (_) {} }, 30);
  }

  function gradeSelfTest(correct) {
    const test = ui.test;
    if (!test || !test.active || test.submitted) return;
    const question = currentTestQuestion();
    if (!question) return;
    const answer = {
      question: question,
      userAnswer: '',
      skipped: false,
      correct: !!correct,
      self: true
    };
    if (test.mode === 'points') {
      const index = test.queue[0];
      const delta = correct ? 1 : -1;
      const after = (test.points[index] || 0) + delta;
      test.points[index] = after;
      answer.delta = delta;
      answer.pointsAfter = after;
      answer.mastered = after >= test.maxPoints;
      answer.eliminated = !!test.eliminate && after <= test.minPoints;
      test.queue.shift();
      if (answer.mastered) test.masteredCount += 1;
      else if (answer.eliminated) {
        test.eliminatedCount += 1;
        test.eliminated[index] = true;
      } else test.queue.push(index);
    } else if (test.mode === 'self') {
      const index = test.queue[0];
      const streak = correct ? (test.streaks[index] || 0) + 1 : 0;
      test.streaks[index] = streak;
      answer.streakAfter = streak;
      answer.mastered = streak >= test.goal;
      test.queue.shift();
      if (answer.mastered) test.masteredCount += 1;
      else test.queue.push(index);
    }
    test.revealed = true;
    test.answers.push(answer);
    test.submitted = true;
    renderTestSession();
  }

  function submitTestAnswer(value, skipped) {
    const test = ui.test;
    const question = currentTestQuestion();
    if (!test || !test.active || !question || test.submitted || test.mode !== 'type') return;
    const trimmed = String(value || '').trim();
    if (!skipped && !trimmed) {
      UI.toast(t('testAnswerEmpty'), 'error');
      els.testAnswerInput.focus();
      return;
    }
    test.currentAnswer = trimmed;
    const correct = !skipped && KK.isAnswerCorrect(trimmed, question.answer);
    recordReview();
    test.answers.push({
      question: question,
      userAnswer: trimmed,
      skipped: !!skipped,
      correct: correct
    });
    test.submitted = true;
    renderTestSession();
  }

  function nextTestQuestion() {
    const test = ui.test;
    if (!test || !test.submitted) return;
    if (test.mode === 'points' || test.mode === 'self') {
      if (!test.queue.length) {
        finishTest();
        return;
      }
      test.submitted = false;
      test.revealed = false;
      test.currentAnswer = '';
      renderTestSession();
      return;
    }
    if (test.index >= test.questions.length - 1) {
      finishTest();
      return;
    }
    test.index += 1;
    test.submitted = false;
    test.revealed = false;
    test.currentAnswer = '';
    renderTestSession();
  }

  function finishTest() {
    const test = ui.test;
    if (!test) return;
    test.active = false;
    const correct = test.answers.filter(function (answer) { return answer.correct; }).length;
    const total = test.questions.length;
    const attempts = test.answers.length;
    const eliminated = Object.keys(test.eliminated || {}).map(function (index) {
      return test.questions[parseInt(index, 10)];
    }).filter(Boolean);
    ui.testResult = {
      mode: test.mode || 'type',
      goal: test.goal || 3,
      maxPoints: test.maxPoints || 3,
      minPoints: test.minPoints || -3,
      eliminate: !!test.eliminate,
      eliminated: eliminated,
      answers: test.answers,
      correct: correct,
      total: total,
      attempts: attempts,
      score: attempts ? Math.round((correct / attempts) * 100) : 0,
      startedAt: test.startedAt
    };
    ui.test = null;
    renderTest();
  }

  function renderTestResult() {
    const result = ui.testResult;
    if (!result) return;
    els.testSetup.hidden = true;
    els.testSession.hidden = true;
    els.testResult.hidden = false;
    els.scoreRing.style.setProperty('--score', result.score);
    els.scoreValue.innerHTML = result.mode === 'quiz'
      ? result.correct + '<span>/' + result.total + '</span>'
      : result.score + '<span>%</span>';
    if (result.score === 100) els.resultTitle.textContent = t('resultPerfect');
    else if (result.score >= 70) els.resultTitle.textContent = t('resultGreat');
    else els.resultTitle.textContent = t('resultKeep');
    if (result.mode === 'points' || result.mode === 'self') {
      els.resultText.textContent = t('resultPoints', {
        cards: result.total,
        attempts: result.attempts,
        correct: result.correct,
        wrong: result.attempts - result.correct
      });
    } else {
      els.resultText.textContent = t('resultScore', { correct: result.correct, total: result.total });
    }

    const eliminated = Array.isArray(result.eliminated) ? result.eliminated : [];
    els.resultEliminated.hidden = eliminated.length === 0;
    els.resultEliminated.textContent = eliminated.length ? t('resultEliminated', { count: eliminated.length }) : '';
    els.retryEliminatedBtn.hidden = eliminated.length === 0;
    els.downloadLessonBtn.hidden = eliminated.length === 0;

    const wrong = result.mode === 'quiz' ? [] : uniqueWrongAnswers(result.answers);
    els.retryMistakesBtn.hidden = wrong.length === 0;
    els.resultReview.hidden = wrong.length === 0;
    if (wrong.length) {
      els.reviewList.innerHTML = wrong.map(function (question) {
        return [
          '<div class="review-row">',
          '  <div><div class="review-row__label">' + escape(t('question')) + '</div><div class="review-row__value">' + escape(question.prompt) + '</div></div>',
          '  <div><div class="review-row__label">' + escape(t('testCorrectAnswer')) + '</div><div class="review-row__value review-row__value--right">' + escape(question.answer) + '</div></div>',
          '</div>'
        ].join('');
      }).join('');
    }
  }

  function uniqueWrongAnswers(answers) {
    const seen = {};
    const wrong = [];
    answers.forEach(function (answer) {
      if (answer.correct) return;
      const key = testQuestionKey(answer.question);
      if (seen[key]) return;
      seen[key] = true;
      wrong.push(answer.question);
    });
    return wrong;
  }

  function retryMistakes() {
    const result = ui.testResult;
    if (!result) return;
    const wrong = uniqueWrongAnswers(result.answers);
    if (!wrong.length) return;
    ui.testResult = null;
    const mode = result.mode || 'type';
    ui.test = createTestSession(mode, {
      goal: result.goal || 3,
      maxPoints: result.maxPoints || 3,
      minPoints: result.minPoints || -3,
      eliminate: false
    }, wrong);
    renderTest();
  }

  function retryEliminated() {
    const result = ui.testResult;
    if (!result) return;
    const eliminated = Array.isArray(result.eliminated) ? result.eliminated : [];
    if (!eliminated.length) return;
    ui.testResult = null;
    ui.test = createTestSession('points', {
      goal: result.goal || 3,
      maxPoints: result.maxPoints || 3,
      minPoints: result.minPoints || -3,
      eliminate: false
    }, eliminated.slice());
    renderTest();
  }

  function buildEliminatedLesson(questions) {
    const seen = {};
    const cards = [];
    questions.forEach(function (question) {
      const key = testQuestionKey(question);
      if (seen[key]) return;
      seen[key] = true;
      cards.push({
        id: KK.uid('card'),
        type: 'normal_card',
        front: question.front,
        back: question.back
      });
    });
    const sourceDeck = questions.length ? deckById(questions[0].deckId) : null;
    return {
      id: KK.uid('deck'),
      name: t('eliminatedLessonName'),
      description: t('eliminatedLessonDesc'),
      langFront: (sourceDeck && sourceDeck.langFront) || 'de',
      langBack: (sourceDeck && sourceDeck.langBack) || 'en',
      cards: cards,
      createdAt: Date.now(),
      progress: null
    };
  }

  async function downloadEliminatedLesson() {
    const result = ui.testResult;
    if (!result) return;
    const eliminated = Array.isArray(result.eliminated) ? result.eliminated : [];
    if (!eliminated.length) return;
    const deck = buildEliminatedLesson(eliminated);
    UI.setButtonLoading(els.downloadLessonBtn, true, t('download'));
    try {
      const bytes = await LUB.encryptLub([deck], { password: '' });
      UI.downloadBlob(new Blob([bytes], { type: 'application/octet-stream' }), 'lubi-lektion-eliminierte-' + KK.dateKey(new Date()) + '.lub');
      UI.toast(t('lessonExported'));
    } catch (err) {
      UI.toast(t('exportFailed'), 'error');
    } finally {
      UI.setButtonLoading(els.downloadLessonBtn, false);
    }
  }

  async function downloadAllLessonsLub() {
    const decks = (state.decks || []).filter(function (deck) {
      return deck && Array.isArray(deck.cards) && deck.cards.length > 0;
    });
    if (!decks.length) {
      UI.toast(t('noDecksYet'), 'error');
      return;
    }
    try {
      const bytes = await LUB.encryptLub(decks, { password: '' });
      UI.downloadBlob(new Blob([bytes], { type: 'application/octet-stream' }), 'lubi-lektionen-' + KK.dateKey(new Date()) + '.lub');
      UI.toast(t('allLubExported'));
    } catch (err) {
      UI.toast(t('exportFailed'), 'error');
    }
  }

  async function handleTestBack() {
    if (ui.test && ui.test.active) {
      const ok = await UI.confirm({
        title: t('testExitTitle'),
        message: t('testExitText'),
        confirmText: t('leave'),
        cancelText: t('stay'),
        danger: true
      });
      if (!ok) return false;
    }
    resetTest();
    showView('library');
    return true;
  }

  /* ======================================================================
     Import
     ====================================================================== */
  function openImportModal() {
    UI.closeModal('aiModal');
    UI.closeModal('exportModal');
    ui.importData = resetImportData();
    els.importFileInput.value = '';
    els.importPasteArea.value = '';
    els.importPreview.innerHTML = '';
    els.importSummary.textContent = '';
    els.importConfirmBtn.disabled = true;
    switchImportTab('file');
    UI.openModal('importModal');
  }

  function switchImportTab(tab) {
    $$('[data-lubi-import-tab]').forEach(function (button) {
      button.classList.toggle('is-active', button.getAttribute('data-lubi-import-tab') === tab);
    });
    els.importFilePane.hidden = tab !== 'file';
    els.importPastePane.hidden = tab !== 'paste';
  }

  function bindImportEvents() {
    $$('[data-lubi-import-tab]').forEach(function (button) {
      button.addEventListener('click', function () {
        switchImportTab(button.getAttribute('data-lubi-import-tab'));
      });
    });
    els.importFileInput.addEventListener('change', function () {
      if (els.importFileInput.files && els.importFileInput.files.length) {
        handleImportFiles(els.importFileInput.files);
      }
    });
    ['dragenter', 'dragover'].forEach(function (type) {
      els.dropzone.addEventListener(type, function (event) {
        event.preventDefault();
        els.dropzone.classList.add('is-dragging');
      });
    });
    ['dragleave', 'drop'].forEach(function (type) {
      els.dropzone.addEventListener(type, function (event) {
        event.preventDefault();
        els.dropzone.classList.remove('is-dragging');
      });
    });
    els.dropzone.addEventListener('drop', function (event) {
      const files = event.dataTransfer && event.dataTransfer.files;
      if (files && files.length) handleImportFiles(files);
    });
    $('#previewPasteBtn').addEventListener('click', previewPaste);
    els.importConfirmBtn.addEventListener('click', importConfirmed);
    els.importPreview.addEventListener('click', function (event) {
      if (event.target.closest('[data-import-unlock]')) unlockImport();
    });
  }

  function readFileBuffer(file) {
    if (file && typeof file.arrayBuffer === 'function') return file.arrayBuffer();
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = reject;
      reader.readAsArrayBuffer(file);
    });
  }

  function fileExtension(name) {
    const match = /\.([a-z0-9]+)$/i.exec(String(name || ''));
    return match ? match[1].toLowerCase() : '';
  }

  function addImportedDecks(data, decks, fileName) {
    if (!decks || !decks.length) throw makeCodeError('NO_CARDS');
    const cards = decks.reduce(function (sum, deck) { return sum + deck.cards.length; }, 0);
    data.decks = data.decks.concat(decks);
    data.files.push({ name: fileName, decks: decks.length, cards: cards });
  }

  async function importBuffer(data, buffer, fileName) {
    if (LUB.isLubBuffer(buffer)) {
      const info = LUB.inspectLub(buffer);
      if (info.passwordProtected) {
        data.locked.push({ buffer: buffer, fileName: fileName });
        return;
      }
      const payload = await LUB.decryptLub(buffer);
      addImportedDecks(data, KK.parseJsonToDecks(payload, KK.fileBaseName(fileName)), fileName);
      return;
    }
    if (fileExtension(fileName) === 'lub') throw makeCodeError('NOT_LUB');
    const text = new TextDecoder().decode(buffer);
    addImportedDecks(data, KK.parseJsonToDecks(text, KK.fileBaseName(fileName)), fileName);
  }

  async function importOneFile(file, data) {
    const fileName = file && file.name ? file.name : 'Datei';
    const ext = fileExtension(fileName);

    if (ext === 'zip') {
      let entries;
      try {
        const buffer = await readFileBuffer(file);
        if (!window.LUBZIP) throw makeCodeError('ZIP_INVALID');
        entries = await LUBZIP.read(buffer);
      } catch (err) {
        data.rejected.push({ name: fileName, reason: importErrorMessage(err) });
        return;
      }
      const allowed = entries.filter(function (entry) {
        const entryExt = fileExtension(entry.name);
        return entryExt === 'json' || entryExt === 'lub';
      });
      if (!allowed.length) {
        data.rejected.push({ name: fileName, reason: t('zipOnlyJsonLub') });
        return;
      }
      if (allowed.length < entries.length) {
        data.rejected.push({
          name: fileName,
          reason: t('zipOnlyJsonLub') + ' (' + (entries.length - allowed.length) + ' ' + t('fileNotAllowed') + ')'
        });
      }
      for (const entry of allowed) {
        try {
          await importBuffer(data, entry.data, entry.name);
        } catch (err) {
          data.rejected.push({ name: entry.name, reason: importErrorMessage(err) });
        }
      }
      return;
    }

    if (ext !== 'json' && ext !== 'lub') {
      data.rejected.push({ name: fileName, reason: t('fileNotAllowed') });
      return;
    }

    try {
      const buffer = await readFileBuffer(file);
      await importBuffer(data, buffer, fileName);
    } catch (err) {
      data.rejected.push({ name: fileName, reason: importErrorMessage(err) });
    }
  }

  async function handleImportFiles(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;

    ui.importData = resetImportData();
    els.importConfirmBtn.disabled = true;
    els.importSummary.textContent = '';
    els.importPreview.innerHTML = '<p class="preview-summary">' + escape(t('filesSelected')) + ': <strong>' +
      escape(files.map(function (file) { return file.name; }).join(', ')) + '</strong></p>';

    for (const file of files) {
      await importOneFile(file, ui.importData);
    }
    renderImportPreview();
  }

  function makeCodeError(code) {
    const err = new Error(code);
    err.code = code;
    return err;
  }

  function importErrorMessage(err) {
    const code = err && err.code;
    if (code === 'INVALID_JSON') return t('invalidJson');
    if (code === 'NO_CARDS' || code === 'EMPTY') return t('noCards');
    if (code === 'NOT_LUB' || code === 'INVALID_LUB') return t('notLub');
    if (code === 'WRONG_PASSWORD') return t('wrongPassword');
    if (code === 'PASSWORD_REQUIRED') return t('passwordRequired');
    if (code === 'ZIP_UNSUPPORTED') return t('zipUnsupported');
    if (code === 'ZIP_INVALID' || code === 'ZIP_TOO_BIG' || code === 'ZIP_TOO_MANY') return t('zipInvalid');
    return t('fileReadError');
  }

  function resetImportData() {
    return { decks: [], files: [], rejected: [], locked: [], error: '' };
  }

  function importFileRow(fileName, meta, variant) {
    return [
      '<div class="preview-deck' + (variant ? ' preview-deck--' + variant : '') + '">',
      '  <span class="preview-deck__icon">' + icon(variant === 'rejected' ? 'trash' : 'book') + '</span>',
      '  <div class="preview-deck__body">',
      '    <div class="preview-deck__name">' + escape(fileName) + '</div>',
      '    <div class="preview-deck__meta">' + escape(meta) + '</div>',
      '  </div>',
      '</div>'
    ].join('');
  }

  function renderImportPreview() {
    const data = ui.importData;
    const cards = data.decks.reduce(function (sum, deck) { return sum + deck.cards.length; }, 0);
    const parts = [];

    if (data.decks.length) {
      els.importConfirmBtn.disabled = false;
      els.importSummary.textContent = t('importSummary', { decks: decksLabel(data.decks.length), cards: cardsLabel(cards) });
      parts.push('<div class="success-box">' + escape(t('decksFound', { decks: decksLabel(data.decks.length), cards: cardsLabel(cards) })) + '</div>');
      parts.push('<div class="preview-list">');
      parts.push(data.files.map(function (file) {
        return importFileRow(file.name, decksLabel(file.decks) + ' · ' + cardsLabel(file.cards));
      }).join(''));
      data.locked.forEach(function (item) {
        parts.push(importFileRow(item.fileName, t('lockedFiles', { files: 1 })));
      });
      parts.push('</div>');
    } else if (!data.locked.length) {
      els.importConfirmBtn.disabled = true;
      els.importSummary.textContent = '';
      parts.push('<div class="error-box">' + escape(data.error || t('noValidFiles')) + '</div>');
    } else {
      els.importConfirmBtn.disabled = true;
      els.importSummary.textContent = '';
    }

    if (data.locked.length) {
      parts.push('<div class="success-box">' + escape(t('lockedFiles', { files: data.locked.length })) + '</div>');
      parts.push('<div class="password-row">');
      parts.push('  <input class="input" type="password" id="importPasswordInput" placeholder="' + escape(t('passwordLabel')) + '" autofocus>');
      parts.push('  <button class="btn btn--primary" type="button" data-import-unlock>' + escape(t('unlock')) + '</button>');
      parts.push('</div>');
      parts.push('<div id="importPasswordError"></div>');
    }

    if (data.rejected.length) {
      parts.push('<p class="preview-summary"><strong>' + escape(t('rejectedFiles')) + ' (' + data.rejected.length + ')</strong></p>');
      parts.push('<div class="preview-list">');
      parts.push(data.rejected.map(function (item) {
        return importFileRow(item.name, item.reason, 'rejected');
      }).join(''));
      parts.push('</div>');
    }

    els.importPreview.innerHTML = parts.join('');

    const input = $('#importPasswordInput');
    if (input) setTimeout(function () { try { input.focus(); } catch (_) {} }, 40);
  }

  async function unlockImport() {
    const input = $('#importPasswordInput');
    const errorBox = $('#importPasswordError');
    if (!input) return;
    if (!input.value) {
      if (errorBox) errorBox.innerHTML = '<div class="error-box">' + escape(t('passwordRequired')) + '</div>';
      return;
    }
    const button = $('[data-import-unlock]');
    UI.setButtonLoading(button, true, t('unlock'));

    const pending = ui.importData.locked.slice();
    const failed = [];
    let firstError = null;

    for (const item of pending) {
      try {
        const payload = await LUB.decryptLub(item.buffer, input.value);
        const decks = KK.parseJsonToDecks(payload, KK.fileBaseName(item.fileName));
        addImportedDecks(ui.importData, decks, item.fileName);
      } catch (err) {
        failed.push(item);
        if (!firstError) firstError = err;
      }
    }

    ui.importData.locked = failed;
    renderImportPreview();

    if (failed.length) {
      const box = $('#importPasswordError');
      if (box) {
        const message = firstError && firstError.code === 'WRONG_PASSWORD'
          ? t('wrongPassword')
          : importErrorMessage(firstError || makeCodeError('PASSWORD_REQUIRED'));
        box.innerHTML = '<div class="error-box">' + escape(message) + '</div>';
      }
    }
  }

  function showImportPreview(decks, fileName) {
    ui.importData = resetImportData();
    ui.importData.decks = decks;
    ui.importData.files = [{
      name: fileName || 'JSON',
      decks: decks.length,
      cards: decks.reduce(function (sum, deck) { return sum + deck.cards.length; }, 0)
    }];
    renderImportPreview();
  }

  function showImportError(message) {
    ui.importData = resetImportData();
    ui.importData.error = message;
    els.importConfirmBtn.disabled = true;
    els.importSummary.textContent = '';
    els.importPreview.innerHTML = '<div class="error-box">' + escape(message) + '</div>';
  }

  function previewPaste() {
    const text = els.importPasteArea.value.trim();
    if (!text) {
      UI.toast(t('pasteEmpty'), 'error');
      return;
    }
    try {
      const decks = KK.parseJsonToDecks(text, 'Import');
      showImportPreview(decks, 'JSON');
    } catch (err) {
      showImportError(importErrorMessage(err));
    }
  }

  function importConfirmed() {
    const decks = ui.importData.decks;
    if (!decks.length) return;
    decks.forEach(function (raw) {
      state.decks.push(makeDeckFromImport(raw));
    });
    saveState();
    UI.closeModal('importModal');
    UI.toast(t('importSuccess', { decks: decksLabel(decks.length) }));
    showView('library');
  }

  /* ======================================================================
     Quiz erstellen (eigener Bereich unterhalb der Lektionen)
     ====================================================================== */
  function scrollToQuizCreate() {
    UI.closeModal('aiModal');
    UI.closeModal('importModal');
    if (ui.view !== 'library') showView('library');
    else renderLibrary();
    setTimeout(function () {
      const section = document.getElementById('quizLibrary');
      if (section && section.scrollIntoView) {
        section.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 90);
  }

  function scrollToQuizJson(focus) {
    UI.closeModal('aiModal');
    UI.closeModal('importModal');
    if (ui.view !== 'library') showView('library');
    else renderLibrary();
    setTimeout(function () {
      const section = document.getElementById('quizCreate');
      if (section && section.tagName === 'DETAILS') section.open = true;
      if (section && section.scrollIntoView) {
        section.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      if (focus && els.quizCreateJson) {
        try { els.quizCreateJson.focus({ preventScroll: true }); } catch (_) { els.quizCreateJson.focus(); }
      }
    }, 90);
  }

  function insertQuizExample() {
    if (!els.quizCreateJson) return;
    els.quizCreateJson.value = JSON.stringify(buildQuizFormatExample(), null, 2);
    if (els.quizCreateStatus) {
      els.quizCreateStatus.textContent = '';
      els.quizCreateStatus.className = 'quiz-create__status';
    }
    try { els.quizCreateJson.focus(); } catch (_) {}
  }

  function createQuizFromInput() {
    if (!els.quizCreateJson) return;
    const text = els.quizCreateJson.value.trim();
    if (!text) {
      UI.toast(t('quizCreateEmpty'), 'error');
      return;
    }
    let decks;
    try {
      decks = KK.parseJsonToDecks(text, (els.quizCreateName && els.quizCreateName.value.trim()) || 'Quiz');
    } catch (err) {
      if (els.quizCreateStatus) {
        els.quizCreateStatus.textContent = t('quizCreateInvalid');
        els.quizCreateStatus.className = 'quiz-create__status is-error';
      }
      UI.toast(t('quizCreateInvalid'), 'error');
      return;
    }
    const quizDecks = decks.filter(function (deck) {
      return (deck.cards || []).some(function (card) { return card.type === 'quiz_card'; });
    });
    if (!quizDecks.length) {
      if (els.quizCreateStatus) {
        els.quizCreateStatus.textContent = t('quizCreateInvalid');
        els.quizCreateStatus.className = 'quiz-create__status is-error';
      }
      UI.toast(t('quizCreateInvalid'), 'error');
      return;
    }
    const customName = els.quizCreateName ? els.quizCreateName.value.trim() : '';
    if (customName && quizDecks.length === 1) quizDecks[0].name = customName;
    quizDecks.forEach(function (raw) {
      state.decks.push(makeDeckFromImport(raw));
    });
    saveState();
    if (els.quizCreateStatus) {
      els.quizCreateStatus.textContent = t('quizCreateSuccess', { name: quizDecks.length === 1 ? quizDecks[0].name : decksLabel(quizDecks.length) });
      els.quizCreateStatus.className = 'quiz-create__status is-success';
    }
    if (els.quizCreateName) els.quizCreateName.value = '';
    els.quizCreateJson.value = '';
    renderLibrary();
    UI.toast(t('quizCreateSuccess', { name: quizDecks.length === 1 ? quizDecks[0].name : decksLabel(quizDecks.length) }), 'success');
    scrollToQuizCreate(false);
  }

  /* ======================================================================
     AI-Prompt
     ====================================================================== */
  function bindAiEvents() {
    $$('[data-lubi-prompt-lang]').forEach(function (button) {
      button.addEventListener('click', function () {
        ui.promptLang = button.getAttribute('data-lubi-prompt-lang');
        renderAiPrompt();
      });
    });
    $$('[data-lubi-prompt-kind]').forEach(function (button) {
      button.addEventListener('click', function () {
        ui.promptKind = button.getAttribute('data-lubi-prompt-kind') === 'quiz' ? 'quiz' : 'cards';
        renderAiPrompt();
      });
    });
    $('#copyPromptBtn').addEventListener('click', copyPrompt);
    $('#copyPromptTopBtn').addEventListener('click', copyPrompt);
    $('#downloadTemplateBtn').addEventListener('click', downloadTemplate);
  }

  function openAiModal() {
    ui.promptLang = normalizePromptLang(state.locale);
    renderAiPrompt();
    UI.openModal('aiModal');
  }

  function buildFormatExample() {
    return {
      deck: { name: 'Unit 1' },
      cards: [
        { type: 'normal_card', question: 'die Neugier', answer: 'curiosity' },
        { type: 'normal_card', question: 'der Augenblick', answer: 'the moment' }
      ]
    };
  }

  function buildQuizFormatExample() {
    return {
      deck: { name: 'Quiz – Unit 1', type: 'quiz' },
      questions: [
        {
          question: 'die Neugier',
          answers: { A: 'curiosity', B: 'the moment', C: 'the fear' },
          correct: 'A'
        },
        {
          question: 'der Augenblick',
          answers: { A: 'the past', B: 'the moment', C: 'the noise' },
          correct: 'B'
        }
      ]
    };
  }

  const PROMPT_FORMAT = [
    '{',
    '  "deck": {',
    '    "name": "Unit 1"',
    '  },',
    '  "cards": [',
    '    { "type": "normal_card", "question": "die Neugier", "answer": "curiosity" }',
    '  ]',
    '}'
  ];

  const QUIZ_PROMPT_FORMAT = [
    '{',
    '  "deck": { "name": "Quiz – Unit 1", "type": "quiz" },',
    '  "questions": [',
    '    {',
    '      "question": "die Neugier",',
    '      "answers": { "A": "curiosity", "B": "the moment", "C": "the fear" },',
    '      "correct": "A"',
    '    }',
    '  ]',
    '}'
  ];

  const AI_PROMPTS = {
    de: [
      'Du bist mein Flashcard-Assistent. Ich schicke dir ein Foto oder einen Text.',
      '',
      'Aufgabe:',
      '1. Lies alle Paare aus dem Bild/Text.',
      '2. Ordne jeder Frage die richtige Antwort zu.',
      '3. Gib die Karten als JSON zurück – ohne Markdown, ohne Codeblock, ohne Erklärung.',
      '',
      'Format:',
      ...PROMPT_FORMAT,
      '',
      'Regeln:',
      '- "question" ist das, was zuerst gezeigt wird.',
      '- "answer" ist die richtige Antwort.',
      '- Eine Karte pro Paar, keine Nummerierung.',
      '- Keine zusätzlichen Felder, kein Markdown, keine Erklärungen.',
      '- Wenn etwas unklar ist, nimm die wahrscheinlichste Antwort.'
    ],
    en: [
      'You are my flashcard assistant. I will send you a photo or text.',
      '',
      'Task:',
      '1. Read every pair from the image/text.',
      '2. Match each question with its correct answer.',
      '3. Return the cards as JSON – no Markdown, no code block, no explanation.',
      '',
      'Format:',
      ...PROMPT_FORMAT,
      '',
      'Rules:',
      '- "question" is what is shown first.',
      '- "answer" is the solution.',
      '- One card per pair, no numbering.',
      '- No extra fields, no Markdown, no explanations.',
      '- If something is unclear, choose the most likely answer.'
    ],
    zh: [
      '你是我的闪卡助手。我会发给你一张照片或一段文字。',
      '',
      '任务：',
      '1. 从图片/文字中读出每一组内容。',
      '2. 为每个问题配上正确的答案。',
      '3. 用 JSON 返回卡片——不要 Markdown，不要代码块，不要解释。',
      '',
      '格式：',
      ...PROMPT_FORMAT,
      '',
      '规则：',
      '- "question" 是先显示的内容。',
      '- "answer" 是正确答案。',
      '- 每组内容一张卡片，不要编号。',
      '- 不要额外字段，不要 Markdown，不要解释。',
      '- 如果有不清楚的地方，选择最可能的答案。'
    ],
    es: [
      'Eres mi asistente de tarjetas. Te enviaré una foto o un texto.',
      '',
      'Tarea:',
      '1. Lee todos los pares de la imagen/texto.',
      '2. Asigna a cada pregunta su respuesta correcta.',
      '3. Devuelve las tarjetas en JSON: sin Markdown, sin bloque de código, sin explicaciones.',
      '',
      'Formato:',
      ...PROMPT_FORMAT,
      '',
      'Reglas:',
      '- "question" es lo que se muestra primero.',
      '- "answer" es la solución.',
      '- Una tarjeta por par, sin numeración.',
      '- Sin campos extra, sin Markdown, sin explicaciones.',
      '- Si algo no está claro, elige la respuesta más probable.'
    ],
    fr: [
      'Tu es mon assistant de flashcards. Je vais t’envoyer une photo ou un texte.',
      '',
      'Tâche :',
      '1. Lis chaque paire depuis l’image/le texte.',
      '2. Associe chaque question à sa bonne réponse.',
      '3. Renvoie les cartes en JSON — sans Markdown, sans bloc de code, sans explication.',
      '',
      'Format :',
      ...PROMPT_FORMAT,
      '',
      'Règles :',
      '- "question" est ce qui s’affiche en premier.',
      '- "answer" est la solution.',
      '- Une carte par paire, sans numérotation.',
      '- Pas de champs en plus, pas de Markdown, pas d’explications.',
      '- Si quelque chose n’est pas clair, choisis la réponse la plus probable.'
    ],
    it: [
      'Sei il mio assistente di flashcard. Ti invierò una foto o un testo.',
      '',
      'Compito:',
      '1. Leggi ogni coppia dall’immagine/dal testo.',
      '2. Abbina ogni domanda alla risposta corretta.',
      '3. Restituisci le carte in JSON: senza Markdown, senza blocco di codice, senza spiegazioni.',
      '',
      'Formato:',
      ...PROMPT_FORMAT,
      '',
      'Regole:',
      '- "question" è ciò che viene mostrato per primo.',
      '- "answer" è la soluzione.',
      '- Una carta per coppia, senza numerazione.',
      '- Nessun campo extra, niente Markdown, nessuna spiegazione.',
      '- Se qualcosa non è chiaro, scegli la risposta più probabile.'
    ],
    tr: [
      'Sen benim kart asistanımsın. Sana bir fotoğraf veya metin göndereceğim.',
      '',
      'Görev:',
      '1. Görseldeki/metindeki her eşleşmeyi oku.',
      '2. Her soruya doğru cevabı eşleştir.',
      '3. Kartları JSON olarak döndür — Markdown yok, kod bloğu yok, açıklama yok.',
      '',
      'Biçim:',
      ...PROMPT_FORMAT,
      '',
      'Kurallar:',
      '- "question" önce gösterilen kısımdır.',
      '- "answer" doğru cevaptır.',
      '- Her eşleşme için bir kart, numaralandırma yok.',
      '- Ek alan yok, Markdown yok, açıklama yok.',
      '- Bir şey belirsizse en olası cevabı seç.'
    ],
    pt: [
      'Você é meu assistente de flashcards. Vou te enviar uma foto ou um texto.',
      '',
      'Tarefa:',
      '1. Leia cada par da imagem/texto.',
      '2. Relacione cada pergunta com a resposta correta.',
      '3. Devolva as cartas em JSON — sem Markdown, sem bloco de código, sem explicação.',
      '',
      'Formato:',
      ...PROMPT_FORMAT,
      '',
      'Regras:',
      '- "question" é o que aparece primeiro.',
      '- "answer" é a solução.',
      '- Uma carta por par, sem numeração.',
      '- Sem campos extras, sem Markdown, sem explicações.',
      '- Se algo não estiver claro, escolha a resposta mais provável.'
    ],
    ru: [
      'Ты мой помощник по карточкам. Я отправлю тебе фото или текст.',
      '',
      'Задача:',
      '1. Прочитай все пары с изображения или из текста.',
      '2. Подбери к каждому вопросу правильный ответ.',
      '3. Верни карточки в формате JSON — без Markdown, без блока кода, без объяснений.',
      '',
      'Формат:',
      ...PROMPT_FORMAT,
      '',
      'Правила:',
      '- "question" — то, что показывается первым.',
      '- "answer" — правильный ответ.',
      '- Одна карточка на пару, без нумерации.',
      '- Без лишних полей, без Markdown, без объяснений.',
      '- Если что-то неясно, выбери наиболее вероятный ответ.'
    ],
    ar: [
      'أنت مساعدي في البطاقات التعليمية. سأرسل لك صورة أو نصًا.',
      '',
      'المهمة:',
      '1. اقرأ كل زوج من الصورة أو النص.',
      '2. اربط كل سؤال بجوابه الصحيح.',
      '3. أعد البطاقات بصيغة JSON — بدون Markdown، وبدون كتلة كود، وبدون شرح.',
      '',
      'الصيغة:',
      ...PROMPT_FORMAT,
      '',
      'القواعد:',
      '- "question" هو ما يظهر أولًا.',
      '- "answer" هو الحل الصحيح.',
      '- بطاقة واحدة لكل زوج، بدون ترقيم.',
      '- بدون حقول إضافية، وبدون Markdown، وبدون شروحات.',
      '- إذا كان هناك شيء غير واضح، اختر الجواب الأكثر احتمالًا.'
    ],
    hi: [
      'आप मेरे फ्लैशकार्ड सहायक हैं। मैं आपको एक फ़ोटो या टेक्स्ट भेजूँगा।',
      '',
      'कार्य:',
      '1. छवि/टेक्स्ट से हर जोड़ी पढ़ें।',
      '2. हर प्रश्न को सही उत्तर के साथ मिलाएँ।',
      '3. कार्ड JSON में लौटाएँ — Markdown नहीं, कोड ब्लॉक नहीं, व्याख्या नहीं।',
      '',
      'प्रारूप:',
      ...PROMPT_FORMAT,
      '',
      'नियम:',
      '- "question" वह है जो पहले दिखाया जाता है।',
      '- "answer" सही उत्तर है।',
      '- हर जोड़ी के लिए एक कार्ड, कोई क्रमांकन नहीं।',
      '- कोई अतिरिक्त फ़ील्ड नहीं, Markdown नहीं, कोई व्याख्या नहीं।',
      '- अगर कुछ अस्पष्ट है, तो सबसे संभावित उत्तर चुनें।'
    ],
    id: [
      'Kamu adalah asisten flashcard saya. Saya akan mengirimkan foto atau teks.',
      '',
      'Tugas:',
      '1. Baca setiap pasangan dari gambar/teks.',
      '2. Cocokkan setiap pertanyaan dengan jawaban yang benar.',
      '3. Kembalikan kartu sebagai JSON — tanpa Markdown, tanpa blok kode, tanpa penjelasan.',
      '',
      'Format:',
      ...PROMPT_FORMAT,
      '',
      'Aturan:',
      '- "question" adalah yang ditampilkan lebih dulu.',
      '- "answer" adalah jawabannya.',
      '- Satu kartu per pasangan, tanpa penomoran.',
      '- Tanpa kolom tambahan, tanpa Markdown, tanpa penjelasan.',
      '- Jika ada yang tidak jelas, pilih jawaban yang paling mungkin.'
    ],
    ja: [
      'あなたは私のフラッシュカード補助です。私が写真またはテキストを送ります。',
      '',
      'タスク：',
      '1. 画像またはテキストからすべてのペアを読み取る。',
      '2. 各質問に正しい答えを対応させる。',
      '3. カードをJSONで返す — Markdownなし、コードブロックなし、説明なし。',
      '',
      '形式：',
      ...PROMPT_FORMAT,
      '',
      'ルール：',
      '- "question" は最初に表示される内容です。',
      '- "answer" は正解です。',
      '- ペアごとに1枚、番号付けなし。',
      '- 余計なフィールドなし、Markdownなし、説明なし。',
      '- 不明な場合は、最も可能性の高い答えを選ぶ。'
    ],
    ko: [
      '당신은 제 플래시카드 도우미입니다. 제가 사진이나 텍스트를 보낼게요.',
      '',
      '작업:',
      '1. 이미지/텍스트에서 모든 쌍을 읽으세요.',
      '2. 각 질문에 올바른 답을 연결하세요.',
      '3. 카드를 JSON으로 반환하세요 — Markdown 없이, 코드 블록 없이, 설명 없이.',
      '',
      '형식:',
      ...PROMPT_FORMAT,
      '',
      '규칙:',
      '- "question"은 먼저 표시되는 내용입니다.',
      '- "answer"는 정답입니다.',
      '- 쌍마다 카드 하나, 번호 매기기 없음.',
      '- 추가 필드 없음, Markdown 없음, 설명 없음.',
      '- 확실하지 않으면 가장 가능성 높은 답을 고르세요.'
    ]
  };

  // Eigenstaendiger Quiz-Prompt: eigenes Format, eigene Regeln – kein Verweis auf den Lernkarten-Prompt.
  const AI_PROMPTS_QUIZ = {
    de: [
      'Du bist mein Quiz-Assistent. Ich schicke dir ein Foto oder einen Text.',
      '',
      'Aufgabe:',
      '1. Lies alles aus dem Bild/Text.',
      '2. Erstelle daraus Quizfragen mit je drei Antworten (A, B und C) und markiere die richtige.',
      '3. Gib das Quiz als JSON zurück – ohne Markdown, ohne Codeblock, ohne Erklärung.',
      '',
      'Format:',
      ...QUIZ_PROMPT_FORMAT,
      '',
      'Regeln:',
      '- Jede Frage hat genau drei Antworten A, B und C.',
      '- "correct" enthält nur den Buchstaben der richtigen Antwort.',
      '- Die falschen Antworten müssen plausibel, aber klar falsch sein.',
      '- Eine Frage pro Eintrag, keine Nummerierung.',
      '- Keine zusätzlichen Felder, kein Markdown, keine Erklärung.'
    ],
    en: [
      'You are my quiz assistant. I will send you a photo or text.',
      '',
      'Task:',
      '1. Read everything from the image/text.',
      '2. Turn it into quiz questions with three answers each (A, B and C) and mark the correct one.',
      '3. Return the quiz as JSON – no Markdown, no code block, no explanation.',
      '',
      'Format:',
      ...QUIZ_PROMPT_FORMAT,
      '',
      'Rules:',
      '- Every question has exactly three answers A, B and C.',
      '- "correct" contains only the letter of the right answer.',
      '- The wrong answers must be plausible but clearly wrong.',
      '- One question per entry, no numbering.',
      '- No extra fields, no Markdown, no explanation.'
    ],
    zh: [
      '你是我的测验助手。我会发给你一张照片或一段文字。',
      '',
      '任务：',
      '1. 从图片/文字中读出所有内容。',
      '2. 据此出测验题，每题三个答案（A、B、C），并标出正确答案。',
      '3. 用 JSON 返回测验——不要 Markdown，不要代码块，不要解释。',
      '',
      '格式：',
      ...QUIZ_PROMPT_FORMAT,
      '',
      '规则：',
      '- 每道题必须有 A、B、C 三个答案。',
      '- "correct" 只填正确选项的字母。',
      '- 错误答案要合理但必须明确错误。',
      '- 每个条目一道题，不编号。',
      '- 不要额外字段，不要 Markdown，不要解释。'
    ],
    es: [
      'Eres mi asistente de quizzes. Te enviaré una foto o un texto.',
      '',
      'Tarea:',
      '1. Lee todo lo que haya en la imagen/texto.',
      '2. Crea con ello preguntas de quiz con tres respuestas cada una (A, B y C) y marca la correcta.',
      '3. Devuelve el quiz en JSON: sin Markdown, sin bloque de código, sin explicación.',
      '',
      'Formato:',
      ...QUIZ_PROMPT_FORMAT,
      '',
      'Reglas:',
      '- Cada pregunta tiene exactamente tres respuestas A, B y C.',
      '- "correct" contiene solo la letra de la respuesta correcta.',
      '- Las respuestas incorrectas deben ser plausibles pero claramente falsas.',
      '- Una pregunta por entrada, sin numeración.',
      '- Sin campos extra, sin Markdown, sin explicación.'
    ],
    fr: [
      'Tu es mon assistant de quiz. Je vais t’envoyer une photo ou un texte.',
      '',
      'Tâche :',
      '1. Lis tout ce qui se trouve dans l’image/le texte.',
      '2. Crée à partir de là des questions de quiz avec trois réponses chacune (A, B et C) et indique la bonne.',
      '3. Renvoie le quiz en JSON — sans Markdown, sans bloc de code, sans explication.',
      '',
      'Format :',
      ...QUIZ_PROMPT_FORMAT,
      '',
      'Règles :',
      '- Chaque question a exactement trois réponses A, B et C.',
      '- "correct" contient uniquement la lettre de la bonne réponse.',
      '- Les mauvaises réponses doivent être plausibles mais clairement fausses.',
      '- Une question par entrée, sans numérotation.',
      '- Aucun champ supplémentaire, aucun Markdown, aucune explication.'
    ],
    it: [
      'Sei il mio assistente di quiz. Ti invierò una foto o un testo.',
      '',
      'Compito:',
      '1. Leggi tutto ciò che c’è nell’immagine/nel testo.',
      '2. Crea da lì domande di quiz con tre risposte ciascuna (A, B e C) e indica quella giusta.',
      '3. Restituisci il quiz in JSON – senza Markdown, senza blocco di codice, senza spiegazioni.',
      '',
      'Formato:',
      ...QUIZ_PROMPT_FORMAT,
      '',
      'Regole:',
      '- Ogni domanda ha esattamente tre risposte A, B e C.',
      '- "correct" contiene solo la lettera della risposta giusta.',
      '- Le risposte sbagliate devono essere plausibili ma chiaramente false.',
      '- Una domanda per voce, senza numerazione.',
      '- Nessun campo extra, nessun Markdown, nessuna spiegazione.'
    ],
    tr: [
      'Sen benim quiz asistanımsın. Sana bir fotoğraf veya metin göndereceğim.',
      '',
      'Görev:',
      '1. Görseldeki/metindeki her şeyi oku.',
      '2. Bundan her biri üç cevaplı (A, B ve C) quiz soruları oluştur ve doğru cevabı işaretle.',
      '3. Quizi JSON olarak döndür — Markdown yok, kod bloğu yok, açıklama yok.',
      '',
      'Biçim:',
      ...QUIZ_PROMPT_FORMAT,
      '',
      'Kurallar:',
      '- Her soruda tam olarak üç cevap olmalı: A, B ve C.',
      '- "correct" yalnızca doğru cevabın harfini içerir.',
      '- Yanlış cevaplar mantıklı ama açıkça yanlış olmalı.',
      '- Her girişte bir soru, numaralandırma yok.',
      '- Ek alan yok, Markdown yok, açıklama yok.'
    ],
    pt: [
      'Você é meu assistente de quiz. Vou te enviar uma foto ou um texto.',
      '',
      'Tarefa:',
      '1. Leia tudo o que houver na imagem/texto.',
      '2. Crie com isso perguntas de quiz com três respostas cada (A, B e C) e marque a correta.',
      '3. Devolva o quiz em JSON — sem Markdown, sem bloco de código, sem explicação.',
      '',
      'Formato:',
      ...QUIZ_PROMPT_FORMAT,
      '',
      'Regras:',
      '- Cada pergunta tem exatamente três respostas A, B e C.',
      '- "correct" contém apenas a letra da resposta correta.',
      '- As respostas erradas devem ser plausíveis, mas claramente falsas.',
      '- Uma pergunta por item, sem numeração.',
      '- Sem campos extras, sem Markdown, sem explicação.'
    ],
    ru: [
      'Ты мой помощник по викторинам. Я отправлю тебе фото или текст.',
      '',
      'Задача:',
      '1. Прочитай всё с изображения или из текста.',
      '2. Составь из этого вопросы викторины с тремя ответами каждый (A, B и C) и отметь правильный.',
      '3. Верни викторину в формате JSON — без Markdown, без блока кода, без объяснений.',
      '',
      'Формат:',
      ...QUIZ_PROMPT_FORMAT,
      '',
      'Правила:',
      '- У каждого вопроса ровно три ответа: A, B и C.',
      '- "correct" содержит только букву правильного ответа.',
      '- Неправильные ответы должны быть правдоподобными, но явно неверными.',
      '- Один вопрос на запись, без нумерации.',
      '- Никаких дополнительных полей, Markdown и объяснений.'
    ],
    ar: [
      'أنت مساعدي في الاختبارات. سأرسل لك صورة أو نصًا.',
      '',
      'المهمة:',
      '1. اقرأ كل ما في الصورة أو النص.',
      '2. اصنع منها أسئلة اختبار لكل منها ثلاثة أجوبة (A وB وC) وحدد الصحيح.',
      '3. أعد الاختبار بصيغة JSON — بدون Markdown، وبدون كتلة كود، وبدون شرح.',
      '',
      'الصيغة:',
      ...QUIZ_PROMPT_FORMAT,
      '',
      'القواعد:',
      '- لكل سؤال ثلاثة إجابات بالضبط: A وB وC.',
      '- يحتوي "correct" على حرف الإجابة الصحيحة فقط.',
      '- يجب أن تكون الإجابات الخاطئة معقولة لكن خاطئة بوضوح.',
      '- سؤال واحد لكل عنصر، بدون ترقيم.',
      '- لا حقول إضافية، لا Markdown، لا شرح.'
    ],
    hi: [
      'आप मेरे क्विज़ सहायक हैं। मैं आपको एक फ़ोटो या टेक्स्ट भेजूँगा।',
      '',
      'कार्य:',
      '1. छवि/टेक्स्ट से सब कुछ पढ़ें।',
      '2. उससे ऐसे क्विज़ प्रश्न बनाएँ जिनमें तीन उत्तर हों (A, B और C) और सही उत्तर को चिह्नित करें।',
      '3. क्विज़ को JSON में लौटाएँ — Markdown नहीं, कोड ब्लॉक नहीं, व्याख्या नहीं।',
      '',
      'प्रारूप:',
      ...QUIZ_PROMPT_FORMAT,
      '',
      'नियम:',
      '- हर प्रश्न के ठीक तीन उत्तर हों: A, B और C।',
      '- "correct" में केवल सही उत्तर का अक्षर हो।',
      '- गलत उत्तर विश्वसनीय पर स्पष्ट रूप से गलत हों।',
      '- हर प्रविष्टि में एक प्रश्न, कोई क्रमांकन नहीं।',
      '- कोई अतिरिक्त फ़ील्ड नहीं, Markdown नहीं, कोई व्याख्या नहीं।'
    ],
    id: [
      'Kamu adalah asisten kuis saya. Saya akan mengirimkan foto atau teks.',
      '',
      'Tugas:',
      '1. Baca semua yang ada di gambar/teks.',
      '2. Buat dari situ pertanyaan kuis dengan tiga jawaban masing-masing (A, B dan C) dan tandai yang benar.',
      '3. Kembalikan kuis sebagai JSON — tanpa Markdown, tanpa blok kode, tanpa penjelasan.',
      '',
      'Format:',
      ...QUIZ_PROMPT_FORMAT,
      '',
      'Aturan:',
      '- Setiap pertanyaan punya tepat tiga jawaban A, B, dan C.',
      '- "correct" hanya berisi huruf jawaban yang benar.',
      '- Jawaban salah harus masuk akal tetapi jelas salah.',
      '- Satu pertanyaan per entri, tanpa penomoran.',
      '- Tanpa kolom tambahan, tanpa Markdown, tanpa penjelasan.'
    ],
    ja: [
      'あなたは私のクイズ補助です。私が写真またはテキストを送ります。',
      '',
      'タスク：',
      '1. 画像またはテキストからすべてを読み取る。',
      '2. そこから各3択（A、B、C）のクイズ問題を作り、正解に印をつける。',
      '3. クイズをJSONで返す — Markdownなし、コードブロックなし、説明なし。',
      '',
      '形式：',
      ...QUIZ_PROMPT_FORMAT,
      '',
      'ルール：',
      '- 各質問には A、B、C の3つの答えを必ず用意する。',
      '- "correct" には正解の文字だけを入れる。',
      '- 誤答はもっともらしいが、明確に間違いであること。',
      '- 1項目につき1問、番号付けなし。',
      '- 余計なフィールドなし、Markdownなし、説明なし。'
    ],
    ko: [
      '당신은 제 퀴즈 도우미입니다. 제가 사진이나 텍스트를 보낼게요.',
      '',
      '작업:',
      '1. 이미지/텍스트에서 모든 내용을 읽으세요.',
      '2. 그것으로 세 개의 답(A, B, C)이 있는 퀴즈 문제를 만들고 정답을 표시하세요.',
      '3. 퀴즈를 JSON으로 반환하세요 — Markdown 없이, 코드 블록 없이, 설명 없이.',
      '',
      '형식:',
      ...QUIZ_PROMPT_FORMAT,
      '',
      '규칙:',
      '- 각 질문에는 정확히 세 개의 답 A, B, C가 있어야 합니다.',
      '- "correct"에는 정답의 글자만 넣습니다.',
      '- 오답은 그럴듯하지만 분명히 틀려야 합니다.',
      '- 항목마다 질문 하나, 번호 매기기 없음.',
      '- 추가 필드 없음, Markdown 없음, 설명 없음.'
    ]
  };

  function normalizePromptLang(lang) {
    return Object.prototype.hasOwnProperty.call(AI_PROMPTS, lang) ? lang : 'en';
  }

  function buildAiPrompt(lang, kind) {
    const code = normalizePromptLang(lang);
    const source = kind === 'quiz' ? AI_PROMPTS_QUIZ : AI_PROMPTS;
    const key = Object.prototype.hasOwnProperty.call(source, code) ? code : 'en';
    return source[key].join('\n');
  }

  function renderAiPrompt() {
    if (!els.aiPromptText) return;
    const lang = normalizePromptLang(ui && ui.promptLang);
    const kind = ui && ui.promptKind === 'quiz' ? 'quiz' : 'cards';
    const example = kind === 'quiz' ? buildQuizFormatExample() : buildFormatExample();
    els.aiPromptText.textContent = buildAiPrompt(lang, kind);
    els.formatExample.textContent = JSON.stringify(example, null, 2);
    const formatTitle = document.querySelector('.format-box h4');
    const formatHint = document.querySelector('.format-box p');
    if (formatTitle) formatTitle.textContent = t(kind === 'quiz' ? 'formatTitleQuiz' : 'formatTitle');
    if (formatHint) formatHint.textContent = t(kind === 'quiz' ? 'formatHintQuiz' : 'formatHint');
    $$('[data-lubi-prompt-lang]').forEach(function (button) {
      button.classList.toggle('is-active', button.getAttribute('data-lubi-prompt-lang') === lang);
    });
    $$('[data-lubi-prompt-kind]').forEach(function (button) {
      button.classList.toggle('is-active', button.getAttribute('data-lubi-prompt-kind') === kind);
    });
    const quizLink = document.getElementById('aiToQuizCreate');
    if (quizLink) quizLink.hidden = kind !== 'quiz';
  }

  function copyPrompt() {
    const text = buildAiPrompt(ui.promptLang, ui.promptKind === 'quiz' ? 'quiz' : 'cards');
    try {
      UI.copyText(text).then(function (ok) {
        if (!ok && els.aiPromptText) ok = UI.copyFromElement(els.aiPromptText);
        if (ok) {
          UI.toast(t('copied'), 'success');
        } else {
          // Alles gesperrt: Text sichtbar markieren, damit man selbst kopieren kann.
          if (els.aiPromptText) {
            const range = document.createRange();
            range.selectNodeContents(els.aiPromptText);
            const sel = window.getSelection();
            sel.removeAllRanges();
            sel.addRange(range);
          }
          UI.toast(t('copyFailed'), 'info');
        }
      }).catch(function () {
        UI.toast(t('copyFailed'), 'info');
      });
    } catch (err) {
      UI.toast(t('copyFailed'), 'info');
    }
  }

  function downloadTemplate() {
    const example = ui && ui.promptKind === 'quiz' ? buildQuizFormatExample() : buildFormatExample();
    UI.downloadText(JSON.stringify(example, null, 2), t('templateName') + '.json', 'application/json;charset=utf-8');
    UI.toast(t('exported'));
  }

  /* ======================================================================
     Export
     ====================================================================== */
  function bindExportEvents() {
    $$('input[name="exportFormat"]').forEach(function (input) {
      input.addEventListener('change', toggleExportPassword);
    });
    els.downloadExportBtn.addEventListener('click', downloadExport);
  }

  function openExport(id) {
    const deck = deckById(id);
    if (!deck) return;
    ui.exportDeckId = id;
    els.exportDeckName.textContent = t('exportDeckText', { name: deck.name });
    els.exportPassword.value = '';
    const lubRadio = $('input[name="exportFormat"][value="lub"]');
    if (lubRadio) lubRadio.checked = true;
    toggleExportPassword();
    UI.openModal('exportModal');
  }

  function toggleExportPassword() {
    const selected = $('input[name="exportFormat"]:checked');
    const format = selected ? selected.value : 'lub';
    els.exportPasswordWrap.hidden = format !== 'lub';
  }

  async function downloadExport() {
    const deck = deckById(ui.exportDeckId);
    if (!deck) return;
    const selected = $('input[name="exportFormat"]:checked');
    const format = selected ? selected.value : 'lub';
    const base = KK.sanitizeFilename(deck.name);
    UI.setButtonLoading(els.downloadExportBtn, true, t('download'));
    try {
      if (format === 'json') {
        UI.downloadText(JSON.stringify(KK.deckToJson(deck), null, 2), base + '.json', 'application/json;charset=utf-8');
      } else {
        const bytes = await LUB.encryptLub([deck], { password: els.exportPassword.value });
        UI.downloadBlob(new Blob([bytes], { type: 'application/octet-stream' }), base + '.lub');
      }
      UI.toast(t('exported'));
      UI.closeModal('exportModal');
    } catch (err) {
      UI.toast(t('exportFailed'), 'error');
    } finally {
      UI.setButtonLoading(els.downloadExportBtn, false);
    }
  }

  /* ======================================================================
     Konto & Cloud-Sync (Supabase)
     ====================================================================== */
  const CLOUD_PUSH_DELAY = 1500;
  const CLOUD_POLL_INTERVAL = 15000;
  let cloudPushTimer = null;
  let cloudSyncing = false;
  let cloudSyncQueued = false;
  let cloudPollTimer = null;
  let cloudProvidersLoaded = false;
  let cloudPushed = {};

  function cloudSyncEnabled() {
    return !!(CLOUD && CLOUD.isConfigured() && CLOUD.hasSession() && (!CLOUD.isSyncEnabled || CLOUD.isSyncEnabled()));
  }

  function scheduleCloudPush() {
    if (!cloudSyncEnabled()) return;
    if (cloudPushTimer) clearTimeout(cloudPushTimer);
    cloudPushTimer = setTimeout(function () {
      cloudPushTimer = null;
      syncCloud('push', true);
    }, CLOUD_PUSH_DELAY);
  }

  // Holt bei jeder Gelegenheit den neuesten Cloud-Stand, damit Änderungen von
  // anderen Geräten automatisch (ohne Klick) ankommen.
  function scheduleCloudPoll() {
    if (cloudPollTimer) clearInterval(cloudPollTimer);
    cloudPollTimer = setInterval(function () {
      if (document.visibilityState && document.visibilityState !== 'visible') return;
      if (!navigator.onLine) return;
      if (!cloudSyncEnabled()) return;
      syncCloud('full', true);
    }, CLOUD_POLL_INTERVAL);
  }

  function cloudErrorText(err) {
    const code = CLOUD && CLOUD.errorCode ? CLOUD.errorCode(err) : 'AUTH_FAILED';
    const keys = {
      INVALID_CREDENTIALS: 'accountWrongCredentials',
      USERNAME_TAKEN: 'accountUsernameTaken',
      USERNAME_INVALID: 'accountUsernameInvalid',
      BAD_INPUT: 'accountError',
      EMAIL_NOT_CONFIRMED: 'accountEmailNotConfirmed',
      ALREADY_REGISTERED: 'accountAlreadyRegistered',
      PASSWORD_SHORT: 'accountPasswordShort',
      INVALID_EMAIL: 'accountInvalidEmail',
      RATE_LIMIT: 'accountRateLimit',
      NETWORK: 'accountNetworkError',
      NOT_CONFIGURED: 'accountNeedsConfig',
      CONFIG_INVALID: 'accountConfigInvalid',
      SESSION_REQUIRED: 'accountSessionExpired',
      SESSION_EXPIRED: 'accountSessionExpired'
    };
    if (keys[code]) return t(keys[code]);
    const raw = CLOUD && CLOUD.errorMessage ? CLOUD.errorMessage(err) : '';
    return raw ? t('accountError') + ' ' + raw : t('accountError');
  }

  function updateAccountButton() {
    if (!els.accountBtn || !CLOUD) return;
    const user = CLOUD.getUser();
    const signedIn = !!(user && (user.email || user.username));
    const email = user ? (user.username || user.email || '') : '';
    els.accountBtn.classList.toggle('is-connected', signedIn);
    if (els.accountDot) els.accountDot.hidden = !signedIn;
    const label = signedIn ? t('accountSignedInAs', { email: email }) : t('account');
    els.accountBtn.setAttribute('aria-label', label);
    els.accountBtn.setAttribute('title', label);
  }

  function tempRemainingText() {
    if (!CLOUD || !CLOUD.getTempExpiresAt) return '';
    const left = CLOUD.getTempExpiresAt() - Date.now();
    if (left <= 0) return t('accountTempExpired');
    const hours = Math.floor(left / 3600000);
    const minutes = Math.max(1, Math.ceil((left % 3600000) / 60000));
    return t('accountTempRemaining', { hours: hours, minutes: minutes });
  }

  function cloudLastSyncText() {
    const timestamp = CLOUD && CLOUD.getLastSync ? CLOUD.getLastSync() : 0;
    if (!timestamp) return t('accountNeverSynced');
    let formatted = '';
    try {
      formatted = new Date(timestamp).toLocaleString(KK.bcp47(state.locale));
    } catch (_) {
      formatted = new Date(timestamp).toLocaleString();
    }
    return t('accountLastSync', { time: formatted });
  }

  function setCloudPasswordVisible(visible) {
    ui.cloudPasswordVisible = !!visible;
    if (els.cloudPasswordInput) els.cloudPasswordInput.type = ui.cloudPasswordVisible ? 'text' : 'password';
    if (els.cloudPasswordToggle) {
      els.cloudPasswordToggle.classList.toggle('is-visible', ui.cloudPasswordVisible);
      els.cloudPasswordToggle.setAttribute('aria-pressed', ui.cloudPasswordVisible ? 'true' : 'false');
      const label = t(ui.cloudPasswordVisible ? 'accountHidePassword' : 'accountShowPassword');
      els.cloudPasswordToggle.setAttribute('aria-label', label);
      els.cloudPasswordToggle.setAttribute('title', label);
    }
  }

  function toggleCloudPasswordVisible() {
    setCloudPasswordVisible(!ui.cloudPasswordVisible);
    if (els.cloudPasswordInput) {
      try { els.cloudPasswordInput.focus({ preventScroll: true }); } catch (_) {}
    }
  }

  function openCloudModal() {
    ui.cloudTab = 'login';
    ui.cloudError = '';
    ui.cloudStatus = '';
    ui.cloudSetupOpen = !CLOUD.isConfigured();
    setCloudPasswordVisible(false);
    renderCloudModal();
    UI.openModal('cloudModal');
    if (CLOUD && CLOUD.loadProviders && !cloudProvidersLoaded) {
      CLOUD.loadProviders().then(function () {
        cloudProvidersLoaded = true;
        const modal = document.getElementById('cloudModal');
        if (modal && modal.classList.contains('is-open')) renderCloudModal();
      });
    }
  }

  function setCloudTab(tab) {
    ui.cloudTab = tab === 'register' ? 'register' : 'login';
    ui.cloudError = '';
    renderCloudModal();
  }

  function setCloudKind(kind) {
    ui.cloudKind = kind === 'temp' ? 'temp' : 'email';
    ui.cloudError = '';
    ui.cloudStatus = '';
    renderCloudModal();
  }

  function cloudSyncMode() {
    return CLOUD && CLOUD.getSyncMode ? CLOUD.getSyncMode() : 'cloud';
  }

  function setCloudSyncMode(mode) {
    if (!CLOUD || !CLOUD.setSyncMode) return;
    CLOUD.setSyncMode(mode);
    ui.cloudError = '';
    ui.cloudStatus = '';
    renderCloudModal();
    syncCloud('full', true);
  }

  function renderCloudModal() {
    if (!els.cloudSetupPane) return;
    const configured = !!(CLOUD && CLOUD.isConfigured());
    const fixed = !!(CLOUD && CLOUD.hasShippedConfig && CLOUD.hasShippedConfig());
    const user = configured && CLOUD ? CLOUD.getUser() : null;
    const showSetup = !fixed && (!configured || ui.cloudSetupOpen);
    els.cloudSetupPane.hidden = !showSetup;
    els.cloudAuthPane.hidden = showSetup || !!user;
    els.cloudAccountPane.hidden = showSetup || !user;
    if (els.cloudChangeConfigBtn) els.cloudChangeConfigBtn.hidden = fixed;
    if (els.cloudChangeConfigBtn2) els.cloudChangeConfigBtn2.hidden = fixed;

    if (showSetup) {
      const cfg = CLOUD && CLOUD.getConfig ? CLOUD.getConfig() : { url: '', anonKey: '' };
      if (document.activeElement !== els.cloudUrlInput) els.cloudUrlInput.value = cfg.url || '';
      if (document.activeElement !== els.cloudKeyInput) els.cloudKeyInput.value = cfg.anonKey || '';
      if (els.cloudSetupSql) els.cloudSetupSql.textContent = CLOUD ? CLOUD.setupSql : '';
      if (els.cloudSetupError) {
        els.cloudSetupError.hidden = !ui.cloudError;
        els.cloudSetupError.textContent = ui.cloudError || '';
      }
      if (els.cloudSaveConfigBtn) {
        els.cloudSaveConfigBtn.disabled = ui.cloudBusy;
        els.cloudSaveConfigBtn.textContent = ui.cloudBusy ? t('accountPleaseWait') : t('accountSaveConfig');
      }
      return;
    }

    if (!user) {
      const temp = ui.cloudKind === 'temp';
      if (els.cloudEmailField) els.cloudEmailField.hidden = temp;
      if (els.cloudUsernameField) els.cloudUsernameField.hidden = !temp;
      $$('[data-cloud-kind]').forEach(function (button) {
        button.classList.toggle('is-active', button.getAttribute('data-cloud-kind') === ui.cloudKind);
      });
      if (els.cloudOAuth) {
        const providers = CLOUD && CLOUD.getEnabledProviders ? CLOUD.getEnabledProviders() : [];
        els.cloudOAuth.hidden = temp || !providers.length;
        $$('[data-oauth-provider]', els.cloudOAuth).forEach(function (button) {
          button.hidden = temp || providers.indexOf(button.getAttribute('data-oauth-provider')) === -1;
        });
      }
      $$('[data-cloud-tab]').forEach(function (button) {
        button.classList.toggle('is-active', button.getAttribute('data-cloud-tab') === ui.cloudTab);
      });
      if (els.cloudPasswordHint) {
        els.cloudPasswordHint.hidden = ui.cloudTab !== 'register';
        els.cloudPasswordHint.textContent = temp ? t('accountTempPasswordHint') : t('accountPasswordHint');
      }
      if (els.cloudPasswordInput) els.cloudPasswordInput.autocomplete = ui.cloudTab === 'register' ? 'new-password' : 'current-password';
      const syncMode = cloudSyncMode();
      $$('[data-cloud-sync-mode]').forEach(function (button) {
        const active = button.getAttribute('data-cloud-sync-mode') === syncMode;
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-checked', active ? 'true' : 'false');
      });
      if (els.cloudSyncModeNote) {
        els.cloudSyncModeNote.textContent = t(syncMode === 'local' ? 'accountSyncModeLocalText' : 'accountSyncModeCloudText');
      }
      // The detailed note is only useful for "Mit Sync"; "Ohne Sync" already has its own explanation.
      if (els.cloudAuthNote) {
        els.cloudAuthNote.hidden = syncMode === 'local';
        els.cloudAuthNote.textContent = temp ? t('accountTempNote') : t('accountMergeNote');
      }
      if (els.cloudAuthSubmit) {
        els.cloudAuthSubmit.disabled = ui.cloudBusy;
        els.cloudAuthSubmit.textContent = ui.cloudBusy
          ? t('accountPleaseWait')
          : (temp
            ? t(ui.cloudTab === 'register' ? 'accountTempCreateBtn' : 'accountLoginBtn')
            : t(ui.cloudTab === 'register' ? 'accountRegisterBtn' : 'accountLoginBtn'));
      }
      if (els.cloudAuthError) {
        els.cloudAuthError.hidden = !ui.cloudError && !ui.cloudStatus;
        els.cloudAuthError.textContent = ui.cloudError || ui.cloudStatus || '';
        els.cloudAuthError.classList.toggle('is-success', !ui.cloudError && !!ui.cloudStatus);
      }
      return;
    }

    const tempAccount = !!(user.temp || (CLOUD && CLOUD.isTemp && CLOUD.isTemp()));
    const syncOff = cloudSyncMode() === 'local';
    if (els.cloudAccountEmail) els.cloudAccountEmail.textContent = user.username || user.email || '';
    if (els.cloudAccountPaneSub) {
      els.cloudAccountPaneSub.textContent = t(syncOff ? 'accountSignedInLocal' : 'accountSignedIn');
    }
    if (els.cloudAvatar) {
      const letter = String(user.username || user.email || 'L').trim().charAt(0).toUpperCase() || 'L';
      els.cloudAvatar.textContent = letter;
    }
    if (els.cloudTempInfo) {
      els.cloudTempInfo.hidden = !tempAccount;
      els.cloudTempInfo.textContent = tempAccount
        ? t('accountTempSignedIn', { time: tempRemainingText() })
        : '';
    }
    if (els.cloudStatus) {
      els.cloudStatus.textContent = ui.cloudBusy || cloudSyncing
        ? t('accountSyncing')
        : (ui.cloudError || ui.cloudStatus || (syncOff ? t('accountLocalOnlyStatus') : cloudLastSyncText()));
      els.cloudStatus.classList.toggle('is-error', !!ui.cloudError);
    }
    if (els.cloudSyncBtn) {
      els.cloudSyncBtn.hidden = syncOff;
      els.cloudSyncBtn.disabled = ui.cloudBusy || cloudSyncing;
      els.cloudSyncBtn.textContent = ui.cloudBusy || cloudSyncing ? t('accountSyncing') : t('accountSyncNow');
    }
    if (els.cloudSignOutBtn) els.cloudSignOutBtn.disabled = ui.cloudBusy;
  }

  async function handleCloudAuth(event) {
    if (event) event.preventDefault();
    if (!CLOUD || ui.cloudBusy) return;
    const temp = ui.cloudKind === 'temp';
    const username = els.cloudUsernameInput ? els.cloudUsernameInput.value.trim() : '';
    const email = els.cloudEmailInput ? els.cloudEmailInput.value.trim() : '';
    const password = els.cloudPasswordInput.value;
    if (temp ? (!username || !password) : (!email || !password)) {
      ui.cloudError = t(temp ? 'accountTempMissingFields' : 'accountMissingFields');
      ui.cloudStatus = '';
      renderCloudModal();
      return;
    }
    if (ui.cloudTab === 'register' && password.length < 6) {
      ui.cloudError = t('accountPasswordShort');
      ui.cloudStatus = '';
      renderCloudModal();
      return;
    }
    if (temp && ui.cloudTab === 'register' && !/^[A-Za-z0-9_.-]{3,24}$/.test(username)) {
      ui.cloudError = t('accountUsernameInvalid');
      ui.cloudStatus = '';
      renderCloudModal();
      return;
    }
    ui.cloudBusy = true;
    ui.cloudError = '';
    ui.cloudStatus = '';
    renderCloudModal();
    try {
      let result;
      if (temp) {
        result = ui.cloudTab === 'register'
          ? await CLOUD.signUpTemp(username, password)
          : await CLOUD.signInTemp(username, password);
      } else {
        result = ui.cloudTab === 'register'
          ? await CLOUD.signUp(email, password)
          : await CLOUD.signIn(email, password);
      }
      cloudPushed = {};
      const localOnly = cloudSyncMode() === 'local';
      const tempAccountJustCreated = temp && ui.cloudTab === 'register';
      if (result && result.needsConfirmation) {
        ui.cloudTab = 'login';
        ui.cloudStatus = t('accountConfirmEmail');
        return;
      }
      els.cloudPasswordInput.value = '';
      setCloudPasswordVisible(false);
      ui.cloudStatus = localOnly
        ? t(tempAccountJustCreated ? 'accountTempCreatedLocal' : 'accountLoginSuccessLocal')
        : t(tempAccountJustCreated ? 'accountTempCreated' : 'accountLoginSuccess');
      updateAccountButton();
      renderCloudModal();
      await syncCloud('full', true);
    } catch (err) {
      ui.cloudError = cloudErrorText(err);
      ui.cloudStatus = '';
    } finally {
      ui.cloudBusy = false;
      updateAccountButton();
      renderCloudModal();
    }
  }

  async function saveCloudConfig() {
    if (!CLOUD || ui.cloudBusy) return;
    const url = els.cloudUrlInput.value.trim();
    const anonKey = els.cloudKeyInput.value.trim();
    if (!url || !anonKey) {
      ui.cloudError = t('accountConfigInvalid');
      renderCloudModal();
      return;
    }
    ui.cloudBusy = true;
    ui.cloudError = '';
    renderCloudModal();
    try {
      CLOUD.saveConfig({ url: url, anonKey: anonKey });
      cloudPushed = {};
      ui.cloudSetupOpen = false;
      ui.cloudStatus = t('accountConfigSaved');
      updateAccountButton();
    } catch (err) {
      ui.cloudError = cloudErrorText(err);
    } finally {
      ui.cloudBusy = false;
      renderCloudModal();
    }
  }

  async function handleCloudSignOut() {
    if (!CLOUD || ui.cloudBusy) return;
    ui.cloudBusy = true;
    ui.cloudError = '';
    renderCloudModal();
    try {
      await CLOUD.signOut();
      cloudPushed = {};
      ui.cloudTab = 'login';
      ui.cloudStatus = '';
      ui.cloudError = '';
    } catch (err) {
      ui.cloudError = cloudErrorText(err);
    } finally {
      ui.cloudBusy = false;
      updateAccountButton();
      renderCloudModal();
      UI.toast(t('accountSignedOut'), 'info');
    }
  }

  function showCloudConfig() {
    ui.cloudSetupOpen = true;
    ui.cloudError = '';
    renderCloudModal();
  }

  function copyCloudSql() {
    if (!CLOUD) return;
    UI.copyText(CLOUD.setupSql).then(function (ok) {
      UI.toast(ok ? t('copied') : t('copyFailed'), ok ? 'success' : 'info');
    }).catch(function () {
      UI.toast(t('copyFailed'), 'info');
    });
  }

  function bindCloudEvents() {
    $$('[data-cloud-tab]').forEach(function (button) {
      button.addEventListener('click', function () {
        setCloudTab(button.getAttribute('data-cloud-tab'));
      });
    });
    $$('[data-cloud-kind]').forEach(function (button) {
      button.addEventListener('click', function () {
        setCloudKind(button.getAttribute('data-cloud-kind'));
      });
    });
    $$('[data-cloud-sync-mode]').forEach(function (button) {
      button.addEventListener('click', function () {
        setCloudSyncMode(button.getAttribute('data-cloud-sync-mode'));
      });
    });
    if (els.cloudPasswordToggle) els.cloudPasswordToggle.addEventListener('click', toggleCloudPasswordVisible);
    if (els.cloudAuthForm) els.cloudAuthForm.addEventListener('submit', handleCloudAuth);
    $$('[data-oauth-provider]').forEach(function (button) {
      button.addEventListener('click', function () {
        if (!CLOUD || !CLOUD.startOAuth) return;
        try {
          ui.cloudError = '';
          CLOUD.startOAuth(button.getAttribute('data-oauth-provider'));
        } catch (err) {
          ui.cloudError = t(err && err.code === 'NOT_CONFIGURED' ? 'accountNeedsConfig' : 'accountError');
          renderCloudModal();
        }
      });
    });
    if (els.cloudSaveConfigBtn) els.cloudSaveConfigBtn.addEventListener('click', saveCloudConfig);
    if (els.cloudCopySqlBtn) els.cloudCopySqlBtn.addEventListener('click', copyCloudSql);
    if (els.cloudSyncBtn) els.cloudSyncBtn.addEventListener('click', function () { syncCloud('full', false); });
    if (els.cloudSignOutBtn) els.cloudSignOutBtn.addEventListener('click', handleCloudSignOut);
    if (els.cloudChangeConfigBtn) els.cloudChangeConfigBtn.addEventListener('click', showCloudConfig);
    if (els.cloudChangeConfigBtn2) els.cloudChangeConfigBtn2.addEventListener('click', showCloudConfig);
    if (CLOUD && CLOUD.onChange) {
      CLOUD.onChange(function () {
        updateAccountButton();
        if (document.getElementById('cloudModal') && document.getElementById('cloudModal').classList.contains('is-open')) {
          renderCloudModal();
        }
      });
    }
  }

  function cloudRowTimestamp(row) {
    const rowTs = Date.parse(row && row.updated_at) || 0;
    const payload = (row && row.payload) || {};
    const deck = payload.deck || payload;
    const payloadTs = Number(payload.deletedAt || payload.updatedAt || (deck && deck.updatedAt)) || 0;
    return Math.max(rowTs, payloadTs);
  }

  function normalizeCloudDeck(row, fallbackTimestamp) {
    const payload = (row && row.payload) || {};
    const raw = payload.deck || payload;
    if (!raw || typeof raw !== 'object' || !raw.id) return null;
    const cards = Array.isArray(raw.cards) ? raw.cards : [];
    if (!cards.length) return null;
    const deck = clone(raw);
    deck.name = String(deck.name || 'Lektion');
    deck.description = String(deck.description || '');
    deck.createdAt = Number(deck.createdAt) || fallbackTimestamp || Date.now();
    deck.updatedAt = Number(deck.updatedAt) || fallbackTimestamp || Date.now();
    deck.progress = null;
    deck.cards = cards.map(function (card) {
      const type = card.type || 'normal_card';
      if (type === 'quiz_card' && Array.isArray(card.options) && card.options.length >= 2) {
        const options = card.options.map(function (option) { return String(option == null ? '' : option).trim(); });
        const correctIndex = Math.max(0, Math.min(options.length - 1, Number(card.correctIndex) || 0));
        return {
          id: card.id || KK.uid('card'),
          type: 'quiz_card',
          front: String(card.front != null ? card.front : (card.question || '')).trim(),
          back: options[correctIndex] || String(card.back != null ? card.back : (card.answer || '')).trim(),
          options: options,
          correctIndex: correctIndex
        };
      }
      return {
        id: card.id || KK.uid('card'),
        type: type,
        front: String(card.front != null ? card.front : (card.question || '')).trim(),
        back: String(card.back != null ? card.back : (card.answer || '')).trim()
      };
    }).filter(function (card) {
      return card.front && card.back;
    });
    return deck.cards.length ? deck : null;
  }

  function cloudLiveRow(deck, userId) {
    const timestamp = deckUpdatedAt(deck) || Date.now();
    return {
      user_id: userId,
      deck_id: deck.id,
      payload: { deck: deck },
      updated_at: new Date(timestamp).toISOString(),
      deleted: false
    };
  }

  function cloudTombRow(id, timestamp, userId) {
    return {
      user_id: userId,
      deck_id: id,
      payload: { deleted: true, deletedAt: timestamp },
      updated_at: new Date(timestamp || Date.now()).toISOString(),
      deleted: true
    };
  }

  function mergeCloudRows(rows, userId) {
    const remoteById = {};
    (rows || []).forEach(function (row) {
      if (row && row.deck_id) remoteById[row.deck_id] = row;
    });
    const push = {};
    const localById = {};
    state.decks.forEach(function (deck) { localById[deck.id] = deck; });
    let changed = false;

    function queueLive(deck) {
      push['deck:' + deck.id] = cloudLiveRow(deck, userId);
    }
    function queueTomb(id, timestamp) {
      push['tomb:' + id] = cloudTombRow(id, timestamp, userId);
    }

    Object.keys(remoteById).forEach(function (id) {
      const row = remoteById[id];
      const remoteTs = cloudRowTimestamp(row);
      const local = localById[id];

      if (row.deleted) {
        const existingTomb = Number(state.deletedDecks[id] || 0);
        const tombTs = Math.max(existingTomb, remoteTs);
        if (tombTs) state.deletedDecks[id] = tombTs;
        if (local) {
          if (deckUpdatedAt(local) > remoteTs) {
            delete state.deletedDecks[id];
            queueLive(local);
          } else {
            state.decks = state.decks.filter(function (deck) { return deck.id !== id; });
            delete localById[id];
            changed = true;
          }
        }
        if (Number(state.deletedDecks[id] || 0) > remoteTs) {
          queueTomb(id, state.deletedDecks[id]);
        }
        return;
      }

      const remoteDeck = normalizeCloudDeck(row, remoteTs);
      if (!remoteDeck) return;

      if (!local) {
        const tomb = Number(state.deletedDecks[id] || 0);
        if (tomb && tomb >= remoteTs) {
          queueTomb(id, tomb);
        } else {
          state.decks.push(remoteDeck);
          localById[id] = remoteDeck;
          delete state.deletedDecks[id];
          changed = true;
        }
        return;
      }

      const localTs = deckUpdatedAt(local);
      const tomb = Number(state.deletedDecks[id] || 0);
      if (tomb && tomb >= remoteTs && tomb >= localTs) {
        state.decks = state.decks.filter(function (deck) { return deck.id !== id; });
        delete localById[id];
        changed = true;
        queueTomb(id, tomb);
      } else if (remoteTs > localTs) {
        const index = state.decks.findIndex(function (deck) { return deck.id === id; });
        if (index !== -1) state.decks[index] = remoteDeck;
        localById[id] = remoteDeck;
        delete state.deletedDecks[id];
        changed = true;
      } else if (localTs > remoteTs) {
        queueLive(local);
      }
    });

    state.decks.slice().forEach(function (deck) {
      if (remoteById[deck.id]) return;
      const tomb = Number(state.deletedDecks[deck.id] || 0);
      if (tomb && tomb >= deckUpdatedAt(deck)) {
        state.decks = state.decks.filter(function (item) { return item.id !== deck.id; });
        changed = true;
      } else {
        queueLive(deck);
      }
    });

    Object.keys(state.deletedDecks).forEach(function (id) {
      if (remoteById[id] || localById[id]) return;
      queueTomb(id, state.deletedDecks[id]);
    });

    return { push: Object.keys(push).map(function (key) { return push[key]; }), changed: changed };
  }

  function collectPushRows(userId) {
    const push = {};
    state.decks.forEach(function (deck) {
      const timestamp = deckUpdatedAt(deck);
      if (!cloudPushed[deck.id] || timestamp > cloudPushed[deck.id]) {
        push['deck:' + deck.id] = cloudLiveRow(deck, userId);
      }
    });
    Object.keys(state.deletedDecks).forEach(function (id) {
      const timestamp = Number(state.deletedDecks[id]) || 0;
      if (timestamp && timestamp > (cloudPushed['tomb:' + id] || 0)) {
        push['tomb:' + id] = cloudTombRow(id, timestamp, userId);
      }
    });
    return { push: Object.keys(push).map(function (key) { return push[key]; }), changed: false };
  }

  function refreshAfterCloudChange() {
    if (ui.studyDeckId && !deckById(ui.studyDeckId)) {
      resetStudy();
      if (ui.view === 'study') showView('library');
    }
    if (ui.editor && !ui.editor.dirty && !deckById(ui.editor.originalId)) {
      ui.editor = null;
      if (ui.view === 'editor') showView('library');
    }
    if (ui.view === 'library') renderLibrary();
  }

  async function syncCloud(mode, silent) {
    if (!CLOUD || !CLOUD.isConfigured()) {
      if (!silent) UI.toast(t('accountNeedsConfig'), 'info');
      return null;
    }
    if (!cloudSyncEnabled()) {
      if (!silent) UI.toast(t(CLOUD.hasSession() && CLOUD.isSyncEnabled && !CLOUD.isSyncEnabled() ? 'accountSyncOff' : 'accountSignInFirst'), 'info');
      return null;
    }
    if (cloudSyncing) {
      // Laeuft schon ein Sync, nach dessen Ende noch einmal komplett abgleichen.
      if (mode === 'full') cloudSyncQueued = true;
      if (!silent) UI.toast(t('accountSyncing'), 'info');
      return null;
    }
    if (mode === 'full' && ui.editor && ui.editor.dirty) {
      if (!silent) UI.toast(t('accountSaveFirst'), 'info');
      return null;
    }

    cloudSyncing = true;
    cloudSyncQueued = false;
    ui.cloudError = '';
    if (document.getElementById('cloudModal') && document.getElementById('cloudModal').classList.contains('is-open')) {
      renderCloudModal();
    }

    try {
      if (!CLOUD.hasSession()) {
        const sessionError = new Error('SESSION_REQUIRED');
        sessionError.code = 'SESSION_REQUIRED';
        throw sessionError;
      }
      let user = CLOUD.getUser();
      if (!user || !user.id) user = await CLOUD.fetchUser();
      if (!user || !user.id) {
        const sessionError = new Error('SESSION_REQUIRED');
        sessionError.code = 'SESSION_REQUIRED';
        throw sessionError;
      }
      const rows = mode === 'full' ? await CLOUD.fetchLessons() : [];
      const result = mode === 'full' ? mergeCloudRows(rows, user.id) : collectPushRows(user.id);
      if (result.changed) saveState({ skipCloud: true });
      if (result.push.length) await CLOUD.upsertLessons(result.push);

      state.decks.forEach(function (deck) { cloudPushed[deck.id] = deckUpdatedAt(deck); });
      Object.keys(state.deletedDecks).forEach(function (id) {
        cloudPushed['tomb:' + id] = Number(state.deletedDecks[id]) || 0;
      });
      CLOUD.setLastSync(Date.now());
      if (ui.cloudError) ui.cloudError = '';
      ui.cloudStatus = t(state.decks.length === 1 ? 'accountSyncDoneOne' : 'accountSyncDone', { count: state.decks.length });
      if (result.changed) refreshAfterCloudChange();
      if (!silent) UI.toast(ui.cloudStatus, 'success');
      return { pushed: result.push.length, changed: result.changed, total: state.decks.length };
    } catch (err) {
      ui.cloudError = cloudErrorText(err);
      ui.cloudStatus = '';
      if (!silent) UI.toast(ui.cloudError, 'error');
      return null;
    } finally {
      cloudSyncing = false;
      updateAccountButton();
      if (document.getElementById('cloudModal') && document.getElementById('cloudModal').classList.contains('is-open')) {
        renderCloudModal();
      }
      if (cloudSyncQueued) {
        cloudSyncQueued = false;
        setTimeout(function () { syncCloud('full', true); }, 400);
      }
    }
  }

  /* ======================================================================
     Paket-Editor
     ====================================================================== */
  function openNewDeck() {
    ui.editor = {
      isNew: true,
      originalId: null,
      dirty: false,
      draft: {
        id: KK.uid('deck'),
        name: '',
        description: '',
        createdAt: Date.now(),
        progress: null,
        cards: [blankCard()]
      }
    };
    showView('editor');
  }

  function openNewQuiz() {
    ui.editor = {
      isNew: true,
      originalId: null,
      dirty: false,
      draft: {
        id: KK.uid('deck'),
        name: '',
        description: '',
        kind: 'quiz',
        createdAt: Date.now(),
        progress: null,
        cards: [blankQuizCard()]
      }
    };
    showView('editor');
  }

  function openDeckEditor(id) {
    const deck = deckById(id);
    if (!deck) return;
    ui.editor = {
      isNew: false,
      originalId: deck.id,
      dirty: false,
      draft: clone(deck)
    };
    ui.editor.draft.kind = isQuizDeck(deck) ? 'quiz' : 'cards';
    if (!Array.isArray(ui.editor.draft.cards)) ui.editor.draft.cards = [];
    ui.editor.draft.cards.forEach(function (card) {
      if (!card.id) card.id = KK.uid('card');
      if (!card.type) card.type = 'normal_card';
      if (card.type === 'quiz_card') {
        if (!Array.isArray(card.options) || card.options.length < 2) {
          card.options = [card.back || '', '', ''];
        }
        card.options = card.options.map(function (option) { return String(option == null ? '' : option); });
        card.correctIndex = Math.max(0, Math.min(card.options.length - 1, Number(card.correctIndex) || 0));
        card.back = card.options[card.correctIndex];
      }
    });
    showView('editor');
  }

  function renderEditor() {
    if (!ui.editor) {
      showView('library');
      return;
    }
    const draft = ui.editor.draft;
    const isQuiz = draft.kind === 'quiz';
    const titleKey = ui.editor.isNew
      ? (isQuiz ? 'editorTitleNewQuiz' : 'editorTitleNew')
      : (isQuiz ? 'editorTitleEditQuiz' : 'editorTitleEdit');
    els.editorTitle.textContent = t(titleKey);
    els.editorName.value = draft.name || '';
    els.editorDescription.value = draft.description || '';
    els.editorCardCount.textContent = isQuiz ? questionsLabel((draft.cards || []).length) : cardsLabel((draft.cards || []).length);
    els.editorSavedBadge.hidden = ui.editor.isNew || ui.editor.dirty;
    els.deleteDeckBtn.hidden = ui.editor.isNew;
    if (els.deleteDeckBtn) els.deleteDeckBtn.textContent = t(isQuiz ? 'deleteDeckQuiz' : 'deleteDeck');
    if (els.editorQuizHint) els.editorQuizHint.hidden = !isQuiz;
    if (els.editorEyebrow) els.editorEyebrow.textContent = t(isQuiz ? 'editorEyebrowQuiz' : 'editorEyebrow');
    if (els.editorDetailsTitle) els.editorDetailsTitle.textContent = t(isQuiz ? 'deckDetailsQuiz' : 'deckDetails');
    if (els.editorNameLabel) els.editorNameLabel.textContent = t(isQuiz ? 'deckNameQuiz' : 'deckName');
    if (els.editorName) els.editorName.placeholder = t(isQuiz ? 'deckNamePlaceholderQuiz' : 'deckNamePlaceholder');
    if (els.editorDescription) els.editorDescription.placeholder = t(isQuiz ? 'descriptionPlaceholderQuiz' : 'descriptionPlaceholder');
    const saveLabel = t(isQuiz ? 'saveDeckQuiz' : 'saveDeck');
    if (els.saveDeckTopBtn) els.saveDeckTopBtn.textContent = saveLabel;
    if (els.saveDeckBottomBtn) els.saveDeckBottomBtn.textContent = saveLabel;
    if (els.editorCardsTitle) els.editorCardsTitle.textContent = t(isQuiz ? 'questionsSection' : 'cardsSection');
    if (els.editorAddCardLabel) els.editorAddCardLabel.textContent = t(isQuiz ? 'addQuestion' : 'addCard');
    renderEditorCards();
  }

  function renderEditorCards() {
    const cards = ui.editor ? ui.editor.draft.cards || [] : [];
    const quizEditor = !!(ui.editor && ui.editor.draft.kind === 'quiz');
    if (!cards.length) {
      els.cardEditorList.innerHTML = [
        '<div class="editor-empty">',
        escape(t(quizEditor ? 'editorEmptyQuestions' : 'editorEmptyCards')),
        '<div style="margin-top:14px"><button class="btn btn--primary btn--sm" type="button" data-lubi-action="add-card">' + escape(t(quizEditor ? 'addQuestion' : 'addCard')) + '</button></div>',
        '</div>'
      ].join('');
      return;
    }
    els.cardEditorList.innerHTML = cards.map(function (card, index) {
      const isQuiz = card.type === 'quiz_card' && Array.isArray(card.options);
      const fields = isQuiz
        ? [
          '    <textarea data-field="front" rows="2" placeholder="' + escape(t('quizQuestionPlaceholder')) + '" aria-label="' + escape(t('quizQuestion')) + '">' + escape(card.front) + '</textarea>',
          '    <div class="quiz-editor-options">',
          card.options.map(function (option, optionIndex) {
            const checked = optionIndex === (Number(card.correctIndex) || 0) ? ' checked' : '';
            return [
              '      <label class="quiz-editor-option">',
              '        <input type="radio" name="quiz-correct-' + escape(card.id) + '" data-quiz-correct="' + escape(card.id) + '" value="' + optionIndex + '"' + checked + ' aria-label="' + escape(t('quizCorrectOption')) + '">',
              '        <span class="quiz-editor-option__key">' + String.fromCharCode(65 + optionIndex) + '</span>',
              '        <input class="input" type="text" data-quiz-option="' + optionIndex + '" value="' + escape(option) + '" placeholder="' + escape(t('quizOption', { label: String.fromCharCode(65 + optionIndex) })) + '">',
              '      </label>'
            ].join('');
          }).join(''),
          '    </div>'
        ].join('')
        : [
          '    <textarea data-field="front" rows="2" placeholder="' + escape(t('frontPlaceholder')) + '" aria-label="' + escape(t('frontLanguage')) + '">' + escape(card.front) + '</textarea>',
          '    <textarea data-field="back" rows="2" placeholder="' + escape(t('backPlaceholder')) + '" aria-label="' + escape(t('backLanguage')) + '">' + escape(card.back) + '</textarea>'
        ].join('');
      return [
        '<div class="card-editor-row' + (isQuiz ? ' card-editor-row--quiz' : '') + '" data-lubi-card-id="' + card.id + '">',
        '  <span class="card-editor-row__num">' + (index + 1) + (isQuiz ? '<span class="card-editor-row__quiz">' + escape(t('quizBadge')) + '</span>' : '') + '</span>',
        '  <div class="card-editor-row__fields">',
        fields,
        '  </div>',
        '  <button class="icon-btn icon-btn--danger card-editor-row__delete" type="button" data-lubi-action="delete-editor-card" data-card-id="' + card.id + '" title="' + escape(t('deleteCard')) + '" aria-label="' + escape(t('deleteCard')) + '">' + icon('trash') + '</button>',
        '</div>'
      ].join('');
    }).join('');
  }

  function markEditorDirty() {
    if (!ui.editor) return;
    ui.editor.dirty = true;
    els.editorSavedBadge.hidden = true;
    els.editorCardCount.textContent = ui.editor.draft.kind === 'quiz'
      ? questionsLabel((ui.editor.draft.cards || []).length)
      : cardsLabel((ui.editor.draft.cards || []).length);
  }

  function handleCardEditorInput(event) {
    const field = event.target.getAttribute && event.target.getAttribute('data-field');
    const quizOption = event.target.getAttribute && event.target.getAttribute('data-quiz-option');
    if ((!field && quizOption == null) || !ui.editor) return;
    const row = event.target.closest('[data-lubi-card-id]');
    if (!row) return;
    const id = row.getAttribute('data-lubi-card-id');
    const card = (ui.editor.draft.cards || []).find(function (item) { return item.id === id; });
    if (!card) return;
    if (quizOption != null) {
      const optionIndex = parseInt(quizOption, 10);
      if (!Array.isArray(card.options)) card.options = [];
      card.options[optionIndex] = event.target.value;
      if (optionIndex === (Number(card.correctIndex) || 0)) card.back = event.target.value;
    } else {
      card[field] = event.target.value;
    }
    row.classList.remove('is-invalid');
    markEditorDirty();
  }

  function handleQuizCorrectChange(event) {
    const input = event.target.closest && event.target.closest('[data-quiz-correct]');
    if (!input || !ui.editor) return;
    const id = input.getAttribute('data-quiz-correct');
    const card = (ui.editor.draft.cards || []).find(function (item) { return item.id === id; });
    if (!card) return;
    const optionIndex = parseInt(input.value, 10);
    if (!Array.isArray(card.options) || optionIndex < 0 || optionIndex >= card.options.length) return;
    card.correctIndex = optionIndex;
    card.back = card.options[optionIndex];
    markEditorDirty();
  }

  function addEditorCard() {
    if (!ui.editor) return;
    const draft = ui.editor.draft;
    const quiz = draft.kind === 'quiz'
      || ((draft.cards || []).length > 0 && draft.cards.every(function (card) { return card.type === 'quiz_card'; }));
    draft.cards.push(quiz ? blankQuizCard() : blankCard());
    markEditorDirty();
    renderEditorCards();
    const rows = $$('.card-editor-row', els.cardEditorList);
    const last = rows[rows.length - 1];
    if (last) {
      const textarea = last.querySelector('textarea[data-field="front"]');
      if (textarea) textarea.focus();
    }
  }

  function deleteEditorCard(id) {
    if (!ui.editor) return;
    ui.editor.draft.cards = ui.editor.draft.cards.filter(function (card) { return card.id !== id; });
    markEditorDirty();
    renderEditorCards();
  }

  function saveEditor() {
    if (!ui.editor) return;
    const draft = ui.editor.draft;
    const name = String(draft.name || '').trim();
    if (!name) {
      UI.toast(t('deckNameRequired'), 'error');
      els.editorName.focus();
      return;
    }
    const cleaned = [];
    let invalid = false;
    (draft.cards || []).forEach(function (card) {
      const front = String(card.front || '').trim();
      if (card.type === 'quiz_card') {
        const options = (Array.isArray(card.options) ? card.options : []).map(function (option) {
          return String(option || '').trim();
        });
        if (!front && options.every(function (option) { return !option; })) return;
        if (!front || options.length < 2 || options.some(function (option) { return !option; })) {
          invalid = true;
          const row = $('[data-lubi-card-id="' + card.id + '"]', els.cardEditorList);
          if (row) row.classList.add('is-invalid');
          return;
        }
        let correctIndex = Math.max(0, Math.min(options.length - 1, Number(card.correctIndex) || 0));
        cleaned.push({
          id: card.id,
          type: 'quiz_card',
          front: front,
          back: options[correctIndex],
          options: options,
          correctIndex: correctIndex
        });
        return;
      }
      const back = String(card.back || '').trim();
      if (!front && !back) return;
      if (!front || !back) {
        invalid = true;
        const row = $('[data-lubi-card-id="' + card.id + '"]', els.cardEditorList);
        if (row) row.classList.add('is-invalid');
        return;
      }
      cleaned.push({ id: card.id, type: card.type || 'normal_card', front: front, back: back });
    });
    if (!cleaned.length && !invalid) {
      UI.toast(t('cardsRequired'), 'error');
      return;
    }
    if (invalid) {
      UI.toast(t('incompleteCards'), 'error');
      const firstInvalid = $('.card-editor-row.is-invalid textarea', els.cardEditorList);
      if (firstInvalid) firstInvalid.focus();
      return;
    }

    let savedDeck;
    const now = Date.now();
    const deckKind = cleaned.length && cleaned.every(function (card) { return card.type === 'quiz_card'; }) ? 'quiz' : 'cards';
    if (ui.editor.isNew) {
      savedDeck = {
        id: draft.id || KK.uid('deck'),
        name: name,
        description: String(draft.description || '').trim(),
        kind: deckKind,
        createdAt: now,
        updatedAt: now,
        progress: null,
        cards: cleaned
      };
      delete state.deletedDecks[savedDeck.id];
      state.decks.push(savedDeck);
      ui.editor.isNew = false;
      ui.editor.originalId = savedDeck.id;
    } else {
      savedDeck = deckById(ui.editor.originalId);
      if (!savedDeck) {
        ui.editor = null;
        showView('library');
        return;
      }
      savedDeck.name = name;
      savedDeck.description = String(draft.description || '').trim();
      savedDeck.kind = deckKind;
      savedDeck.cards = cleaned;
      savedDeck.progress = null;
      savedDeck.updatedAt = now;
      delete state.deletedDecks[savedDeck.id];
    }
    ui.editor.draft = clone(savedDeck);
    ui.editor.dirty = false;
    saveState();
    renderEditor();
    UI.toast(t(draft.kind === 'quiz' ? 'deckSavedQuiz' : 'deckSaved'));
  }

  async function deleteCurrentDeck() {
    if (!ui.editor) return;
    if (ui.editor.isNew) {
      ui.editor = null;
      showView('library');
      return;
    }
    const deck = deckById(ui.editor.originalId);
    if (!deck) return;
    const quizDeck = deck.kind === 'quiz';
    const ok = await UI.confirm({
      title: t(quizDeck ? 'deleteDeckTitleQuiz' : 'deleteDeckTitle'),
      message: t(quizDeck ? 'deleteDeckTextQuiz' : 'deleteDeckText', { name: deck.name }),
      confirmText: t('deleteDeckConfirm'),
      cancelText: t('cancel'),
      danger: true
    });
    if (!ok) return;
    markDeckDeleted(deck.id);
    state.decks = state.decks.filter(function (item) { return item.id !== deck.id; });
    saveState();
    ui.editor = null;
    showView('library');
    UI.toast(t(quizDeck ? 'deckDeletedQuiz' : 'deckDeleted'));
  }

  async function handleEditorBack() {
    const ok = await confirmLeaveEditor();
    if (!ok) return;
    showView('library');
  }

  /* Zentrale Navigation fuer Kopfzeile, Logo und Handy-Leiste. */
  async function requestNavigation(name) {
    if (name === 'library' || name === 'test') {
      if (ui.study && ui.study.active) {
        const leftStudy = await handleStudyBack();
        if (leftStudy === false) return;
      }
      if (ui.test && ui.test.active) {
        if (name === 'library') {
          const leftTest = await handleTestBack();
          if (leftTest === false) return;
        } else {
          // "Test" erneut gedrueckt, waehrend ein Test laeuft: zurueck zur
          // Test-Uebersicht (mit Nachfrage, damit nichts verloren geht).
          const ok = await UI.confirm({
            title: t('testExitTitle'),
            message: t('testExitText'),
            confirmText: t('testToOverview'),
            cancelText: t('stay'),
            danger: false
          });
          if (!ok) return;
          resetTest();
        }
      }
      if (ui.editor) {
        const ok = await confirmLeaveEditor();
        if (!ok) return;
      }
      resetStudy();
      if (name === 'test') {
        showTestSetup();
      } else {
        resetTest();
        showView('library');
      }
      return;
    }
    showView(name);
  }

  async function confirmLeaveEditor() {
    if (ui.editor && ui.editor.dirty) {
      const ok = await UI.confirm({
        title: t('discardTitle'),
        message: t('discardText'),
        confirmText: t('discard'),
        cancelText: t('cancel'),
        danger: true
      });
      if (!ok) return false;
    }
    ui.editor = null;
    return true;
  }

  /* ======================================================================
     Events
     ====================================================================== */
  function bindEvents() {
    document.addEventListener('click', function (event) {
      const nav = event.target.closest('[data-lubi-nav]');
      if (nav) {
        requestNavigation(nav.getAttribute('data-lubi-nav'));
        return;
      }
      const actionEl = event.target.closest('[data-lubi-action]');
      if (!actionEl) return;
      const action = actionEl.getAttribute('data-lubi-action');
      const id = actionEl.getAttribute('data-id');
      switch (action) {
        case 'go-library': requestNavigation('library'); break;
        case 'toggle-lang': setLocale(state.locale === 'de' ? 'en' : 'de'); break;
        case 'set-lang': setLocale($('#uiLangSelect') ? $('#uiLangSelect').value : state.locale); break;
        case 'open-ai': openAiModal(); break;
        case 'open-import': openImportModal(); break;
        case 'open-account': openCloudModal(); break;
        case 'new-deck': openNewDeck(); break;
        case 'new-quiz': openNewQuiz(); break;
        case 'scroll-quiz-create': scrollToQuizCreate(); break;
        case 'scroll-quiz-json': scrollToQuizJson(true); break;
        case 'edit-deck': openDeckEditor(id); break;
        case 'study-deck': openStudy(id); break;
        case 'test-deck': openTestWithDeck(id); break;
        case 'export-deck': openExport(id); break;
        case 'delete-deck-from-card': deleteDeckById(id); break;
        case 'study-back': handleStudyBack(); break;
        case 'study-goal-down': adjustGoal(-1); break;
        case 'study-goal-up': adjustGoal(1); break;
        case 'study-again': ui.studyFinishStats = null; renderStudy(); break;
        case 'test-back': handleTestBack(); break;
        case 'test-select-all': toggleSelectAllDecks(); break;
        case 'test-new': showTestSetup(); break;
        case 'test-next': nextTestQuestion(); break;
        case 'download-all-lub': downloadAllLessonsLub(); break;
        case 'editor-back': handleEditorBack(); break;
        case 'add-card': addEditorCard(); break;
        case 'delete-editor-card': deleteEditorCard(actionEl.getAttribute('data-card-id')); break;
        case 'save-deck': saveEditor(); break;
        case 'delete-deck': deleteCurrentDeck(); break;
        case 'install-app': requestInstall(); break;
        case 'toggle-theme': toggleTheme(); break;
        case 'theme-auto': selectTheme('auto'); break;
        case 'theme-light': selectTheme('light'); break;
        case 'theme-dark': selectTheme('dark'); break;
      }
    });

    els.deckSearch.addEventListener('input', UI.debounce(function () {
      ui.search = els.deckSearch.value;
      renderDeckGrid();
    }, 120));

    const langSelect = $('#uiLangSelect');
    if (langSelect) {
      langSelect.addEventListener('change', function () {
        setLocale(langSelect.value);
      });
    }

    if (els.backupChooseBtn) els.backupChooseBtn.addEventListener('click', chooseBackupDir);
    if (els.backupNowBtn) els.backupNowBtn.addEventListener('click', function () { runBackup(true); });
    if (els.backupForgetBtn) els.backupForgetBtn.addEventListener('click', forgetBackupDir);

    els.studyRevealBtn.addEventListener('click', revealStudyAnswer);
    els.studyWrongBtn.addEventListener('click', function () { gradeStudy(false); });
    els.studyRightBtn.addEventListener('click', function () { gradeStudy(true); });
    els.startStudyBtn.addEventListener('click', startStudy);
    els.studyShuffle.addEventListener('change', function () {
      ui.studySettings.shuffle = els.studyShuffle.checked;
    });
    els.studyDirection.addEventListener('click', function (event) {
      const button = event.target.closest('[data-study-direction]');
      if (!button) return;
      ui.studySettings.direction = button.getAttribute('data-study-direction');
      renderStudyDirectionButtons();
    });

    els.startTestBtn.addEventListener('click', startTest);
    els.testModeList.addEventListener('click', function (event) {
      const button = event.target.closest('[data-test-mode]');
      if (!button) return;
      ui.testSettings.mode = button.getAttribute('data-test-mode');
      renderTestSetup();
    });
    $('#testMaxPointsDown').addEventListener('click', function () { adjustTestMaxPoints(-1); });
    $('#testMaxPointsUp').addEventListener('click', function () { adjustTestMaxPoints(1); });
    $('#testMinPointsDown').addEventListener('click', function () { adjustTestMinPoints(-1); });
    $('#testMinPointsUp').addEventListener('click', function () { adjustTestMinPoints(1); });
    els.testEliminateToggle.addEventListener('change', function () {
      ui.testSettings.eliminate = !!els.testEliminateToggle.checked;
      renderTestSetup();
    });
    $('#testGoalDown').addEventListener('click', function () { adjustTestGoal(-1); });
    $('#testGoalUp').addEventListener('click', function () { adjustTestGoal(1); });
    els.testRevealBtn.addEventListener('click', revealTestAnswer);
    els.testRightBtn.addEventListener('click', function () { gradeSelfTest(true); });
    els.testWrongBtn.addEventListener('click', function () { gradeSelfTest(false); });
    els.testDirection.addEventListener('click', function (event) {
      const button = event.target.closest('[data-test-direction]');
      if (!button) return;
      ui.testSettings.direction = button.getAttribute('data-test-direction');
      renderTestDirectionButtons();
    });
    els.testCount.addEventListener('change', function () {
      ui.testSettings.count = els.testCount.value;
    });
    els.testDeckList.addEventListener('change', handleDeckCheckChange);
    if (els.testQuizOptions) {
      els.testQuizOptions.addEventListener('click', function (event) {
        const button = event.target.closest('[data-quiz-index]');
        if (!button) return;
        answerQuiz(parseInt(button.getAttribute('data-quiz-index'), 10));
      });
    }
    els.testAnswerForm.addEventListener('submit', function (event) {
      event.preventDefault();
      submitTestAnswer(els.testAnswerInput.value, false);
    });
    $('#testDontKnow').addEventListener('click', function () {
      submitTestAnswer('', true);
    });
    els.retryMistakesBtn.addEventListener('click', retryMistakes);
    els.retryEliminatedBtn.addEventListener('click', retryEliminated);
    els.downloadLessonBtn.addEventListener('click', downloadEliminatedLesson);

    els.editorName.addEventListener('input', function () {
      if (!ui.editor) return;
      ui.editor.draft.name = els.editorName.value;
      markEditorDirty();
    });
    els.editorDescription.addEventListener('input', function () {
      if (!ui.editor) return;
      ui.editor.draft.description = els.editorDescription.value;
      markEditorDirty();
    });
    els.cardEditorList.addEventListener('input', handleCardEditorInput);
    els.cardEditorList.addEventListener('change', handleQuizCorrectChange);

    if (els.quizCreateBtn) els.quizCreateBtn.addEventListener('click', createQuizFromInput);
    if (els.quizCreateExampleBtn) els.quizCreateExampleBtn.addEventListener('click', insertQuizExample);
    if (els.quizCreateJson) {
      els.quizCreateJson.addEventListener('keydown', function (event) {
        if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
          event.preventDefault();
          createQuizFromInput();
        }
      });
    }

    bindImportEvents();
    bindAiEvents();
    bindExportEvents();
    bindCloudEvents();
    bindStudyGestures();
    setupInstall();

    if (els.installBannerClose) {
      els.installBannerClose.addEventListener('click', function () {
        markInstallDismissed();
        hideInstallBanner();
      });
    }
    if (els.installBannerAction) {
      els.installBannerAction.addEventListener('click', function () {
        if (!installPrompt) return;
        const prompt = installPrompt;
        installPrompt = null;
        hideInstallBanner();
        try {
          prompt.prompt();
          if (prompt.userChoice && prompt.userChoice.then) prompt.userChoice.then(function () {});
        } catch (_) {}
      });
    }

    document.addEventListener('keydown', handleKeyboard);
  }

  function bindStudyGestures() {
    const card = els.flashcard;
    if (!card) return;
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let lastY = 0;
    let tracking = false;
    let horizontal = false;
    let vertical = false;

    function resetCard() {
      card.classList.remove('is-swiping', 'swipe-left', 'swipe-right');
      card.style.transform = '';
    }

    card.addEventListener('touchstart', function (event) {
      if (!ui.study || !ui.study.active || ui.study.locked) return;
      if (event.touches.length !== 1) return;
      if (event.target.closest('button, a, input, textarea, select')) return;
      const touch = event.touches[0];
      startX = lastX = touch.clientX;
      startY = lastY = touch.clientY;
      tracking = true;
      horizontal = false;
      vertical = false;
      resetCard();
    }, { passive: true });

    card.addEventListener('touchmove', function (event) {
      if (!tracking) return;
      const touch = event.touches[0];
      lastX = touch.clientX;
      lastY = touch.clientY;
      const dx = lastX - startX;
      const dy = lastY - startY;
      if (!horizontal && !vertical) {
        if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.15) {
          horizontal = true;
          card.classList.add('is-swiping');
        } else if (Math.abs(dy) > 12) {
          vertical = true;
        }
      }
      if (!horizontal) return;
      if (event.cancelable) event.preventDefault();
      const limited = Math.max(-120, Math.min(120, dx));
      card.style.transform = 'translateX(' + limited + 'px) rotate(' + (limited / 42) + 'deg)';
      card.classList.toggle('swipe-right', dx > 10);
      card.classList.toggle('swipe-left', dx < -10);
    }, { passive: false });

    card.addEventListener('touchend', function () {
      if (!tracking) return;
      tracking = false;
      const dx = lastX - startX;
      const dy = lastY - startY;
      const wasHorizontal = horizontal;
      resetCard();
      if (!ui.study || !ui.study.active) return;
      if (wasHorizontal && Math.abs(dx) >= 60) {
        if (ui.study.revealed) gradeStudy(dx > 0);
        else revealStudyAnswer();
      } else if (!wasHorizontal && dy < -70 && !ui.study.revealed) {
        revealStudyAnswer();
      }
      horizontal = false;
      vertical = false;
    });

    card.addEventListener('touchcancel', function () {
      tracking = false;
      horizontal = false;
      vertical = false;
      resetCard();
    });
  }

  function handleKeyboard(event) {
    if (UI.isAnyModalOpen()) return;
    const tag = (event.target && event.target.tagName) || '';
    const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    if (ui.view === 'study' && ui.study && ui.study.active) {
      if (isTyping) return;
      if ((event.key === ' ' || event.key === 'Enter') && !ui.study.revealed) {
        event.preventDefault();
        revealStudyAnswer();
      } else if (ui.study.revealed && (event.key === 'ArrowLeft' || event.key === '1')) {
        event.preventDefault();
        gradeStudy(false);
      } else if (ui.study.revealed && (event.key === 'ArrowRight' || event.key === '2')) {
        event.preventDefault();
        gradeStudy(true);
      }
    }
    if (ui.view === 'test' && ui.test && ui.test.active && ui.test.mode !== 'type') {
      if (isTyping) return;
      const test = ui.test;
      if (test.submitted && (event.key === ' ' || event.key === 'Enter')) {
        event.preventDefault();
        nextTestQuestion();
      } else if (!test.submitted && !test.revealed && (event.key === ' ' || event.key === 'Enter')) {
        event.preventDefault();
        revealTestAnswer();
      } else if (!test.submitted && test.revealed && (event.key === 'ArrowLeft' || event.key === '1')) {
        event.preventDefault();
        gradeSelfTest(false);
      } else if (!test.submitted && test.revealed && (event.key === 'ArrowRight' || event.key === '2')) {
        event.preventDefault();
        gradeSelfTest(true);
      }
    }
  }

  // Auch wenn DOMContentLoaded bereits vorbei ist (z. B. wenn das Skript
  // aus dem Cache nachgeladen wurde), muss die App starten.
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    try { init(); } catch (err) { console.error(err); }
  }

  // Schliessen-Knoepfe direkt verdrahten, unabhaengig vom Start der App.
  try { if (window.UI && UI.init) UI.init(); } catch (err) { }

  const DECK_COLORS = ['#c2551d', '#e08a2e', '#b8442b', '#d9a23a', '#8f5a2b', '#a33c2e'];



})();
