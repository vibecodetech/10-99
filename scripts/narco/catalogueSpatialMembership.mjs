/**
 * File: scripts/narco/catalogueSpatialMembership.mjs — source-grid ownership.
 * L2 offline catalogue boundary; owns deterministic cell identity, bounds and
 * source feature membership replay, not geometry clipping, mesh, survey,
 * source acquisition, runtime streaming or physical collision. Depends on
 * sourceArchive.mjs (legacy Belize grid bounds), civilSourceCoverage.mjs,
 * civilRelationEvidence.mjs, siteSourceEvidence.mjs. Consumers:
 * belizeOsmExtractor.mjs, nativeSourceCatalogue.mjs,
 * validateNativeSourceCatalogue.mjs; tests/osm-pbf-extraction.mjs.
 * WGS84 [latitude, longitude] degrees; configurable southwest grid and ID
 * prefix. Legacy schema 1 fixes the Belize grid and historical round6 bounds.
 * Line/area evidence uses existing coverage policy; buildings/natural areas
 * retain their original single-owner policy. Rounded POIs have single owner
 * but exact spatial replay is not claimed. No IO, no mutation of source data.
 * Invalid chunk bounds, missing/extra memberships reject. No inferred geometry.
 * Tests: tests/osm-pbf-extraction.mjs. Docs: r135-spatial-membership-audit.md,
 * world-reconstruction.md, continuation-state.md, CHANGELOG.md.
 * Status: implemented offline admission; national historical replay blocked.
 */
import {BELIZE_BOUNDS} from './sourceArchive.mjs';
import {sourceCoverageCells} from './civilSourceCoverage.mjs';
import {relationCoverage} from './civilRelationEvidence.mjs';
import {siteCoverage} from './siteSourceEvidence.mjs';

export const BELIZE_SOURCE_GRID=Object.freeze({...BELIZE_BOUNDS,size:0.02,prefix:'bz'});
const round6=n=>Math.round(n*1e6)/1e6;

/** Preserve the historical writer's represented bounds, not clipped geometry. */
export function sourceChunkBounds(grid,row,col){
 return {minLat:round6(grid.minLat+row*grid.size),maxLat:round6(grid.minLat+(row+1)*grid.size),
  minLon:round6(grid.minLon+col*grid.size),maxLon:round6(grid.minLon+(col+1)*grid.size)};
}
export function sourceChunkId(grid,row,col){return `${grid.prefix}_r${row}_c${col}`;}

/** The point owner uses the same floor rule as the source extractor. */
export function sourcePointCell(grid,point){
 if(!Array.isArray(point)||point.length!==2||!point.every(Number.isFinite))throw Error('Invalid catalogue owner coordinate');
 return [Math.floor((point[0]-grid.minLat)/grid.size),Math.floor((point[1]-grid.minLon)/grid.size)];
}

/** Directory bounds must be those of the named cell, not arbitrary boxes. */
export function assertSourceChunk(grid,id,chunk){
 const {row,col,bounds}=chunk;
 if(!Number.isSafeInteger(row)||!Number.isSafeInteger(col)||row<0||col<0||
    row>Math.floor((grid.maxLat-grid.minLat)/grid.size)||col>Math.floor((grid.maxLon-grid.minLon)/grid.size)||
    id!==sourceChunkId(grid,row,col)||!bounds||Object.keys(bounds).length!==4||
    Object.entries(sourceChunkBounds(grid,row,col)).some(([key,value])=>bounds[key]!==value)){
  throw Error(`Spatial catalogue chunk bounds mismatch ${id}`);
 }
}

/** Replay the extractor's declared membership policy, not a new approximation.
 * POI records retain rounded coordinates, so exact point-owner replay is not
 * possible at grid boundaries without original unrounded node coordinates. */
function expectedCells(grid,family,record){
 switch(family){
 case 'roads':case 'waterways':return sourceCoverageCells(record.coords,grid);
 case 'civilFeatures':return record.sourceType==='relation'?relationCoverage(record,grid):sourceCoverageCells(record.coordinates,grid,record.geometryKind);
 case 'siteFeatures':return siteCoverage(record,grid);
 case 'buildings':return [sourcePointCell(grid,record.center)];
 case 'naturalAreas':return [sourcePointCell(grid,record.coords[Math.floor(record.coords.length/2)])];
 case 'pois':return null;
 default:throw Error(`Unknown spatial catalogue family ${family}`);
 }
}

/** Build one family's reverse membership index from the persisted directory.
 * The caller consumes one family at a time to avoid a second full catalogue. */
export function indexSourceMembership(chunks,family){
 const byRecord=new Map();
 for(const [id,chunk] of Object.entries(chunks)){
  const refs=chunk.refs?.[family];
  if(!Array.isArray(refs)||new Set(refs).size!==refs.length)throw Error(`Invalid catalogue membership ${id} ${family}`);
  for(const ref of refs){
   if(!byRecord.has(ref))byRecord.set(ref,new Set());
   byRecord.get(ref).add(id);
  }
 }
 return byRecord;
}

/** Compare actual ownership with the source policy; no publication or repair
 * of coordinates occurs here. Returning the boolean allows readers to retain
 * their earlier missing-ID diagnostics before reporting geometric mismatch. */
export function sourceMembershipMatches(grid,family,record,actual){
 const expected=expectedCells(grid,family,record);
 if(expected===null)return actual?.size===1;
 return Boolean(actual&&expected.length>0&&actual.size===expected.length&&
  expected.every(([r,c])=>actual.has(sourceChunkId(grid,r,c))));
}

/** Producer-side full check: prevent persisting a spatially inconsistent table. */
export function assertSourceMembership(grid,chunks,tables){
 for(const [id,chunk] of Object.entries(chunks))assertSourceChunk(grid,id,chunk);
 for(const [family,table] of tables){
  const actual=indexSourceMembership(chunks,family);
  for(const record of table.values())if(!sourceMembershipMatches(grid,family,record,actual.get(record.id)))
   throw Error(`Spatial catalogue membership mismatch ${family} ${record.id}`);
 }
}
