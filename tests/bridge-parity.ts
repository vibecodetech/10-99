import './short-bridge-support-plan.ts';
import fs from 'node:fs'
import * as T from 'three'
import { GeospatialPipeline } from '../src/geospatial/geospatialPipeline.ts'
import { narcoHydrology } from '../src/world/narcoHydrology.ts'
import { narcoElevationGrid,parseNarcoElevationBinary } from '../src/world/narcoElevationGrid.ts'
import { verifySurfaceParity } from '../src/dev/surfaceParity.ts'
import { WorldCollisionSystem } from '../src/planet/worldCollisionSystem.ts'
import { buildChunkRoadsGeometry } from '../src/planet/chunkRoadBuilder.ts'
import { buildChunkBuildingsGeometry } from '../src/planet/chunkBuildingBuilder.ts'
const base='public/narco-world/regions/belize/';
for (const [id,key] of [['belize','setNationalGrid'],['belize_city','setCityInsetGrid']]) {
 const b=fs.readFileSync(base+'elevation_'+id+'.bin');narcoElevationGrid[key](parseNarcoElevationBinary(id,b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)));
}
narcoHydrology.ingestOverview(JSON.parse(fs.readFileSync(base+'overview_vectors.json','utf8')))
const chunks={...JSON.parse(fs.readFileSync(base+'chunk_packs/pack_r8_c5.json','utf8')),...JSON.parse(fs.readFileSync(base+'chunk_packs/pack_r9_c5.json','utf8'))};
const pipe=new GeospatialPipeline()
const tested = new Set<string>();
for (const q of ['bz_r89_c58','bz_r90_c57']) {
const c=chunks[q];for (const ch of Object.values(chunks)) if(Math.abs(ch.row-c.row)<=1 && Math.abs(ch.col-c.col)<=1) narcoHydrology.ingestChunk(ch)
const lat=(c.bounds.minLat+c.bounds.maxLat)/2,lon=(c.bounds.minLon+c.bounds.maxLon)/2,my=111132,mx=111320*Math.cos(lat*Math.PI/180);
const roads=buildChunkRoadsGeometry(c,lat,lon,my,mx,pipe);
const buildings=buildChunkBuildingsGeometry(c,lat,lon,my,mx,pipe);
const sys=new WorldCollisionSystem();sys.registerChunk({...c.bounds,chunkId:c.id,strips:roads.strips,disks:roads.disks,buildings:buildings.colliders,barriers:roads.barriers,culvertCount:0});
const mat=new T.MeshBasicMaterial({side:T.DoubleSide});
function check(la,lo,pieces,y=NaN) {
 const x=(lo-lon)*mx,z=-(la-lat)*my;const d=(x*x+z*z)/(2*6371008.8);const from=new T.Vector3(x,200,z),down=new T.Vector3(0,-1,0);
 const ray=new T.Raycaster(from,down);const vals={};for(const [n,geom] of Object.entries(pieces)) if(geom){ const hits=ray.intersectObject(new T.Mesh(geom,mat)); vals[n]=hits.slice(0,4).map(h=>Number((h.point.y+d).toFixed(3))); }
 const terrain=pipe.sampleElevation(la,lo);const surface=sys.querySurface(la,lo,Number.isNaN(y)?terrain:y,terrain);return {lat:la,lon:lo,terrain,mesh:vals,surface};
}
for(const name of ['Swing Bridge','BelCan Bridge']){
 const r=c.roads.find(x=>x.name===name);if(!r)continue;
 const [[lat1,lon1],[lat2,lon2]]=r.coords;const east=(lon2-lon1)*mx,north=(lat2-lat1)*my,L=Math.hypot(east,north);for(const off of [0,r.width/2+.65]) {
 const la=(lat1+lat2)/2+east/L*off/my, lo=(lon1+lon2)/2-north/L*off/mx;
 if(off && !roads.bridgeWalkways && name==="BelCan Bridge") continue;
 const pieces={asphalt:roads.asphalt,concrete:roads.bridgeWalkways};
 const geometry=check(la,lo,pieces,0);
 const hits=off===0?geometry.mesh.asphalt:geometry.mesh.concrete;
 if (!hits?.length) throw Error(name+' required rendered mesh missing');
 const visible=Math.max(...hits);
 const supported=check(la,lo,pieces,visible-0.22);
 const drift=Math.abs(visible-supported.surface.elevM);
 if(drift>0.005 || !supported.surface.hasCollider) throw Error(name+' support mismatch '+drift);
 const below=check(la,lo,pieces,-2);
 if(below.surface.surfaceKind==='bridge'||below.surface.surfaceKind==='sidewalk') throw Error(name+' overhead support');
 if (verifySurfaceParity(visible, supported.surface).status !== 'PASS') throw Error('production verifier rejected valid fixture');
 const wrong = new WorldCollisionSystem();
 wrong.registerChunk({...c.bounds,chunkId:c.id,strips:roads.strips.map(s=>({...s,startElevM:s.startElevM-0.239,endElevM:s.endElevM-0.239,triangles:s.triangles?.map(([a,b,c])=>[[a[0],a[1],a[2]-0.239],[b[0],b[1],b[2]-0.239],[c[0],c[1],c[2]-0.239]] as const)})),disks:roads.disks.map(d=>({...d,elevM:d.elevM-0.239})),buildings:[],barriers:[],culvertCount:0});
 const wrongSupport = wrong.querySurface(la,lo,visible,geometry.terrain);
 if (verifySurfaceParity(visible, wrongSupport).status !== 'FAIL') throw Error('registered displaced collider unexpectedly passed');
 const missing = new WorldCollisionSystem().querySurface(la,lo,visible,geometry.terrain);
 if (verifySurfaceParity(visible, missing).status !== 'FAIL') throw Error('missing collider unexpectedly passed');
 if (verifySurfaceParity(null, supported.surface).status !== 'NOT_VERIFIED') throw Error('missing mesh probe falsely verified');
 tested.add(name + ':' + (off === 0 ? 'road' : 'walkway'));
 console.log(name,off,'mesh delta (m)',drift);

 }
}
}

if (!tested.has('Swing Bridge:road') || !tested.has('Swing Bridge:walkway') || !tested.has('BelCan Bridge:road')) throw Error('Required bridge coverage missing: '+[...tested].join(','));
