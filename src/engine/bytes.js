/** Byte-level helpers for PDFs and JPEGs. Pure functions. */

/** A PDF header may sit anywhere in the first 1024 bytes. */
export function looksLikePdf(bytes) {
  const end = Math.min(bytes.length - 4, 1024);
  for (let i = 0; i < end; i++) {
    if (bytes[i] === 0x25 && bytes[i + 1] === 0x50 && bytes[i + 2] === 0x44 && bytes[i + 3] === 0x46) {
      return true;
    }
  }
  return false;
}

function* jpegSegments(bytes) {
  let at = 2;
  while (at + 4 <= bytes.length && bytes[at] === 0xff) {
    const marker = bytes[at + 1];
    if (marker === 0xff) {
      at++;
      continue;
    }
    if (marker === 0xda || marker === 0xd9) return;
    const length = (bytes[at + 2] << 8) | bytes[at + 3];
    if (length < 2) return;
    yield { marker, start: at, end: Math.min(at + 2 + length, bytes.length) };
    at += 2 + length;
  }
}

export function isJpeg(bytes) {
  return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

/** Colour channels: 1 grey, 3 colour, 4 CMYK, 0 unknown. */
export function jpegChannels(bytes) {
  for (const { marker, start } of jpegSegments(bytes)) {
    const isFrame = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
    if (isFrame) return bytes[start + 9] ?? 0;
  }
  return 0;
}

/** EXIF orientation, 1 to 8. Phones store sideways photos plus this flag. */
export function jpegOrientation(bytes) {
  for (const { marker, start, end } of jpegSegments(bytes)) {
    if (marker !== 0xe1) continue;
    const tiff = start + 10;
    if (tiff + 8 > end || String.fromCharCode(...bytes.subarray(start + 4, start + 8)) !== 'Exif') continue;
    const view = new DataView(bytes.buffer, bytes.byteOffset + tiff, end - tiff);
    const little = view.getUint16(0) === 0x4949;
    const ifd = view.getUint32(4, little);
    if (ifd + 2 > view.byteLength) return 1;
    const count = view.getUint16(ifd, little);
    for (let i = 0; i < count; i++) {
      const entry = ifd + 2 + i * 12;
      if (entry + 10 > view.byteLength) return 1;
      if (view.getUint16(entry, little) === 0x0112) {
        const value = view.getUint16(entry + 8, little);
        return value >= 1 && value <= 8 ? value : 1;
      }
    }
  }
  return 1;
}

/**
 * Drop EXIF, ICC and comments but keep the Adobe marker, which decides how
 * colours decode. PDF readers ignore the rest, so a decoder must too.
 */
export function stripJpegMetadata(bytes) {
  const parts = [bytes.subarray(0, 2)];
  let rest = 2;
  for (const { marker, start, end } of jpegSegments(bytes)) {
    const drop = (marker >= 0xe1 && marker <= 0xef && marker !== 0xee) || marker === 0xfe;
    if (!drop) parts.push(bytes.subarray(start, end));
    rest = end;
  }
  parts.push(bytes.subarray(rest));
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

/** Undo PNG row filters (PDF predictors 10 to 15). Null if the data is short. */
export function undoPngPredictor(data, rowBytes, rows, pixelBytes) {
  if (data.length < rows * (rowBytes + 1)) return null;
  const out = new Uint8Array(rows * rowBytes);
  for (let y = 0; y < rows; y++) {
    const filter = data[y * (rowBytes + 1)];
    const from = y * (rowBytes + 1) + 1;
    const to = y * rowBytes;
    for (let x = 0; x < rowBytes; x++) {
      const left = x >= pixelBytes ? out[to + x - pixelBytes] : 0;
      const up = y > 0 ? out[to + x - rowBytes] : 0;
      const corner = y > 0 && x >= pixelBytes ? out[to + x - rowBytes - pixelBytes] : 0;
      let add = 0;
      if (filter === 1) add = left;
      else if (filter === 2) add = up;
      else if (filter === 3) add = (left + up) >> 1;
      else if (filter === 4) {
        const p = left + up - corner;
        const a = Math.abs(p - left);
        const b = Math.abs(p - up);
        const c = Math.abs(p - corner);
        add = a <= b && a <= c ? left : b <= c ? up : corner;
      } else if (filter !== 0) return null;
      out[to + x] = data[from + x] + add;
    }
  }
  return out;
}
