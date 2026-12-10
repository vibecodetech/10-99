/**
 * File: scripts/narco/readNativeConstructionSource.mjs — verified catalogue adapter.
 * L2 offline construction only. Depends on validateNativeSourceCatalogue.mjs,
 * catalogueManifest.mjs and surfaceWaterwayOverview.mjs.
 * Consumer belizeWorldBuilder.mjs; tests/osm-pbf-extraction.mjs. Public
 * readNativeConstructionSource(root, selection=null, expectedManifestSha256).
 * Requires a separately retained manifest pin, not provider authentication.
 * Owns returned chunk references, no geometry, network, versioning, source
 * writes or publication. Returned raw source path is not a persistent lease.
 * Preserves exact extractor fields and WGS84 source coordinates; full catalogue
 * validation is mandatory even for selected construction chunks. Selection is
 * diagnostics/testing only; world builder requests all source chunks.
 * User-provided PBF provenance remains distinct from provider acquisition.
 * Full materialization retains shared records; runtime pack embedding is
 * still not deduplicated. Source validation ≠ physical or owner acceptance.
 * Knowledge consolidated-repair-working.md, r147-catalogue-pin-audit.md.
 * Tests osm-pbf-extraction.mjs; status offline construction, uncommitted.
 * Full materialization migrates exact buried-only overview signatures; source catalogue unchanged.
 */
import {surfaceWaterwayOverview} from './surfaceWaterwayOverview.mjs';
import {validateNativeSourceCatalogue} from './validateNativeSourceCatalogue.mjs';
import {requireCatalogueManifestSha256} from './catalogueManifest.mjs';
/** Rehydrate pinned validated catalogue records without re-decoding PBF. */
export async function readNativeConstructionSource(root,selection=null,expectedManifestSha256=undefined){
 // Never elevate self-described catalogue integrity into construction authority.
 const pin=requireCatalogueManifestSha256(expectedManifestSha256);
 const result=await validateNativeSourceCatalogue(root,selection,pin);
 // Selected loads are diagnostic, not enough to establish exclusive ownership.
 if(selection===null)result.extracted.overview=surfaceWaterwayOverview(result.extracted.overview,result.extracted.chunkMap);
 const {source}=result.manifest;
 return {...result,osm:{filePath:result.sourceFile,sha256:source.sha256,byteSize:source.byteSize,provenance:source.provenance??'local source catalogue; provider unverified'}};
}
