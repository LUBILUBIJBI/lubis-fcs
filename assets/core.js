/* LUBI's Karteikarten – shared helpers, import parser and answer checking. */
(function () {
  'use strict';

  const LANGUAGE_NAMES = {
    de: { de: 'Deutsch', en: 'German' },
    en: { de: 'Englisch', en: 'English' },
    la: { de: 'Latein', en: 'Latin' },
    fr: { de: 'Französisch', en: 'French' },
    es: { de: 'Spanisch', en: 'Spanish' },
    it: { de: 'Italienisch', en: 'Italian' }
  };
  const LANGUAGE_ORDER = ['de', 'en', 'la', 'fr', 'es', 'it'];
  const LANG_ALIASES = {
    de: 'de', deutsch: 'de', german: 'de', ger: 'de', deu: 'de',
    en: 'en', englisch: 'en', english: 'en', eng: 'en',
    la: 'la', latein: 'la', latin: 'la', lat: 'la',
    fr: 'fr', französisch: 'fr', franzosisch: 'fr', french: 'fr', fra: 'fr',
    es: 'es', spanisch: 'es', spanish: 'es', spa: 'es',
    it: 'it', italienisch: 'it', italian: 'it', ita: 'it'
  };

  function uid(prefix) {
    const p = prefix || 'id';
    try {
      if (window.crypto && typeof window.crypto.randomUUID === 'function') {
        return p + '_' + window.crypto.randomUUID().replace(/-/g, '').slice(0, 12);
      }
    } catch (_) {}
    return p + '_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-5);
  }

  function firstString() {
    for (let i = 0; i < arguments.length; i += 1) {
      const v = arguments[i];
      if (typeof v === 'string' && v.trim()) return v.trim();
    }
    return '';
  }

  function normalizeLang(value, fallback) {
    const raw = String(value == null ? '' : value).toLowerCase().trim();
    if (!raw) return fallback || '';
    if (LANG_ALIASES[raw]) return LANG_ALIASES[raw];
    const base = raw.split(/[-_]/)[0];
    if (LANG_ALIASES[base]) return LANG_ALIASES[base];
    return fallback || '';
  }

  function languageName(code, locale) {
    const lang = LANGUAGE_NAMES[code];
    if (!lang) return String(code || '').toUpperCase();
    return lang[locale === 'en' ? 'en' : 'de'];
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
    });
  }

  function quizOptionsFrom(value) {
    const out = [];
    if (Array.isArray(value)) {
      value.forEach(function (item) {
        if (item && typeof item === 'object') {
          out.push(firstString(item.text, item.answer, item.option, item.value, item.label));
        } else {
          out.push(String(item == null ? '' : item).trim());
        }
      });
    } else if (value && typeof value === 'object') {
      const preferred = ['A', 'B', 'C', 'D'];
      const keys = preferred.filter(function (key) { return Object.prototype.hasOwnProperty.call(value, key); });
      const rest = Object.keys(value).filter(function (key) { return keys.indexOf(key) === -1; });
      keys.concat(rest).forEach(function (key) {
        const item = value[key];
        out.push(item && typeof item === 'object'
          ? firstString(item.text, item.answer, item.option, item.value, item.label)
          : String(item == null ? '' : item).trim());
      });
    }
    return out.filter(function (item) { return item !== ''; }).slice(0, 6);
  }

  function quizCorrectIndex(correct, options) {
    const count = options.length;
    if (!count) return -1;
    if (typeof correct === 'number' && isFinite(correct)) {
      const n = Math.floor(correct);
      if (n >= 0 && n < count) return n;
      if (n >= 1 && n <= count) return n - 1;
      return -1;
    }
    const raw = String(correct == null ? '' : correct).trim();
    if (!raw) return -1;
    const letter = /^([A-Za-z])(?:[).:\s-]|$)/.exec(raw);
    if (letter) {
      const index = letter[1].toUpperCase().charCodeAt(0) - 65;
      if (index >= 0 && index < count) return index;
    }
    if (/^\d+$/.test(raw)) {
      const n = parseInt(raw, 10);
      if (n >= 0 && n < count) return n;
      if (n >= 1 && n <= count) return n - 1;
    }
    const wanted = raw.toLowerCase();
    for (let i = 0; i < count; i += 1) {
      if (options[i].toLowerCase() === wanted) return i;
    }
    return -1;
  }

  function quizCardFrom(c, question) {
    const optionSource = c.answers != null ? c.answers
      : (c.options != null ? c.options
        : (c.choices != null ? c.choices
          : (c.answerOptions != null ? c.answerOptions : c.answer)));
    const options = quizOptionsFrom(optionSource);
    if (options.length < 2 || options.length > 6) return null;
    const correctSource = c.correct != null ? c.correct
      : (c.correctAnswer != null ? c.correctAnswer
        : (c.correct_answer != null ? c.correct_answer
          : (c.answerKey != null ? c.answerKey
            : (c.correct_answer_key != null ? c.correct_answer_key : c.solution))));
    const correctIndex = quizCorrectIndex(correctSource, options);
    if (correctIndex < 0) return null;
    return {
      type: 'quiz_card',
      front: question,
      back: options[correctIndex],
      options: options,
      correctIndex: correctIndex
    };
  }

  function looksLikeCard(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
    const c = raw.card && typeof raw.card === 'object' && !Array.isArray(raw.card) ? raw.card : raw;
    const question = firstString(c.front, c.question, c.term, c.source, c.word, c.prompt);
    if (question && quizCardFrom(c, question)) return true;
    return question !== '' &&
      firstString(c.back, c.answer, c.definition, c.translation, c.target, c.solution) !== '';
  }

  function extractCard(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const c = raw.card && typeof raw.card === 'object' && !Array.isArray(raw.card) ? raw.card : raw;
    const front = firstString(c.front, c.question, c.term, c.source, c.word, c.prompt);
    if (!front) return null;
    const quiz = quizCardFrom(c, front);
    if (quiz) return quiz;
    const back = firstString(c.back, c.answer, c.definition, c.translation, c.target, c.solution);
    if (!back) return null;
    return {
      type: firstString(c.type, raw.type) || 'normal_card',
      front: front,
      back: back
    };
  }

  function cardListFrom(raw) {
    if (!raw || typeof raw !== 'object') return [];
    if (Array.isArray(raw)) return raw;
    if (Array.isArray(raw.cards)) return raw.cards;
    if (Array.isArray(raw.questions)) return raw.questions;
    if (Array.isArray(raw.card)) return raw.card;
    if (raw.card && typeof raw.card === 'object') return [raw.card];
    if (raw.deck && typeof raw.deck === 'object' && Array.isArray(raw.deck.cards)) return raw.deck.cards;
    if (raw.deck && typeof raw.deck === 'object' && Array.isArray(raw.deck.questions)) return raw.deck.questions;
    if (looksLikeCard(raw)) return [raw];
    return [];
  }

  function buildDeck(raw, fallbackName) {
    if (!raw || typeof raw !== 'object') return null;
    const meta = raw.deck && typeof raw.deck === 'object' && !Array.isArray(raw.deck) ? raw.deck : raw;
    const name = firstString(meta.name, meta.title, meta.deckName, meta.deckName, fallbackName) || fallbackName || 'Import';
    const description = firstString(meta.description, meta.desc);
    const langFront = normalizeLang(firstString(meta.langFront, meta.frontLang, meta.sourceLang, meta.from, meta.languageFrom), 'de');
    const langBack = normalizeLang(firstString(meta.langBack, meta.backLang, meta.targetLang, meta.to, meta.languageTo), 'en');
    const cards = cardListFrom(raw).map(extractCard).filter(Boolean);
    if (!cards.length) return null;
    return {
      name: name,
      description: description,
      langFront: langFront || 'de',
      langBack: langBack || 'en',
      kind: cards.every(function (card) { return card.type === 'quiz_card'; }) ? 'quiz' : 'cards',
      cards: cards
    };
  }

  function parseJsonToDecks(input, fallbackName) {
    let data = input;
    if (typeof input === 'string') {
      const text = input.replace(/^\uFEFF/, '').trim();
      if (!text) {
        const empty = new Error('EMPTY');
        empty.code = 'EMPTY';
        throw empty;
      }
      try {
        data = JSON.parse(text);
      } catch (err) {
        const invalid = new Error('INVALID_JSON');
        invalid.code = 'INVALID_JSON';
        throw invalid;
      }
    }
    if (!data || typeof data !== 'object') {
      const invalid = new Error('INVALID_JSON');
      invalid.code = 'INVALID_JSON';
      throw invalid;
    }

    const decks = [];
    if (Array.isArray(data.decks)) {
      data.decks.forEach(function (item, index) {
        const deck = buildDeck(item, (fallbackName || 'Import') + ' ' + (index + 1));
        if (deck) decks.push(deck);
      });
    } else if (Array.isArray(data)) {
      const isDeckList = data.length > 0 && data.every(function (item) {
        return item && typeof item === 'object' && (Array.isArray(item.cards) || (item.deck && typeof item.deck === 'object'));
      });
      if (isDeckList) {
        data.forEach(function (item, index) {
          const deck = buildDeck(item, (fallbackName || 'Import') + ' ' + (index + 1));
          if (deck) decks.push(deck);
        });
      } else {
        const deck = buildDeck(data, fallbackName || 'Import');
        if (deck) decks.push(deck);
      }
    } else {
      const deck = buildDeck(data, fallbackName || 'Import');
      if (deck) decks.push(deck);
    }

    if (!decks.length) {
      const none = new Error('NO_CARDS');
      none.code = 'NO_CARDS';
      throw none;
    }
    return decks;
  }

  function serializeDeck(deck) {
    return {
      name: String(deck.name || ''),
      description: String(deck.description || ''),
      cards: (deck.cards || []).map(function (card) {
        if (card.type === 'quiz_card' && Array.isArray(card.options) && card.options.length >= 2) {
          const answers = {};
          card.options.forEach(function (option, index) {
            answers[String.fromCharCode(65 + index)] = String(option == null ? '' : option);
          });
          const correctIndex = Math.max(0, Math.min(card.options.length - 1, Number(card.correctIndex) || 0));
          return {
            type: 'quiz_card',
            question: String(card.front != null ? card.front : (card.question || '')),
            answers: answers,
            correct: String.fromCharCode(65 + correctIndex)
          };
        }
        return {
          type: card.type || 'normal_card',
          question: String(card.question != null ? card.question : (card.front || '')),
          answer: String(card.answer != null ? card.answer : (card.back || ''))
        };
      })
    };
  }

  function deckToJson(deck) {
    const serialized = serializeDeck(deck);
    if ((deck.cards || []).length && (deck.cards || []).every(function (card) { return card.type === 'quiz_card'; })) {
      return {
        deck: {
          name: serialized.name,
          description: serialized.description,
          type: 'quiz'
        },
        questions: serialized.cards.map(function (card) {
          return {
            question: card.question,
            answers: card.answers,
            correct: card.correct
          };
        })
      };
    }
    return {
      deck: {
        name: serialized.name,
        description: serialized.description
      },
      cards: serialized.cards
    };
  }

  function normalizeAnswer(value) {
    return String(value == null ? '' : value)
      .toLowerCase()
      .normalize('NFC')
      .replace(/[’‘`´]/g, "'")
      .replace(/[‐‑‒–—]/g, '-')
      .replace(/[^\p{L}\p{N}\s'-]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function stripArticle(value) {
    return String(value || '').replace(/^(der|die|das|den|dem|des|ein|eine|einen|einem|einer|eines|the|a|an)\s+/i, '').trim();
  }

  function answerVariants(expected) {
    const raw = String(expected || '').trim();
    if (!raw) return [];
    const variants = new Set([raw]);
    if (/\([^)]*\)/.test(raw)) {
      variants.add(raw.replace(/\s*\([^)]*\)\s*/g, ' ').trim());
    }
    raw.split(/\s*(?:\/|\||;)\s*/).forEach(function (part) {
      if (part.trim()) variants.add(part.trim());
    });
    if (raw.indexOf(',') !== -1) {
      raw.split(/\s*,\s*/).forEach(function (part) {
        if (part.trim()) variants.add(part.trim());
      });
    }
    const base = Array.from(variants);
    base.forEach(function (part) {
      const stripped = stripArticle(part);
      if (stripped) variants.add(stripped);
    });
    return Array.from(variants).map(normalizeAnswer).filter(Boolean);
  }

  function isAnswerCorrect(userAnswer, expectedAnswer) {
    const normalizedUser = normalizeAnswer(userAnswer);
    if (!normalizedUser) return false;
    const variants = answerVariants(expectedAnswer);
    if (variants.indexOf(normalizedUser) !== -1) return true;
    const strippedUser = normalizeAnswer(stripArticle(userAnswer));
    if (strippedUser && variants.indexOf(strippedUser) !== -1) return true;
    const transliterated = normalizedUser
      .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
    if (transliterated !== normalizedUser) {
      return variants.some(function (variant) {
        return variant.replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss') === transliterated;
      });
    }
    return false;
  }

  function shuffleArray(array) {
    const copy = array.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function dateKey(date) {
    const d = date || new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function formatDate(timestamp, locale) {
    if (!timestamp) return '';
    try {
      return new Intl.DateTimeFormat(bcp47(locale), {
        day: '2-digit', month: 'short', year: 'numeric'
      }).format(new Date(timestamp));
    } catch (_) {
      return new Date(timestamp).toLocaleDateString();
    }
  }

  function formatDuration(ms) {
    const seconds = Math.max(0, Math.round(ms / 1000));
    if (seconds < 60) return seconds + ' s';
    const minutes = Math.floor(seconds / 60);
    const rest = seconds % 60;
    return minutes + ':' + String(rest).padStart(2, '0') + ' min';
  }

  function fileBaseName(filename) {
    return String(filename || 'Import').replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Import';
  }

  function sanitizeFilename(name) {
    return String(name || 'karteikarten')
      .trim()
      .replace(/[\\/:*?"<>|]+/g, '-')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 80) || 'karteikarten';
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  /* ======================================================================
     Interface languages
     ====================================================================== */
  const UI_LANGUAGES = [
    { code: 'de', label: 'Deutsch', short: 'DE', bcp47: 'de-DE' },
    { code: 'en', label: 'English', short: 'EN', bcp47: 'en-GB' },
    { code: 'zh', label: '中文', short: 'ZH', bcp47: 'zh-CN' },
    { code: 'es', label: 'Español', short: 'ES', bcp47: 'es-ES' },
    { code: 'fr', label: 'Français', short: 'FR', bcp47: 'fr-FR' },
    { code: 'it', label: 'Italiano', short: 'IT', bcp47: 'it-IT' },
    { code: 'tr', label: 'Türkçe', short: 'TR', bcp47: 'tr-TR' }
  ];
  const UI_LANGUAGE_CODES = UI_LANGUAGES.map(function (lang) { return lang.code; });

  function uiLanguage(code) {
    for (let i = 0; i < UI_LANGUAGES.length; i += 1) {
      if (UI_LANGUAGES[i].code === code) return UI_LANGUAGES[i];
    }
    for (let j = 0; j < UI_LANGUAGES.length; j += 1) {
      if (UI_LANGUAGES[j].code === 'en') return UI_LANGUAGES[j];
    }
    return UI_LANGUAGES[0];
  }

  function normalizeUiLocale(value) {
    const raw = String(value == null ? '' : value).toLowerCase().split(/[-_]/)[0];
    return UI_LANGUAGE_CODES.indexOf(raw) !== -1 ? raw : '';
  }

  // Geraetesprachen, fuer die es keine eigene Oberflaeche gibt, werden
  // einer verwandten Sprache zugeordnet. Alles andere startet auf Englisch.
  const RELATED_LOCALES = {
    de: ['da', 'de', 'fy', 'gsw', 'is', 'lb', 'nb', 'nl', 'nn', 'no', 'sv'],
    es: ['ca', 'es', 'eu', 'gl', 'pt'],
    fr: ['br', 'fr'],
    it: ['it', 'rm', 'sc'],
    tr: ['az', 'kk', 'tk', 'tr', 'uz'],
    zh: ['hak', 'wuu', 'yue', 'zh']
  };

  function relatedLocale(raw) {
    for (const key in RELATED_LOCALES) {
      if (RELATED_LOCALES[key].indexOf(raw) !== -1) return key;
    }
    return '';
  }

  function detectUiLocale() {
    const options = (navigator && navigator.languages) || [navigator && navigator.language] || [];
    const raw = [];
    for (let i = 0; i < options.length; i += 1) {
      const value = String(options[i] == null ? '' : options[i]).toLowerCase().split(/[-_]/)[0];
      if (value) raw.push(value);
    }
    for (let i = 0; i < raw.length; i += 1) {
      const found = normalizeUiLocale(raw[i]);
      if (found) return found;
    }
    for (let i = 0; i < raw.length; i += 1) {
      const related = relatedLocale(raw[i]);
      if (related) return related;
    }
    // Unbekannte Sprache: Englisch
    return 'en';
  }

  function bcp47(code) {
    return uiLanguage(normalizeUiLocale(code) || 'en').bcp47;
  }

  function pick(dict, code) {
    const locale = normalizeUiLocale(code) || 'de';
    if (dict[locale] != null) return dict[locale];
    if (dict.en != null) return dict.en;
    return dict.de != null ? dict.de : '';
  }

  window.KK = {
    LANGUAGE_NAMES: LANGUAGE_NAMES,
    LANGUAGE_ORDER: LANGUAGE_ORDER,
    UI_LANGUAGES: UI_LANGUAGES,
    UI_LANGUAGE_CODES: UI_LANGUAGE_CODES,
    uiLanguage: uiLanguage,
    normalizeUiLocale: normalizeUiLocale,
    detectUiLocale: detectUiLocale,
    bcp47: bcp47,
    pick: pick,
    uid: uid,
    normalizeLang: normalizeLang,
    languageName: languageName,
    escapeHtml: escapeHtml,
    parseJsonToDecks: parseJsonToDecks,
    serializeDeck: serializeDeck,
    deckToJson: deckToJson,
    normalizeAnswer: normalizeAnswer,
    isAnswerCorrect: isAnswerCorrect,
    shuffleArray: shuffleArray,
    dateKey: dateKey,
    formatDate: formatDate,
    formatDuration: formatDuration,
    fileBaseName: fileBaseName,
    sanitizeFilename: sanitizeFilename,
    clamp: clamp
  };
})();
