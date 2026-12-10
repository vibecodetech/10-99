/**
 * File: scripts/narco/catalogueManifest.mjs — native source catalogue manifest bootstrap.
 * L1/L2 construction-time metadata. Owns the schema-1 filename, byte budget,
 * canonical read and exclusive writer. No source acquisition, signature trust,
 * source qualification, transaction publication, geometry, or gameplay.
 * Depends on node:fs/path/crypto, catalogueArtifactBytes.mjs bounded reader,
 * catalogueJson.mjs canonical parser. Consumers nativeSourceCatalogue.mjs,
 * validateNativeSourceCatalogue.mjs, readNativeConstructionSource.mjs,
 * catalogueConstructionOptions.mjs, importNativeBelizeSource.mjs,
 * tests/catalogue-manifest-admission.mjs.
 * Exports CATALOGUE_MANIFEST_FILE, CATALOGUE_MANIFEST_MAX_BYTES,
 * encodeCatalogueManifest, readCatalogueManifest, writeCatalogueManifest,
 * requireCatalogueManifestSha256. Optional external digest binds exact bytes.
 * Bytes/UTF-8/observed SHA-256. Deterministic read, exclusive staging write only.
 * Budget applies to manifest metadata, not national source files or geometry.
 * Schema-1 manifests larger than the budget fail before reading or publication;
 * a new manifest schema/budget requires explicit migration. No signing claim.
 * Tests catalogue-json.mjs, osm-pbf-extraction.mjs; knowledge
 * r147-catalogue-pin-audit.md, r146-manifest-admission-audit.md, CHANGELOG.md.
 * Status: implemented offline construction contract; runtime not applicable.
 */
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {readBoundedCatalogueArtifact} from './catalogueArtifactBytes.mjs';
import {parseCatalogueJson} from './catalogueJson.mjs';

export const CATALOGUE_MANIFEST_FILE='source-manifest.json';
// Schema 1 stores a small fixed family directory and regional summaries, not rows.
export const CATALOGUE_MANIFEST_MAX_BYTES=1024*1024;

/** Reject out-of-budget or unserializable writer metadata before file creation. */
export function encodeCatalogueManifest(manifest){
 const text=JSON.stringify(manifest);
 if(typeof text!=='string'||Buffer.byteLength(text,'utf8')>CATALOGUE_MANIFEST_MAX_BYTES)
  throw Error('Catalogue bootstrap byte limit '+CATALOGUE_MANIFEST_FILE);
 return Buffer.from(text,'utf8');
}

/** Read one bounded descriptor snapshot and parse those exact bytes.
 * The digest identifies the observed manifest; it is not a trust anchor. */
export function readCatalogueManifest(root,expectedSha256=undefined){
 // Explicitly supplied identities must be well formed before touching the archive.
 if(expectedSha256!==undefined)requireCatalogueManifestSha256(expectedSha256);
 const bytes=readBoundedCatalogueArtifact(root,CATALOGUE_MANIFEST_FILE,CATALOGUE_MANIFEST_MAX_BYTES);
 const manifestSha256=createHash('sha256').update(bytes).digest('hex');
 // A pinned read must reject a changed manifest before parsing its source paths.
 if(expectedSha256!==undefined&&manifestSha256!==expectedSha256)throw Error('Catalogue manifest identity mismatch');
 const manifest=parseCatalogueJson(bytes,CATALOGUE_MANIFEST_FILE);
 return {manifest,manifestSha256};
}

/** Construction callers must supply a separately retained lowercase SHA-256. */
export function requireCatalogueManifestSha256(value){
 if(typeof value!=='string'||!/^[a-f0-9]{64}$/.test(value))throw Error('Expected catalogue manifest SHA-256 is required');
 return value;
}

/** The construction caller owns the staging root and rollback. Never overwrite. */
export function writeCatalogueManifest(root,manifest){
 const bytes=encodeCatalogueManifest(manifest);
 fs.writeFileSync(path.join(root,CATALOGUE_MANIFEST_FILE),bytes,{flag:'wx'});
}
