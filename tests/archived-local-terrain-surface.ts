/**
 * File: tests/archived-local-terrain-surface.ts — packaged geographic bed replay.
 * CPU integration of national/city elevation archives, archived Macal hydrology,
 * production micro-terrain mesh and independent Three.js raycast vs physical query.
 * No chunk infrastructure seating, GPU clipping, independent surveyed data or
 * gameplay acceptance. Loads existing persisted L2 only; no network/write.
 * Depends on geospatialPipeline, narcoElevationGrid, narcoHydrology, localTerrainFrame,
 * localTerrainSurface, microTerrainGrid/Geometry, worldCollisionSystem, three, fs/assert.
 * Registered by validateGeometry.mjs; WGS84 degrees/legacy positive-up metres.
 * Knowledge unified-construction.md, R96 register; CHANGELOG R96. Candidate.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {narcoElevationGrid,parseNarcoElevationBinary} from '../src/world/narcoElevationGrid.ts';
import {narcoHydrology} from '../src/world/narcoHydrology.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
import {LocalTerrainFrame} from '../src/planet/localTerrainFrame.ts';
import {createMicroTerrainGrid} from '../src/planet/microTerrainGrid.ts';
import {rebuildMicroTerrainGeometry} from '../src/planet/microTerrainGeometry.ts';
import {LocalTerrainSurface} from '../src/planet/localTerrainSurface.ts';
import {WorldCollisionSystem} from '../src/planet/worldCollisionSystem.ts';
const root='public/narco-world/regions/belize/';
for(const id of ['belize','belize_city'] as const){const bytes=fs.readFileSync(root+'elevation_'+id+'.bin');const grid=parseNarcoElevationBinary(id,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));assert.ok(grid);if(id==='belize')narcoElevationGrid.setNationalGrid(grid);else narcoElevationGrid.setCityInsetGrid(grid);}
const chunk=(JSON.parse(fs.readFileSync(root+'chunk_packs/pack_r7_c1.json','utf8')) as Record<string,NarcoChunkData>).bz_r72_c14;
const river=chunk.waterways.find(w=>w.id==='rw_206851171');assert.ok(river);narcoHydrology.ingestChunk({...chunk,roads:[],buildings:[],waterways:[river]});
const [a,b]=river.coords,pipe=new GeospatialPipeline(),mat=new MeshBasicMaterial(),registry=new WorldCollisionSystem();
const anchors=[{name:'Belize City',lat:17.495376,lon:-88.186983},{name:'Macal River',lat:(a[0]+b[0])/2,lon:(a[1]+b[1])/2},{name:'Maya Mountains',lat:16.5,lon:-88.8}];
const reports=[];
for(const {name,lat,lon} of anchors){
 const f=new LocalTerrainFrame(lat,lon),g=createMicroTerrainGrid(true),mesh=new Mesh(g,mat);mesh.updateMatrixWorld(true);
 const classification=rebuildMicroTerrainGeometry(g,f,(la,lo)=>pipe.sampleTerrain(la,lo,true));
 const surface=new LocalTerrainSurface(g,f,classification);registry.setLocalTerrainFallback((la,lo)=>surface.elevation(la,lo,289.2,()=>false));
 let dry=0,wet=0,mixed=0,maxRawDelta=0,maxRepairedDelta=0,maxMixedDelta=0;
 // Off-grid probes test interpolation rather than merely comparing vertices.
 for(let x=-120.3;x<=120.3;x+=24.06)for(let z=-120.3;z<=120.3;z+=24.06){
  const p=f.coordinate(x,z),sample=pipe.sampleTerrain(p.latDeg,p.lonDeg,true),raw=sample.elevationMeters;
  const hit=registry.querySurface(p.latDeg,p.lonDeg,raw,raw);assert.equal(hit.hasCollider,false);
  if(!sample.isLand){assert.equal(hit.elevM,raw);assert.equal(hit.waterSurfaceElevM,sample.waterSurfaceElevM);wet++;continue;}
  const hi=raw+2000,start=new Vector3(),end=new Vector3();f.point(p.latDeg,p.lonDeg,hi,start);f.point(p.latDeg,p.lonDeg,hi-1000,end);
  const ray=new Raycaster(start,end.sub(start).normalize()).intersectObject(mesh,false)[0];assert.ok(ray);
  const visible=hi-ray.distance;
  const admitted=surface.elevation(p.latDeg,p.lonDeg,289.2,()=>false);
  if(admitted===null){assert.equal(hit.elevM,raw);maxMixedDelta=Math.max(maxMixedDelta,Math.abs(raw-visible));mixed++;continue;}
  const delta=Math.abs(hit.elevM-visible);assert.ok(delta<.00002,`${name} dry ray mismatch ${delta}`);
  maxRawDelta=Math.max(maxRawDelta,Math.abs(raw-visible));maxRepairedDelta=Math.max(maxRepairedDelta,delta);dry++;
 }
 reports.push({name,dry,wet,mixed,maxRawDeltaM:maxRawDelta,maxRepairedDeltaM:maxRepairedDelta,maxMixedDeltaM:maxMixedDelta});g.dispose();
}
registry.setLocalTerrainFallback(null);mat.dispose();assert.ok(reports.some(r=>r.dry>0&&r.maxRawDeltaM>0.01));assert.ok(reports.some(r=>r.wet>0));assert.ok(reports.some(r=>r.mixed>0));console.log(JSON.stringify({status:'PASS',reports}));
