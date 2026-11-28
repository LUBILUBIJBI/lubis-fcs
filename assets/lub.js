/* LUBI's Karteikarten – .lub container.
   LUB1 = AES-GCM + PBKDF2 (modern browsers)
   LUB0 = lightweight binary obfuscation fallback
   Both formats are intentionally not human-readable. */
(function () {
  'use strict';

  const MAGIC_AES = 'LUB1';
  const MAGIC_XOR = 'LUB0';
  const VERSION = 1;
  const FLAG_PASSWORD = 1;
  const APP_SECRET = 'Karteikasten::lub::v1::8f3b1d7a::local-app-key';
  const PBKDF2_ITERATIONS = 150000;
  const HEADER_LENGTH = 34; // 4 magic + 1 version + 1 flags + 16 salt + 12 iv

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  function makeError(code, message) {
    const err = new Error(message || code);
    err.code = code;
    return err;
  }

  function toUint8(value) {
    if (value instanceof Uint8Array) return value;
    if (value instanceof ArrayBuffer) return new Uint8Array(value);
    if (ArrayBuffer.isView(value)) return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
    return new Uint8Array(value || []);
  }

  function randomBytes(length) {
    const bytes = new Uint8Array(length);
    if (window.crypto && typeof window.crypto.getRandomValues === 'function') {
      window.crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
    }
    return bytes;
  }

  function hasSubtle() {
    return !!(window.crypto && window.crypto.subtle && typeof window.crypto.subtle.importKey === 'function');
  }

  function magicOf(buffer) {
    const bytes = toUint8(buffer);
    if (bytes.length < 4) return '';
    return String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  }

  function inspectLub(buffer) {
    const bytes = toUint8(buffer);
    const magic = magicOf(bytes);
    if (magic !== MAGIC_AES && magic !== MAGIC_XOR) {
      throw makeError('NOT_LUB', 'Not a .lub file');
    }
    if (bytes.length < HEADER_LENGTH) {
      throw makeError('INVALID_LUB', 'Incomplete .lub file');
    }
    return {
      magic: magic,
      version: bytes[4],
      flags: bytes[5],
      passwordProtected: !!(bytes[5] & FLAG_PASSWORD),
      algorithm: magic === MAGIC_AES ? 'AES-GCM' : 'XOR'
    };
  }

  function isLubBuffer(buffer) {
    const magic = magicOf(buffer);
    return magic === MAGIC_AES || magic === MAGIC_XOR;
  }

  async function deriveAesKey(passphrase, salt) {
    const material = await window.crypto.subtle.importKey(
      'raw',
      encoder.encode(passphrase),
      'PBKDF2',
      false,
      ['deriveKey']
    );
    return window.crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: salt,
        iterations: PBKDF2_ITERATIONS,
        hash: 'SHA-256'
      },
      material,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  function fnv1a(bytes, seed) {
    let hash = (seed >>> 0) || 2166136261;
    for (let i = 0; i < bytes.length; i += 1) {
      hash ^= bytes[i];
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  }

  function xorKeyBytes(passphrase, salt, iv) {
    const passBytes = encoder.encode(passphrase);
    let state = 2166136261;
    state = fnv1a(passBytes, state);
    state = fnv1a(salt, state);
    state = fnv1a(iv, state);
    const key = new Uint8Array(32);
    let x = state || 0x9e3779b9;
    for (let i = 0; i < key.length; i += 1) {
      x ^= x << 13;
      x ^= x >>> 17;
      x ^= x << 5;
      key[i] = x & 255;
    }
    return key;
  }

  function xorStream(bytes, key, iv) {
    const out = new Uint8Array(bytes.length);
    let state = fnv1a(key, fnv1a(iv, 0x811c9dc5)) || 0x9e3779b9;
    for (let i = 0; i < bytes.length; i += 1) {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      out[i] = bytes[i] ^ (state & 255) ^ key[i % key.length];
    }
    return out;
  }

  function checksumBytes(plain, key) {
    const value = fnv1a(plain, fnv1a(key, 0x811c9dc5));
    return new Uint8Array([
      (value >>> 24) & 255,
      (value >>> 16) & 255,
      (value >>> 8) & 255,
      value & 255
    ]);
  }

  function buildHeader(magic, flags, salt, iv) {
    const header = new Uint8Array(HEADER_LENGTH);
    for (let i = 0; i < 4; i += 1) header[i] = magic.charCodeAt(i);
    header[4] = VERSION;
    header[5] = flags;
    header.set(salt, 6);
    header.set(iv, 22);
    return header;
  }

  function createPayload(decks) {
    return {
      format: 'lub',
      version: VERSION,
      app: 'LUBI .lub',
      exportedAt: new Date().toISOString(),
      decks: (decks || []).map(function (deck) {
        return window.KK.serializeDeck(deck);
      })
    };
  }

  async function encryptLub(decks, options) {
    const opts = options || {};
    const password = typeof opts.password === 'string' ? opts.password : '';
    const flags = password.length > 0 ? FLAG_PASSWORD : 0;
    const passphrase = password.length > 0 ? password : APP_SECRET;
    const salt = randomBytes(16);
    const iv = randomBytes(12);
    const payload = createPayload(decks);
    const plain = encoder.encode(JSON.stringify(payload));

    if (hasSubtle()) {
      const key = await deriveAesKey(passphrase, salt);
      let cipher;
      try {
        cipher = await window.crypto.subtle.encrypt(
          { name: 'AES-GCM', iv: iv, additionalData: encoder.encode(MAGIC_AES) },
          key,
          plain
        );
      } catch (err) {
        throw makeError('ENCRYPT_FAILED', 'Could not encrypt .lub file');
      }
      const header = buildHeader(MAGIC_AES, flags, salt, iv);
      const out = new Uint8Array(header.length + cipher.byteLength);
      out.set(header, 0);
      out.set(new Uint8Array(cipher), header.length);
      return out;
    }

    const key = xorKeyBytes(passphrase, salt, iv);
    const check = checksumBytes(plain, key);
    const body = new Uint8Array(check.length + plain.length);
    body.set(check, 0);
    body.set(plain, check.length);
    const cipher = xorStream(body, key, iv);
    const header = buildHeader(MAGIC_XOR, flags, salt, iv);
    const out = new Uint8Array(header.length + cipher.length);
    out.set(header, 0);
    out.set(cipher, header.length);
    return out;
  }

  async function decryptLub(buffer, password) {
    const bytes = toUint8(buffer);
    const info = inspectLub(bytes);
    if (info.version !== VERSION) {
      throw makeError('INVALID_LUB', 'Unsupported .lub version');
    }
    const pass = typeof password === 'string' ? password : '';
    if (info.passwordProtected && !pass) {
      throw makeError('PASSWORD_REQUIRED', 'Password required');
    }
    const passphrase = info.passwordProtected ? pass : APP_SECRET;
    const salt = bytes.slice(6, 22);
    const iv = bytes.slice(22, 34);
    const cipher = bytes.slice(HEADER_LENGTH);

    if (info.magic === MAGIC_AES) {
      if (!hasSubtle()) {
        throw makeError('NO_CRYPTO', 'This browser cannot open AES .lub files');
      }
      const key = await deriveAesKey(passphrase, salt);
      let plainBuffer;
      try {
        plainBuffer = await window.crypto.subtle.decrypt(
          { name: 'AES-GCM', iv: iv, additionalData: encoder.encode(MAGIC_AES) },
          key,
          cipher
        );
      } catch (err) {
        throw makeError('WRONG_PASSWORD', 'Wrong password');
      }
      try {
        return JSON.parse(decoder.decode(plainBuffer));
      } catch (err) {
        throw makeError('INVALID_LUB', 'Invalid .lub contents');
      }
    }

    const key = xorKeyBytes(passphrase, salt, iv);
    const decoded = xorStream(cipher, key, iv);
    if (decoded.length < 4) throw makeError('INVALID_LUB', 'Invalid .lub contents');
    const expected = decoded.slice(0, 4);
    const plain = decoded.slice(4);
    const actual = checksumBytes(plain, key);
    let same = true;
    for (let i = 0; i < 4; i += 1) {
      if (expected[i] !== actual[i]) same = false;
    }
    if (!same) throw makeError('WRONG_PASSWORD', 'Wrong password');
    try {
      return JSON.parse(decoder.decode(plain));
    } catch (err) {
      throw makeError('INVALID_LUB', 'Invalid .lub contents');
    }
  }

  window.LUB = {
    encryptLub: encryptLub,
    decryptLub: decryptLub,
    inspectLub: inspectLub,
    isLubBuffer: isLubBuffer,
    createPayload: createPayload
  };
})();
