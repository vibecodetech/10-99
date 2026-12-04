/**
 * File: scripts/verifyTerrainReviewRelease.mjs — optional reviewed patch build admission.
 * L2 release tooling. Depends on terrainReviewSession.ts, terrainAssetCatalogue.ts,
 * verifyTerrainReleaseStage.mjs and Node path. Consumer preparePagesRelease.mjs;
 * tests/terrain-asset-catalogue.ts. Public verifyTerrainReviewRelease.
 * Bind explicit build configuration to the already verified stage, exact decoded extent,
 * independently supplied hash and reviewed bare-ground/geoid selection. No runtime IO,
 * compilation, source mutation, deployment or production terrain authority. Fail closed.
 * Bytes/SHA-256; research-only. R67 register, operations.md. Implemented local release gate.
 */
import path from 'node:path';
import {parseTerrainReviewConfig,verifyTerrainReviewSelection} from '../src/world/terrainReviewSession.ts';
import {verifyTerrainAssetCatalogue} from '../src/world/terrainAssetCatalogue.ts';
import {readBoundedTerrainFile} from './verifyTerrainReleaseStage.mjs';
export async function verifyTerrainReviewRelease(worldRoot,verifiedStage,raw){
 const config=parseTerrainReviewConfig(raw);if(!config)return null;
 // A review-enabled build cannot advertise a missing/different reviewed static catalogue.
 if(!verifiedStage||verifiedStage.sha256!==config.sha256)throw Error('Terrain review build requires matching verified stage');
 const bytes=readBoundedTerrainFile(path.join(worldRoot,'terrain-packs','catalogue.json'),1048576,config.bytes);
 const catalogue=await verifyTerrainAssetCatalogue(Uint8Array.from(bytes).buffer,config.sha256);
 verifyTerrainReviewSelection(config,catalogue);
 return Object.freeze({sha256:config.sha256,terrainIds:config.terrainIds,geoidId:config.geoidId,authority:'research-only'});
}
