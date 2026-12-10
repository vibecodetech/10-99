# scripts — source inventory and bidirectional static relationship candidates

[Master hub](../../README.md) · [Inventory index](../source-inventory.md) · [Governance](../governance.md)

Snapshot: [14d2871](https://github.com/vibecodetech/10-99/commit/14d287150e1a1f831e7986be0b46c70c928c9fed). Source read via GitHub and blob SHA matched against tracked tree. Lexical TS/JS candidates, not compiler-resolved edges; comments/strings may cause false positives and alias/dynamic imports may be missed. Python/CSS inventoried only. Physical lines include comments/blanks. Exports are detected named declaration candidates, not complete member or re-export inventory. A blank cell is not proof of absence.

## scripts/generateKnowledgeMap.mjs

- Source: [scripts/generateKnowledgeMap.mjs](../../../../../scripts/generateKnowledgeMap.mjs); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/scripts/generateKnowledgeMap.mjs); blob SHA `3b067051ffae71eafec6a24bc93b0adf7b0ae98f`.
- Physical lines: 79; coverage: lexical TS/JS.
- Direct local import candidates: None detected / not parsed.
- Reverse import candidates: None detected / not parsed.
- External or unresolved specifiers: `node:fs`; `node:path`; `node:child_process`; `typescript`.
- Named exported declaration candidates: None detected / not parsed.

## scripts/narco/belizeOsmExtractor.mjs

- Source: [scripts/narco/belizeOsmExtractor.mjs](../../../../../scripts/narco/belizeOsmExtractor.mjs); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/scripts/narco/belizeOsmExtractor.mjs); blob SHA `240fafff8e7740c770e033cd8b723ddf4d81c648`.
- Physical lines: 421; coverage: lexical TS/JS.
- Direct local import candidates: [scripts/narco/buildingHeight.mjs](../../../../../scripts/narco/buildingHeight.mjs); [scripts/narco/waterwayWidth.mjs](../../../../../scripts/narco/waterwayWidth.mjs); [scripts/narco/osmPbfDecoder.mjs](../../../../../scripts/narco/osmPbfDecoder.mjs); [scripts/narco/sourceArchive.mjs](../../../../../scripts/narco/sourceArchive.mjs).
- Reverse import candidates: [scripts/narco/belizeWorldBuilder.mjs](../../../../../scripts/narco/belizeWorldBuilder.mjs).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `const CHUNK_DEG`; `function extractBelizeOsm`.

## scripts/narco/belizeWorldBuilder.mjs

- Source: [scripts/narco/belizeWorldBuilder.mjs](../../../../../scripts/narco/belizeWorldBuilder.mjs); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/scripts/narco/belizeWorldBuilder.mjs); blob SHA `ac07ff40902bd29e3162843da1d6570226b52665`.
- Physical lines: 267; coverage: lexical TS/JS.
- Direct local import candidates: [scripts/narco/belizeOsmExtractor.mjs](../../../../../scripts/narco/belizeOsmExtractor.mjs); [scripts/narco/elevationBaker.mjs](../../../../../scripts/narco/elevationBaker.mjs); [scripts/narco/sourceArchive.mjs](../../../../../scripts/narco/sourceArchive.mjs).
- Reverse import candidates: None detected / not parsed.
- External or unresolved specifiers: `node:fs`; `node:path`.
- Named exported declaration candidates: None detected / not parsed.

## scripts/narco/buildingHeight.mjs

- Source: [scripts/narco/buildingHeight.mjs](../../../../../scripts/narco/buildingHeight.mjs); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/scripts/narco/buildingHeight.mjs); blob SHA `46becf55dc41cf76f81c643796889ff861e79203`.
- Physical lines: 24; coverage: lexical TS/JS.
- Direct local import candidates: None detected / not parsed.
- Reverse import candidates: [scripts/narco/belizeOsmExtractor.mjs](../../../../../scripts/narco/belizeOsmExtractor.mjs); [tests/building-height.mjs](../../../../../tests/building-height.mjs).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `function buildingHeight`.

## scripts/narco/elevationBaker.mjs

- Source: [scripts/narco/elevationBaker.mjs](../../../../../scripts/narco/elevationBaker.mjs); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/scripts/narco/elevationBaker.mjs); blob SHA `ecf4e848bd79d64141d93b1f3c94d54eaa79d941`.
- Physical lines: 422; coverage: lexical TS/JS.
- Direct local import candidates: [scripts/narco/pngCodec.mjs](../../../../../scripts/narco/pngCodec.mjs); [scripts/narco/sourceArchive.mjs](../../../../../scripts/narco/sourceArchive.mjs).
- Reverse import candidates: [scripts/narco/belizeWorldBuilder.mjs](../../../../../scripts/narco/belizeWorldBuilder.mjs).
- External or unresolved specifiers: `node:fs`; `node:path`.
- Named exported declaration candidates: `function bakeBelizeElevationAndRasters`.

## scripts/narco/osmPbfDecoder.mjs

- Source: [scripts/narco/osmPbfDecoder.mjs](../../../../../scripts/narco/osmPbfDecoder.mjs); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/scripts/narco/osmPbfDecoder.mjs); blob SHA `921f341ef170e9eb45a3b6a8aa81c8771ef2c155`.
- Physical lines: 441; coverage: lexical TS/JS.
- Direct local import candidates: None detected / not parsed.
- Reverse import candidates: [scripts/narco/belizeOsmExtractor.mjs](../../../../../scripts/narco/belizeOsmExtractor.mjs).
- External or unresolved specifiers: `node:fs`; `node:zlib`.
- Named exported declaration candidates: `function decodeOsmPbfFile`.

## scripts/narco/pngCodec.mjs

- Source: [scripts/narco/pngCodec.mjs](../../../../../scripts/narco/pngCodec.mjs); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/scripts/narco/pngCodec.mjs); blob SHA `325873961bc6a797b1836f4fa144ba159a72af93`.
- Physical lines: 184; coverage: lexical TS/JS.
- Direct local import candidates: None detected / not parsed.
- Reverse import candidates: [scripts/narco/elevationBaker.mjs](../../../../../scripts/narco/elevationBaker.mjs).
- External or unresolved specifiers: `node:zlib`.
- Named exported declaration candidates: `function decodePng`; `function encodePngRgba`.

## scripts/narco/refreshSearchIndex.mjs

- Source: [scripts/narco/refreshSearchIndex.mjs](../../../../../scripts/narco/refreshSearchIndex.mjs); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/scripts/narco/refreshSearchIndex.mjs); blob SHA `7d03cf84275fefe6309e9c947d36a05ebd3cf408`.
- Physical lines: 39; coverage: lexical TS/JS.
- Direct local import candidates: None detected / not parsed.
- Reverse import candidates: None detected / not parsed.
- External or unresolved specifiers: `node:crypto`; `node:fs`.
- Named exported declaration candidates: None detected / not parsed.

## scripts/narco/sourceArchive.mjs

- Source: [scripts/narco/sourceArchive.mjs](../../../../../scripts/narco/sourceArchive.mjs); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/scripts/narco/sourceArchive.mjs); blob SHA `85adba6a26c28c1062d3e598f6741755752d9820`.
- Physical lines: 237; coverage: lexical TS/JS.
- Direct local import candidates: None detected / not parsed.
- Reverse import candidates: [scripts/narco/belizeOsmExtractor.mjs](../../../../../scripts/narco/belizeOsmExtractor.mjs); [scripts/narco/belizeWorldBuilder.mjs](../../../../../scripts/narco/belizeWorldBuilder.mjs); [scripts/narco/elevationBaker.mjs](../../../../../scripts/narco/elevationBaker.mjs).
- External or unresolved specifiers: `node:crypto`; `node:fs`; `node:path`.
- Named exported declaration candidates: `const BELIZE_BOUNDS`; `const BELIZE_CITY_INSET_BOUNDS`; `const ARCHIVE_DIR`; `function sha256Buffer`; `function sha256File`; `function latLonToSlippyTile`; `function listTilesForBounds`; `function acquireBelizeSources`.

## scripts/narco/waterwayWidth.mjs

- Source: [scripts/narco/waterwayWidth.mjs](../../../../../scripts/narco/waterwayWidth.mjs); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/scripts/narco/waterwayWidth.mjs); blob SHA `1905336ccd19744cd07b3e794e6657d80bff3393`.
- Physical lines: 16; coverage: lexical TS/JS.
- Direct local import candidates: None detected / not parsed.
- Reverse import candidates: [scripts/narco/belizeOsmExtractor.mjs](../../../../../scripts/narco/belizeOsmExtractor.mjs).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `function waterwayWidth`.

## scripts/preparePagesRelease.mjs

- Source: [scripts/preparePagesRelease.mjs](../../../../../scripts/preparePagesRelease.mjs); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/scripts/preparePagesRelease.mjs); blob SHA `bf3c2e1d9c97d52313c288c8750fc03dcad04c2f`.
- Physical lines: 50; coverage: lexical TS/JS.
- Direct local import candidates: None detected / not parsed.
- Reverse import candidates: None detected / not parsed.
- External or unresolved specifiers: `node:fs`; `node:path`; `node:crypto`; `node:child_process`.
- Named exported declaration candidates: None detected / not parsed.

## scripts/validateGeometry.mjs

- Source: [scripts/validateGeometry.mjs](../../../../../scripts/validateGeometry.mjs); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/scripts/validateGeometry.mjs); blob SHA `f19e367637bef232ece85832bdb6d537ff51b968`.
- Physical lines: 14; coverage: lexical TS/JS.
- Direct local import candidates: None detected / not parsed.
- Reverse import candidates: None detected / not parsed.
- External or unresolved specifiers: `node:child_process`; `,`.
- Named exported declaration candidates: None detected / not parsed.

## scripts/validateWorldArtifacts.mjs

- Source: [scripts/validateWorldArtifacts.mjs](../../../../../scripts/validateWorldArtifacts.mjs); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/scripts/validateWorldArtifacts.mjs); blob SHA `c7ebf8dcf193b99d3993389ba1ae23a3268f0a8d`.
- Physical lines: 39; coverage: lexical TS/JS.
- Direct local import candidates: None detected / not parsed.
- Reverse import candidates: None detected / not parsed.
- External or unresolved specifiers: `node:fs`; `node:path`; `node:crypto`.
- Named exported declaration candidates: None detected / not parsed.

