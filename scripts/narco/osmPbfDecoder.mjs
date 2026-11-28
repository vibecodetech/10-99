/**
 * NARCO System A — Pure-Node Streaming OpenStreetMap PBF Decoder
 *
 * Purpose:
 *   Decodes authorized Geofabrik `.osm.pbf` binary files into normalized node,
 *   way, and relation records without external npm dependencies or runtime APIs.
 * Responsibilities:
 *   - Parse BlobHeader / Blob framing and inflate zlib-compressed PrimitiveBlocks.
 *   - Decode StringTable, DenseNodes (delta-coded lat/lon/id + key-value pairs),
 *     regular Nodes, Ways (delta-coded node refs + tags), and Relations.
 * Dependencies:
 *   - Node.js built-in `node:fs` and `node:zlib` only.
 * Invariants:
 *   - Latitude/longitude returned in WGS84 decimal degrees.
 *   - Stream-oriented block callbacks keep peak memory bounded for country extracts.
 * Limitations:
 *   - Supports standard raw and zlib OSM PBF blobs (used by Geofabrik extracts);
 *     LZMA/bzip2 PBF extensions are intentionally unsupported.
 */

import fs from 'node:fs';
import zlib from 'node:zlib';

const NANO_DEGREE = 1e-9;

function readVarint(buf, state) {
  let result = 0n;
  let shift = 0n;
  while (state.pos < state.end) {
    const byte = buf[state.pos++];
    result |= BigInt(byte & 0x7f) << shift;
    if ((byte & 0x80) === 0) return result;
    shift += 7n;
    if (shift > 70n) throw new Error('Malformed protobuf varint');
  }
  throw new Error('Unexpected EOF while reading protobuf varint');
}

function readVarintNum(buf, state) {
  return Number(readVarint(buf, state));
}

function unzigzagBigInt(n) {
  return (n >> 1n) ^ -(n & 1n);
}

function unzigzagNum(n) {
  return Number(unzigzagBigInt(n));
}

function skipField(buf, state, wireType) {
  switch (wireType) {
    case 0:
      readVarint(buf, state);
      break;
    case 1:
      state.pos += 8;
      break;
    case 2: {
      const len = readVarintNum(buf, state);
      state.pos += len;
      break;
    }
    case 5:
      state.pos += 4;
      break;
    default:
      throw new Error(`Unsupported protobuf wireType ${wireType}`);
  }
}

function parseBlobHeader(buf, start, end) {
  const state = {pos: start, end};
  let type = '';
  let datasize = 0;
  while (state.pos < state.end) {
    const tag = readVarintNum(buf, state);
    const field = tag >>> 3;
    const wire = tag & 7;
    if (field === 1 && wire === 2) {
      const len = readVarintNum(buf, state);
      type = buf.toString('utf8', state.pos, state.pos + len);
      state.pos += len;
    } else if (field === 3 && wire === 0) {
      datasize = readVarintNum(buf, state);
    } else {
      skipField(buf, state, wire);
    }
  }
  return {type, datasize};
}

function extractBlobData(buf, start, end) {
  const state = {pos: start, end};
  let rawSlice = null;
  let zlibSlice = null;
  while (state.pos < state.end) {
    const tag = readVarintNum(buf, state);
    const field = tag >>> 3;
    const wire = tag & 7;
    if (field === 1 && wire === 2) {
      const len = readVarintNum(buf, state);
      rawSlice = buf.subarray(state.pos, state.pos + len);
      state.pos += len;
    } else if (field === 3 && wire === 2) {
      const len = readVarintNum(buf, state);
      zlibSlice = buf.subarray(state.pos, state.pos + len);
      state.pos += len;
    } else {
      skipField(buf, state, wire);
    }
  }
  if (rawSlice) return rawSlice;
  if (zlibSlice) return zlib.inflateSync(zlibSlice);
  return null;
}

function parseStringTable(buf, start, end) {
  const state = {pos: start, end};
  const strings = [];
  while (state.pos < state.end) {
    const tag = readVarintNum(buf, state);
    const field = tag >>> 3;
    const wire = tag & 7;
    if (field === 1 && wire === 2) {
      const len = readVarintNum(buf, state);
      strings.push(buf.toString('utf8', state.pos, state.pos + len));
      state.pos += len;
    } else {
      skipField(buf, state, wire);
    }
  }
  return strings;
}

function readPackedSint64(buf, start, end) {
  const state = {pos: start, end};
  const values = [];
  while (state.pos < state.end) {
    values.push(unzigzagBigInt(readVarint(buf, state)));
  }
  return values;
}

function readPackedInt32(buf, start, end) {
  const state = {pos: start, end};
  const values = [];
  while (state.pos < state.end) {
    values.push(readVarintNum(buf, state));
  }
  return values;
}

function parseDenseNodes(buf, start, end, ctx, handlers) {
  if (!handlers.onNode) return;
  const state = {pos: start, end};
  let idDeltas = [];
  let latDeltas = [];
  let lonDeltas = [];
  let keysVals = [];

  while (state.pos < state.end) {
    const tag = readVarintNum(buf, state);
    const field = tag >>> 3;
    const wire = tag & 7;
    if (wire === 2 && (field === 1 || field === 8 || field === 9 || field === 10)) {
      const len = readVarintNum(buf, state);
      const subEnd = state.pos + len;
      if (field === 1) idDeltas = readPackedSint64(buf, state.pos, subEnd);
      else if (field === 8) latDeltas = readPackedSint64(buf, state.pos, subEnd);
      else if (field === 9) lonDeltas = readPackedSint64(buf, state.pos, subEnd);
      else if (field === 10) keysVals = readPackedInt32(buf, state.pos, subEnd);
      state.pos = subEnd;
    } else {
      skipField(buf, state, wire);
    }
  }

  let curId = 0n;
  let curLat = 0n;
  let curLon = 0n;
  let kvIndex = 0;
  const count = idDeltas.length;
  const {strings, granularity, latOffset, lonOffset} = ctx;

  for (let i = 0; i < count; i++) {
    curId += idDeltas[i];
    curLat += latDeltas[i];
    curLon += lonDeltas[i];

    let tags = null;
    if (kvIndex < keysVals.length) {
      while (kvIndex < keysVals.length) {
        const keyIdx = keysVals[kvIndex++];
        if (keyIdx === 0) break;
        const valIdx = keysVals[kvIndex++];
        if (!tags) tags = {};
        tags[strings[keyIdx]] = strings[valIdx];
      }
    }

    const lat = NANO_DEGREE * (latOffset + granularity * Number(curLat));
    const lon = NANO_DEGREE * (lonOffset + granularity * Number(curLon));
    handlers.onNode(Number(curId), lat, lon, tags);
  }
}

function parseSingleNode(buf, start, end, ctx, handlers) {
  if (!handlers.onNode) return;
  const state = {pos: start, end};
  let id = 0;
  let rawLat = 0;
  let rawLon = 0;
  let keys = [];
  let vals = [];

  while (state.pos < state.end) {
    const tag = readVarintNum(buf, state);
    const field = tag >>> 3;
    const wire = tag & 7;
    if (field === 1 && wire === 0) {
      id = unzigzagNum(readVarint(buf, state));
    } else if (field === 2 && wire === 2) {
      const len = readVarintNum(buf, state);
      keys = readPackedInt32(buf, state.pos, state.pos + len);
      state.pos += len;
    } else if (field === 3 && wire === 2) {
      const len = readVarintNum(buf, state);
      vals = readPackedInt32(buf, state.pos, state.pos + len);
      state.pos += len;
    } else if (field === 8 && wire === 0) {
      rawLat = unzigzagNum(readVarint(buf, state));
    } else if (field === 9 && wire === 0) {
      rawLon = unzigzagNum(readVarint(buf, state));
    } else {
      skipField(buf, state, wire);
    }
  }

  let tags = null;
  if (keys.length > 0) {
    tags = {};
    for (let i = 0; i < keys.length; i++) {
      tags[ctx.strings[keys[i]]] = ctx.strings[vals[i]];
    }
  }
  const lat = NANO_DEGREE * (ctx.latOffset + ctx.granularity * rawLat);
  const lon = NANO_DEGREE * (ctx.lonOffset + ctx.granularity * rawLon);
  handlers.onNode(id, lat, lon, tags);
}

function parseWay(buf, start, end, ctx, handlers) {
  if (!handlers.onWay) return;
  const state = {pos: start, end};
  let id = 0;
  let keys = [];
  let vals = [];
  let refDeltas = [];

  while (state.pos < state.end) {
    const tag = readVarintNum(buf, state);
    const field = tag >>> 3;
    const wire = tag & 7;
    if (field === 1 && wire === 0) {
      id = readVarintNum(buf, state);
    } else if (field === 2 && wire === 2) {
      const len = readVarintNum(buf, state);
      keys = readPackedInt32(buf, state.pos, state.pos + len);
      state.pos += len;
    } else if (field === 3 && wire === 2) {
      const len = readVarintNum(buf, state);
      vals = readPackedInt32(buf, state.pos, state.pos + len);
      state.pos += len;
    } else if (field === 8 && wire === 2) {
      const len = readVarintNum(buf, state);
      refDeltas = readPackedSint64(buf, state.pos, state.pos + len);
      state.pos += len;
    } else {
      skipField(buf, state, wire);
    }
  }

  if (keys.length === 0 || refDeltas.length < 2) return;
  const tags = {};
  for (let i = 0; i < keys.length; i++) {
    tags[ctx.strings[keys[i]]] = ctx.strings[vals[i]];
  }
  const refs = new Array(refDeltas.length);
  let curRef = 0n;
  for (let i = 0; i < refDeltas.length; i++) {
    curRef += refDeltas[i];
    refs[i] = Number(curRef);
  }
  handlers.onWay(id, refs, tags);
}

function parseRelation(buf, start, end, ctx, handlers) {
  if (!handlers.onRelation) return;
  const state = {pos: start, end};
  let id = 0;
  let keys = [];
  let vals = [];
  let roles = [];
  let memIdDeltas = [];
  let types = [];

  while (state.pos < state.end) {
    const tag = readVarintNum(buf, state);
    const field = tag >>> 3;
    const wire = tag & 7;
    if (field === 1 && wire === 0) {
      id = readVarintNum(buf, state);
    } else if (field === 2 && wire === 2) {
      const len = readVarintNum(buf, state);
      keys = readPackedInt32(buf, state.pos, state.pos + len);
      state.pos += len;
    } else if (field === 3 && wire === 2) {
      const len = readVarintNum(buf, state);
      vals = readPackedInt32(buf, state.pos, state.pos + len);
      state.pos += len;
    } else if (field === 8 && wire === 2) {
      const len = readVarintNum(buf, state);
      roles = readPackedInt32(buf, state.pos, state.pos + len);
      state.pos += len;
    } else if (field === 9 && wire === 2) {
      const len = readVarintNum(buf, state);
      memIdDeltas = readPackedSint64(buf, state.pos, state.pos + len);
      state.pos += len;
    } else if (field === 10 && wire === 2) {
      const len = readVarintNum(buf, state);
      types = readPackedInt32(buf, state.pos, state.pos + len);
      state.pos += len;
    } else {
      skipField(buf, state, wire);
    }
  }

  if (keys.length === 0) return;
  const tags = {};
  for (let i = 0; i < keys.length; i++) {
    tags[ctx.strings[keys[i]]] = ctx.strings[vals[i]];
  }
  const members = new Array(memIdDeltas.length);
  let curMem = 0n;
  for (let i = 0; i < memIdDeltas.length; i++) {
    curMem += memIdDeltas[i];
    members[i] = {
      role: ctx.strings[roles[i]] ?? '',
      ref: Number(curMem),
      type: types[i] === 0 ? 'node' : types[i] === 1 ? 'way' : 'relation',
    };
  }
  handlers.onRelation(id, members, tags);
}

function parsePrimitiveGroup(buf, start, end, ctx, handlers) {
  const state = {pos: start, end};
  while (state.pos < state.end) {
    const tag = readVarintNum(buf, state);
    const field = tag >>> 3;
    const wire = tag & 7;
    if (wire === 2 && (field === 1 || field === 2 || field === 3 || field === 4)) {
      const len = readVarintNum(buf, state);
      const subEnd = state.pos + len;
      if (field === 1) parseSingleNode(buf, state.pos, subEnd, ctx, handlers);
      else if (field === 2) parseDenseNodes(buf, state.pos, subEnd, ctx, handlers);
      else if (field === 3) parseWay(buf, state.pos, subEnd, ctx, handlers);
      else if (field === 4) parseRelation(buf, state.pos, subEnd, ctx, handlers);
      state.pos = subEnd;
    } else {
      skipField(buf, state, wire);
    }
  }
}

function parsePrimitiveBlock(buf, handlers) {
  const state = {pos: 0, end: buf.length};
  let strings = [];
  let granularity = 100;
  let latOffset = 0;
  let lonOffset = 0;
  const groupSlices = [];

  while (state.pos < state.end) {
    const tag = readVarintNum(buf, state);
    const field = tag >>> 3;
    const wire = tag & 7;
    if (field === 1 && wire === 2) {
      const len = readVarintNum(buf, state);
      strings = parseStringTable(buf, state.pos, state.pos + len);
      state.pos += len;
    } else if (field === 2 && wire === 2) {
      const len = readVarintNum(buf, state);
      groupSlices.push([state.pos, state.pos + len]);
      state.pos += len;
    } else if (field === 17 && wire === 0) {
      granularity = readVarintNum(buf, state);
    } else if (field === 19 && wire === 0) {
      latOffset = readVarintNum(buf, state);
    } else if (field === 20 && wire === 0) {
      lonOffset = readVarintNum(buf, state);
    } else {
      skipField(buf, state, wire);
    }
  }

  const ctx = {strings, granularity, latOffset, lonOffset};
  for (const [gStart, gEnd] of groupSlices) {
    parsePrimitiveGroup(buf, gStart, gEnd, ctx, handlers);
  }
}

/**
 * Decodes an `.osm.pbf` file synchronously from disk in block order.
 * Supports multi-pass extraction (e.g., pass 1 nodes, pass 2 ways) cleanly.
 */
export function decodeOsmPbfFile(filePath, handlers) {
  const buf = fs.readFileSync(filePath);
  let offset = 0;
  let blockCount = 0;

  while (offset + 4 <= buf.length) {
    const headerLen = buf.readUInt32BE(offset);
    offset += 4;
    if (offset + headerLen > buf.length) break;

    const header = parseBlobHeader(buf, offset, offset + headerLen);
    offset += headerLen;
    if (offset + header.datasize > buf.length) break;

    if (header.type === 'OSMData') {
      const data = extractBlobData(buf, offset, offset + header.datasize);
      if (data) {
        parsePrimitiveBlock(data, handlers);
        blockCount++;
      }
    }
    offset += header.datasize;
  }
  return {blockCount, byteLength: buf.length};
}
