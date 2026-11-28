/* LUBI's Karteikarten – small shared UI helpers. */

(function () {

  'use strict';

  const openModals = [];

  let lastFocused = null;

  let confirmResolver = null;

  let confirmModal = null;

  function $(selector, root) {

    return (root || document).querySelector(selector);

  }

  function $$(selector, root) {

    return Array.prototype.slice.call((root || document).querySelectorAll(selector));

  }

  function escapeHtml(value) {

    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {

      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];

    });

  }

  function debounce(fn, delay) {

    let timer = 0;

    return function () {

      const args = arguments;

      const self = this;

      clearTimeout(timer);

      timer = setTimeout(function () { fn.apply(self, args); }, delay);

    };

  }

  function lockBody() {

    document.documentElement.classList.toggle('has-lubi-modal', openModals.length > 0);

    if (document.body.classList.contains('lubi-app')) {

      document.body.classList.toggle('has-modal', openModals.length > 0);

    }

  }

  function focusableIn(element) {

    return $$('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])', element)

      .filter(function (el) { return el.offsetParent !== null || el === document.activeElement; });

  }

  function openModal(id) {

    const modal = typeof id === 'string' ? document.getElementById(id) : id;

    if (!modal || openModals.indexOf(modal) !== -1) return;

    if (!openModals.length) lastFocused = document.activeElement;

    openModals.push(modal);

    modal.classList.add('is-open');

    modal.setAttribute('aria-hidden', 'false');

    lockBody();

    const target = modal.querySelector('[autofocus]') || focusableIn(modal)[0];

    if (target) {

      setTimeout(function () { try { target.focus(); } catch (_) {} }, 30);

    }

  }

  function closeModal(id) {

    const modal = typeof id === 'string' ? document.getElementById(id) : id;

    if (!modal) return;

    const index = openModals.indexOf(modal);

    if (index !== -1) openModals.splice(index, 1);

    modal.classList.remove('is-open');

    modal.setAttribute('aria-hidden', 'true');

    lockBody();

    if (!openModals.length && lastFocused && typeof lastFocused.focus === 'function') {

      try { lastFocused.focus(); } catch (_) {}

      lastFocused = null;

    }

  }

  function closeTopModal() {

    if (!openModals.length) return false;

    const modal = openModals[openModals.length - 1];

    if (modal === confirmModal) {

      resolveConfirm(false);

      return true;

    }

    closeModal(modal);

    return true;

  }

  function isAnyModalOpen() {

    return openModals.length > 0;

  }

  function ensureToastContainer() {

    let container = document.getElementById('toastContainer');

    if (!container) {

      container = document.createElement('div');

      container.id = 'toastContainer';

      container.className = 'toast-container lubi-toast-container';

      container.setAttribute('aria-live', 'polite');

      document.body.appendChild(container);

    }

    return container;

  }

  function toast(message, type) {

    if (!message) return;

    const container = ensureToastContainer();

    const el = document.createElement('div');

    el.className = 'toast lubi-toast toast--' + (type || 'success') + ' lubi-toast--' + (type || 'success');

    const mark = document.createElement('span');

    mark.className = 'toast__mark lubi-toast__mark';

    mark.textContent = type === 'error' ? '!' : type === 'info' ? 'i' : '✓';

    const text = document.createElement('span');

    text.className = 'toast__text lubi-toast__text';

    text.textContent = message;

    el.appendChild(mark);

    el.appendChild(text);

    container.appendChild(el);

    el.addEventListener('click', function () { el.remove(); });

    setTimeout(function () {

      el.classList.add('is-leaving');

      setTimeout(function () { el.remove(); }, 220);

    }, 3400);

  }

  function ensureConfirmModal() {

    if (confirmModal) return confirmModal;

    const backdrop = document.createElement('div');

    backdrop.className = 'modal-backdrop lubi-backdrop';

    backdrop.id = 'confirmModal';

    backdrop.setAttribute('aria-hidden', 'true');

    backdrop.innerHTML = [

      '<div class="modal modal--sm lubi-dialog" role="dialog" aria-modal="true" aria-labelledby="confirmTitle">',

      '  <button class="modal__close" type="button" data-confirm-cancel aria-label="Close">×</button>',

      '  <div class="modal__body">',

      '    <span class="modal__eyebrow" data-confirm-eyebrow></span>',

      '    <h2 class="modal__title lubi-dialog__title" id="confirmTitle"></h2>',

      '    <p class="modal__text lubi-dialog__text" id="confirmText"></p>',

      '  </div>',

      '  <div class="modal__footer lubi-dialog__actions">',

      '    <button class="btn btn--ghost" type="button" data-confirm-cancel id="confirmCancel"></button>',

      '    <button class="btn btn--danger" type="button" id="confirmOk"></button>',

      '  </div>',

      '</div>'

    ].join('');

    document.body.appendChild(backdrop);

    backdrop.addEventListener('click', function (event) {

      if (event.target === backdrop) resolveConfirm(false);

      if (event.target.closest('[data-confirm-cancel]')) resolveConfirm(false);

    });

    backdrop.querySelector('#confirmOk').addEventListener('click', function () { resolveConfirm(true); });

    backdrop.querySelector('#confirmCancel').addEventListener('click', function () { resolveConfirm(false); });

    confirmModal = backdrop;

    return backdrop;

  }

  function resolveConfirm(value) {

    if (!confirmModal) return;

    closeModal(confirmModal);

    const resolver = confirmResolver;

    confirmResolver = null;

    if (resolver) resolver(!!value);

  }

  function confirmDialog(options) {

    const opts = options || {};

    const modal = ensureConfirmModal();

    modal.querySelector('[data-confirm-eyebrow]').textContent = opts.eyebrow || '';

    modal.querySelector('#confirmTitle').textContent = opts.title || 'Sind Sie sicher?';

    modal.querySelector('#confirmText').textContent = opts.message || '';

    modal.querySelector('#confirmCancel').textContent = opts.cancelText || 'Abbrechen';

    const ok = modal.querySelector('#confirmOk');

    ok.textContent = opts.confirmText || 'Bestätigen';

    ok.className = 'btn ' + (opts.danger === false ? 'btn--primary' : 'btn--danger');

    openModal(modal);

    return new Promise(function (resolve) {

      confirmResolver = resolve;

    });

  }

  function copyText(text) {

    if (!text) return Promise.resolve(false);

    const clipboard = navigator.clipboard;

    if (clipboard && clipboard.writeText) {

      // Wichtig: writeText gibt eine Promise zurueck - bei fehlender

      // Berechtigung/unsicherem Kontext kann sie synchron werfen.

      try {

        return clipboard.writeText(text).then(function () { return true; }).catch(function () {

          return fallbackCopy(text);

        });

      } catch (_) {

        return Promise.resolve(fallbackCopy(text));

      }

    }

    return Promise.resolve(fallbackCopy(text));

  }

  // Kopiert einen Text aus der Seite selbst: markiert ihn und nutzt

  // die Browser-Kopiervorlage. Klappt auch, wenn die Zwischenablage-API

  // gesperrt ist - der Nutzer hat dann die Auswahl schon im Feld.

  function copyFromElement(element) {

    if (!element) return false;

    const selection = window.getSelection && window.getSelection();

    const range = document.createRange();

    try {

      range.selectNodeContents(element);

      selection.removeAllRanges();

      selection.addRange(range);

    } catch (_) {}

    let ok = false;

    try { ok = document.execCommand('copy'); } catch (_) { ok = false; }

    return ok;

  }

  function fallbackCopy(text) {

    const area = document.createElement('textarea');

    area.value = text;

    area.setAttribute('readonly', 'readonly');

    area.style.position = 'fixed';

    area.style.left = '-9999px';

    area.style.top = '0';

    document.body.appendChild(area);

    let ok = false;

    try {

      area.select();

      area.setSelectionRange(0, area.value.length);

      ok = document.execCommand('copy');

    } catch (_) {

      ok = false;

    }

    area.remove();

    return ok;

  }

  function downloadBlob(blob, filename) {

    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');

    a.href = url;

    a.download = filename;

    a.style.display = 'none';

    document.body.appendChild(a);

    a.click();

    a.remove();

    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);

  }

  function downloadText(text, filename, mime) {

    downloadBlob(new Blob([text], { type: mime || 'text/plain;charset=utf-8' }), filename);

  }

  function setButtonLoading(button, loading, loadingText) {

    if (!button) return;

    if (loading) {

      if (!button.dataset.originalHtml) button.dataset.originalHtml = button.innerHTML;

      button.disabled = true;

      button.classList.add('is-loading');

      if (loadingText) button.textContent = loadingText;

    } else {

      button.disabled = false;

      button.classList.remove('is-loading');

      if (button.dataset.originalHtml) {

        button.innerHTML = button.dataset.originalHtml;

        delete button.dataset.originalHtml;

      }

    }

  }

  // Bindet jeden Schliessen-Knopf direkt an seine Funktion. So haengt das
  // Schliessen nicht an der Klick-Kette der restlichen App.
  function bindCloseButtons(root) {
    const scope = root || document;
    const buttons = scope.querySelectorAll('[data-lubi-close], [data-confirm-cancel]');
    for (let i = 0; i < buttons.length; i++) {
      bindCloseButton(buttons[i]);
    }
    return buttons.length;
  }

  function bindCloseButton(button) {
    if (!button || button.getAttribute('data-lubi-close-bound') === '1') return;
    button.setAttribute('data-lubi-close-bound', '1');
    button.addEventListener('click', function (event) {
      event.preventDefault();
      event.stopPropagation();
      closeFromTarget(button);
    }, false);
    // Touch/Stift: manche Geraete liefern keinen Click nach Fokus-Wechsel
    button.addEventListener('pointerup', function (event) {
      if (event.pointerType === 'mouse') return;
      event.preventDefault();
      event.stopPropagation();
      closeFromTarget(button);
    }, false);
  }

  function closeFromTarget(target) {
    try {
      const modal = target && target.closest ? target.closest('.modal-backdrop') : null;
      if (!modal) return;
      if (modal === confirmModal) resolveConfirm(false);
      else closeModal(modal);
    } catch (_) {
      closeAll();
    }
  }

  function init() {
    bindCloseButtons(document);

    // Escape schliesst alles.
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' || event.key === 'Esc') {
        try { closeAll(); } catch (_) {}
        event.preventDefault();
      }
    });

    // Klick auf den dunklen Hintergrund schliesst ebenfalls.
    document.addEventListener('click', function (event) {
      try {
        const backdrop = event.target && event.target.closest ? event.target.closest('.modal-backdrop') : null;
        if (backdrop && event.target === backdrop && !backdrop.dataset.static) {
          if (backdrop === confirmModal) resolveConfirm(false);
          else closeModal(backdrop);
        }
      } catch (_) {}
    }, false);
  }

  // Schliesst alle Dialoge - auch solche, die nur noch per CSS sichtbar
  // sind. So kann kein Dialog haengen bleiben.
  function closeAll() {
    const visible = document.querySelectorAll('.modal-backdrop.is-open');
    for (let i = 0; i < visible.length; i++) {
      const el = visible[i];
      if (el === confirmModal) resolveConfirm(false);
      else closeModal(el);
      el.classList.remove('is-open');
      el.setAttribute('aria-hidden', 'true');
    }
    openModals.length = 0;
    try { lockBody(); } catch (_) {}
  }

  window.UI = {

    $: $,

    $$: $$,

    escapeHtml: escapeHtml,

    debounce: debounce,

    openModal: openModal,

    closeModal: closeModal,

    closeTopModal: closeTopModal,

    closeAll: closeAll,
    bindClose: bindCloseButtons,

    isAnyModalOpen: isAnyModalOpen,

    toast: toast,

    confirm: confirmDialog,

    copyText: copyText,

    copyFromElement: copyFromElement,

    downloadBlob: downloadBlob,

    downloadText: downloadText,

    setButtonLoading: setButtonLoading,

    init: init

  };

})();
