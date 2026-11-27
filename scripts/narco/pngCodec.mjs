/**
 * NARCO System A — Pure-Node PNG Decoder & Encoder
 *
 * Purpose:
 *   Decodes acquired Terrarium elevation PNG source tiles ONCE during System A
 *   construction and encodes NARCO's permanently baked regional albedo and
 *   shaded relief PNG textures into Layer 2 storage.
 * Responsibilities:
 *   - Decode standard 8-bit RGB/RGBA non-interlaced PNG buffers (filters 0..4).
 *   - Encode 8-bit RGBA PNG buffers with valid CRC32 and zlib IDAT framing.
 * Dependencies:
 *   - Node.js built-in `node:zlib` only.
 * Invariants:
 *   - Decoded pixel buffers are tightly packed RGBA Uint8Array (width * height * 4).
 *   - Encoded PNGs conform to PNG 1.2 specification and load directly in browsers.
 * Limitations:
 *   - Does not decode interlaced (Adam7) or indexed-palette PNGs (not used by
 *     Mapzen Terrarium RGB DEM tiles).
 */

import zlib from 'node:zlib';

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function paethPredictor(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

/**
 * Decodes an 8-bit RGB (colorType 2) or RGBA (colorType 6) PNG buffer.
 * @param {Buffer} buffer
 * @returns {{width: number, height: number, data: Uint8Array}}
 */
export function decodePng(buffer) {
  if (buffer.length < 33 || !buffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error('Invalid PNG signature');
  }

  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  const idatChunks = [];

  while (offset + 12 <= buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd + 4 > buffer.length) break;

    if (type === 'IHDR') {
      width = buffer.readUInt32BE(dataStart);
      height = buffer.readUInt32BE(dataStart + 4);
      bitDepth = buffer[dataStart + 8];
      colorType = buffer[dataStart + 9];
    } else if (type === 'IDAT') {
      idatChunks.push(buffer.subarray(dataStart, dataEnd));
    } else if (type === 'IEND') {
      break;
    }
    offset = dataEnd + 4;
  }

  if (bitDepth !== 8 || (colorType !== 2 && colorType !== 6)) {
    throw new Error(`Unsupported PNG format: bitDepth=${bitDepth}, colorType=${colorType}`);
  }

  const bpp = colorType === 6 ? 4 : 3;
  const stride = width * bpp;
  const inflated = zlib.inflateSync(Buffer.concat(idatChunks));
  const raw = new Uint8Array(height * stride);

  let inPos = 0;
  for (let y = 0; y < height; y++) {
    const filter = inflated[inPos++];
    const rowStart = y * stride;
    const prevRowStart = (y - 1) * stride;

    for (let x = 0; x < stride; x++) {
      const filtByte = inflated[inPos++];
      const left = x >= bpp ? raw[rowStart + x - bpp] : 0;
      const up = y > 0 ? raw[prevRowStart + x] : 0;
      const upLeft = y > 0 && x >= bpp ? raw[prevRowStart + x - bpp] : 0;

      let val = filtByte;
      if (filter === 1) val = (filtByte + left) & 0xff;
      else if (filter === 2) val = (filtByte + up) & 0xff;
      else if (filter === 3) val = (filtByte + ((left + up) >> 1)) & 0xff;
      else if (filter === 4) val = (filtByte + paethPredictor(left, up, upLeft)) & 0xff;
      raw[rowStart + x] = val;
    }
  }

  const rgba = new Uint8Array(width * height * 4);
  if (bpp === 4) {
    rgba.set(raw);
  } else {
    for (let i = 0, j = 0; i < raw.length; i += 3, j += 4) {
      rgba[j] = raw[i];
      rgba[j + 1] = raw[i + 1];
      rgba[j + 2] = raw[i + 2];
      rgba[j + 3] = 255;
    }
  }
  return {width, height, data: rgba};
}

function buildChunk(type, payload) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(payload.length, 0);
  const crcInput = Buffer.concat([typeBuf, payload]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, payload, crcBuf]);
}

/**
 * Encodes a tightly packed RGBA Uint8Array into a browser-compatible PNG buffer.
 * Uses Sub filter (type 1) for compact, crisp storage of geographic maps.
 * @param {number} width
 * @param {number} height
 * @param {Uint8Array} rgba
 * @returns {Buffer}
 */
export function encodePngRgba(width, height, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const filtered = Buffer.alloc(height * (stride + 1));
  for (let y = 0; y < height; y++) {
    const outRow = y * (stride + 1);
    const inRow = y * stride;
    filtered[outRow] = 1; // Sub filter
    for (let x = 0; x < stride; x++) {
      const cur = rgba[inRow + x];
      const left = x >= 4 ? rgba[inRow + x - 4] : 0;
      filtered[outRow + 1 + x] = (cur - left) & 0xff;
    }
  }

  const compressed = zlib.deflateSync(filtered, {level: 6});
  return Buffer.concat([
    PNG_SIGNATURE,
    buildChunk('IHDR', ihdr),
    buildChunk('IDAT', compressed),
    buildChunk('IEND', Buffer.alloc(0)),
  ]);
}
