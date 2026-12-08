/* LUBI's Flashcards – minimal ZIP reader
   Reads the central directory of a .zip and returns its files.
   Supports stored (0) and deflate (8) entries; encrypted entries are skipped.
   No external library, no network. */
(function () {
  'use strict';

  const MAX_ENTRIES = 500;
  const MAX_TOTAL_BYTES = 80 * 1024 * 1024;

  function zipError(code) {
    const err = new Error(code);
    err.code = code;
    return err;
  }

  function readU16(view, offset) {
    return view.getUint16(offset, true);
  }

  function readU32(view, offset) {
    return view.getUint32(offset, true);
  }

  function findEndOfCentralDirectory(view) {
    const min = Math.max(0, view.byteLength - 65557);
    for (let i = view.byteLength - 22; i >= min; i--) {
      if (readU32(view, i) === 0x06054b50) return i;
    }
    return -1;
  }

  function hasInflateSupport() {
    return typeof DecompressionStream !== 'undefined';
  }

  async function inflateRaw(bytes) {
    if (!hasInflateSupport()) throw zipError('ZIP_UNSUPPORTED');
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    const buffer = await new Response(stream).arrayBuffer();
    return new Uint8Array(buffer);
  }

  function decodeName(bytes, start, length) {
    try {
      return new TextDecoder('utf-8').decode(bytes.subarray(start, start + length));
    } catch (_) {
      return '';
    }
  }

  async function read(input) {
    const buffer = input instanceof ArrayBuffer ? input : (input && input.buffer) || input;
    if (!buffer || !buffer.byteLength) throw zipError('ZIP_INVALID');
    const bytes = new Uint8Array(buffer);
    const view = new DataView(buffer);
    const eocd = findEndOfCentralDirectory(view);
    if (eocd < 0) throw zipError('ZIP_INVALID');

    const count = readU16(view, eocd + 10);
    const directoryOffset = readU32(view, eocd + 16);
    if (!count) return [];
    if (count > MAX_ENTRIES) throw zipError('ZIP_TOO_MANY');
    if (directoryOffset >= view.byteLength) throw zipError('ZIP_INVALID');

    const entries = [];
    let offset = directoryOffset;
    let total = 0;

    for (let i = 0; i < count; i++) {
      if (offset + 46 > view.byteLength) break;
      if (readU32(view, offset) !== 0x02014b50) break;

      const flags = readU16(view, offset + 8);
      const method = readU16(view, offset + 10);
      const compressedSize = readU32(view, offset + 20);
      const size = readU32(view, offset + 24);
      const nameLength = readU16(view, offset + 28);
      const extraLength = readU16(view, offset + 30);
      const commentLength = readU16(view, offset + 32);
      const localOffset = readU32(view, offset + 42);

      const name = decodeName(bytes, offset + 46, nameLength);
      offset += 46 + nameLength + extraLength + commentLength;

      // Ordner und verschluesselte Eintraege ueberspringen.
      if (!name || /\/$/.test(name)) continue;
      if (flags & 0x1) continue;
      if (compressedSize === 0xffffffff || size === 0xffffffff) continue; // ZIP64
      if (localOffset + 30 > view.byteLength) continue;
      if (readU32(view, localOffset) !== 0x04034b50) continue;

      const localNameLength = readU16(view, localOffset + 26);
      const localExtraLength = readU16(view, localOffset + 28);
      const dataStart = localOffset + 30 + localNameLength + localExtraLength;
      if (dataStart + compressedSize > view.byteLength) continue;

      total += size;
      if (total > MAX_TOTAL_BYTES) throw zipError('ZIP_TOO_BIG');

      let data = null;
      if (method === 0) {
        data = bytes.slice(dataStart, dataStart + compressedSize);
      } else if (method === 8) {
        data = await inflateRaw(bytes.subarray(dataStart, dataStart + compressedSize));
      }
      if (!data) continue;

      entries.push({ name: name, data: data });
    }

    return entries;
  }

  window.LUBZIP = {
    read: read,
    isSupported: hasInflateSupport
  };
})();
