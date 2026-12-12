/**
 * File: src/planet/constructionCoordinateLru.ts — bounded exact coordinate cache.
 * L3 derived sample storage; owns numeric pair keys and recency links only.
 * Non-responsibilities: source sampling, geographic validation, revision policy,
 * tracing, persistence or mesh ownership. No IO; deterministic synchronous use.
 * Depends on ECMAScript Map. Consumer constructionElevationMemo.ts;
 * tests/construction-coordinate-lru.ts. Public ConstructionCoordinateLru.
 * Inputs are finite WGS84 degree pairs and finite metre values; +0/-0 keys
 * are equivalent, as in the previous decimal-string key contract.
 * Each entry belongs to one row and one recency list; oldest evicted before
 * admission, empty rows removed, capacity counts entries not measured RAM.
 * Failure: invalid capacity, coordinate or value throws; no silent clipping.
 * KB r191-release-audit.md; CHANGELOG pending scheduled R193 publication.
 * Status: candidate; local CPU parity required, GPU/browser not established.
 */
type Entry={lat:number;lon:number;value:number;older:Entry|null;newer:Entry|null};
export class ConstructionCoordinateLru{
 private readonly rows=new Map<number,Map<number,Entry>>();
 private oldest:Entry|null=null;
 private newest:Entry|null=null;
 private count=0;
 constructor(private readonly capacity:number){
  if(!Number.isSafeInteger(capacity)||capacity<1)throw Error('Invalid elevation cache capacity');
 }
 get size():number{return this.count;}
 /** Discard only derived entries; no source or permanent terrain ownership. */
 clear():void{this.rows.clear();this.oldest=null;this.newest=null;this.count=0;}
 /** Exact numeric pair lookup avoids decimal-string conversion on the hot path. */
 get(lat:number,lon:number):number|undefined{
  if(!Number.isFinite(lat)||!Number.isFinite(lon))throw Error('Nonfinite coordinate cache lookup');
  const entry=this.rows.get(lat)?.get(lon);
  if(!entry)return undefined;
  if(entry!==this.newest){this.unlink(entry);this.append(entry);}
  return entry.value;
 }
 /** Admit a finite sample, replacing an existing pair without extra residency. */
 set(lat:number,lon:number,value:number):void{
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||!Number.isFinite(value))throw Error('Nonfinite coordinate cache entry');
  const existing=this.rows.get(lat)?.get(lon);
  if(existing){existing.value=value;if(existing!==this.newest){this.unlink(existing);this.append(existing);}return;}
  if(this.count===this.capacity){
   const victim=this.oldest;
   if(!victim)throw Error('Construction coordinate cache missing oldest');
   const row=this.rows.get(victim.lat);
   if(!row?.delete(victim.lon))throw Error('Construction coordinate cache missing owner');
   // Empty latitude rows must not outlive the last owned entry.
   if(row.size===0)this.rows.delete(victim.lat);
   this.unlink(victim);this.count--;
  }
  let row=this.rows.get(lat);
  if(!row){row=new Map();this.rows.set(lat,row);}
  const entry:Entry={lat,lon,value,older:null,newer:null};
  row.set(lon,entry);this.append(entry);this.count++;
 }
 /** Detach links without changing the lookup owner or entry count. */
 private unlink(entry:Entry):void{
  if(entry.older)entry.older.newer=entry.newer;else this.oldest=entry.newer;
  if(entry.newer)entry.newer.older=entry.older;else this.newest=entry.older;
  entry.older=null;entry.newer=null;
 }
 /** Append the newest member; handles both empty and populated lists. */
 private append(entry:Entry):void{
  entry.older=this.newest;
  if(this.newest)this.newest.newer=entry;else this.oldest=entry;
  this.newest=entry;
 }
}
