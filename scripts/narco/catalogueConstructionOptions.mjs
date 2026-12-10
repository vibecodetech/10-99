/**
 * File: scripts/narco/catalogueConstructionOptions.mjs — pinned catalogue CLI contract.
 * L2 construction entrypoint only; owns option pairing and validation, not source
 * acquisition, IO, geometry, authorization of provider truth, or publication.
 * Depends on node:path, catalogueManifest.mjs; consumer belizeWorldBuilder.mjs.
 * Exports parseCatalogueConstructionOptions(args), returns null or absolute root
 * plus an independently supplied lowercase SHA-256. No geographic units.
 * Deterministic for supplied args and cwd, no writes. Reject ambiguous, missing,
 * duplicate, orphan or malformed pins and force-download conflicts explicitly.
 * Tests catalogue-construction-options.mjs via catalogue-json.mjs;
 * docs r147-catalogue-pin-audit.md and CHANGELOG_BACKEND.md. Status implemented offline.
 */
import path from 'node:path';
import {requireCatalogueManifestSha256} from './catalogueManifest.mjs';

/** Match the exact option or its equals form; a bare option is invalid. */
function option(args,name){
 const matches=args.filter(arg=>arg===name||arg.startsWith(name+'='));
 if(matches.length>1||matches.some(arg=>!arg.startsWith(name+'=')||!arg.slice(name.length+1)))
  throw Error('Invalid or duplicate '+name);
 return matches.length?matches[0].slice(name.length+1):undefined;
}

/** Pair catalogue path and pin; unrelated construction flags remain untouched. */
export function parseCatalogueConstructionOptions(args){
 const root=option(args,'--native-source-catalogue');
 const expectedManifestSha256=option(args,'--native-source-catalogue-sha256');
 if(root===undefined){
  if(expectedManifestSha256!==undefined)throw Error('Catalogue manifest pin requires a catalogue path');
  return null;
 }
 if(args.includes('--force-download'))throw Error('Cannot force-download a pinned local source catalogue');
 return {root:path.resolve(root),expectedManifestSha256:requireCatalogueManifestSha256(expectedManifestSha256)};
}
