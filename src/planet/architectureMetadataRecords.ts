/**
 * File: src/planet/architectureMetadataRecords.ts — L3 packet metadata admission.
 * Owns runtime checks of door definitions, nameplate geometry and inspection
 * records, not building generation, hashing, projection, pose ownership or IO.
 * Depends on architectureAsset.ts (type only); producer contracts are
 * buildingDoorDefinition.ts, buildingNameSigns.ts, chunkBuildingDetails.ts and
 * buildingConstructionPolicy.ts. Consumers architectureResultOwners.ts,
 * architectureStore.ts. Public hasValidArchitectureMetadataRecords.
 * WGS84 degrees, signed local/ASL metres, metres/degree, normalized directions,
 * nonnegative metric extents and safe integral storey counts. Deterministic
 * read-only scan; rejects malformed records before their consumers run.
 * Direction tolerance 1e-6 is a numerical contract, not a surveyed dimension.
 * Does not establish source identity, cross-owner uniqueness, mesh equivalence,
 * derived geometry overflow bounds or complete building construction.
 * Tests tests/architecture-metadata-admission.ts; knowledge
 * artifacts/r219-metadata-admission-audit.md; CHANGELOG.md (next release).
 * Status: R219 uncommitted candidate; hosted and owner validation outstanding.
 */
import type {ArchitecturePacket} from './architectureAsset.ts';

type RecordValue=Record<string,unknown>;
// Clone and archive records have ordinary or null prototypes. Iterating arrays
// rather than using every() ensures sparse slots do not bypass admission.
function record(value:unknown):value is RecordValue{
 if(value===null||typeof value!=='object')return false;
 const prototype=Object.getPrototypeOf(value);
 return prototype===Object.prototype||prototype===null;
}
// Numeric strings, null, NaN and infinity are not physical numbers.
function finite(value:unknown):value is number{return typeof value==='number'&&Number.isFinite(value);}
function nonnegative(value:unknown):value is number{return finite(value)&&value>=0;}
function positive(value:unknown):value is number{return finite(value)&&value>0;}
function count(value:unknown):value is number{return nonnegative(value)&&Number.isSafeInteger(value);}
function text(value:unknown):value is string{return typeof value==='string';}
function identity(value:unknown):value is string{return text(value)&&value.trim().length>0;}
function position(lat:unknown,lon:unknown):boolean{
 return finite(lat)&&Math.abs(lat)<=90&&finite(lon)&&Math.abs(lon)<=180;
}
// The producer normalizes its facade/partition tangent in binary64; tolerate
// rounding without allowing the nominal width to become an arbitrary scale.
function unit(x:unknown,z:unknown):boolean{
 return finite(x)&&finite(z)&&Math.abs(Math.hypot(x,z)-1)<=1e-6;
}
// A door may have no display name, but its stable pose key and local chart
// must exist. Door pose and barrier math divide by the two chart scales.
function door(value:unknown):value is RecordValue&{id:string}{
 if(!record(value))return false;
 const d=value;
 return identity(d.id)&&text(d.name)&&record(d.hinge)&&finite(d.hinge.e)&&finite(d.hinge.s)&&
  unit(d.ux,d.uz)&&positive(d.width)&&positive(d.height)&&finite(d.floorY)&&
  position(d.lat,d.lon)&&positive(d.my)&&positive(d.mx);
}
// Sign atlas consumes a string name, a normalized tangent and a finite local
// rectangle. Empty names never come from the existing nameplate producer.
function sign(value:unknown):boolean{
 if(!record(value))return false;
 const s=value;
 return identity(s.id)&&identity(s.name)&&finite(s.x)&&finite(s.y)&&finite(s.z)&&
  unit(s.dx,s.dz)&&positive(s.width)&&positive(s.height);
}
const SEMANTICS:ReadonlySet<unknown>=new Set(['bank','school','retail','church','civic','hotel','industrial','residential']);
const OUTCOMES:ReadonlySet<unknown>=new Set(['unresolved','partial','levels-constructed']);
const REASONS:ReadonlySet<unknown>=new Set(['detail-deferred','entry-unresolved','compound-unresolved','grade-unresolved','level-evidence-conflict','footprint-conflict','stairs-unresolved','levels-constructed']);
// Retain legacy optional inspection metadata. Where a construction outcome is
// supplied, it must carry the producer's states and coherent integral counts.
function construction(value:unknown,levels:number,constructed:unknown):boolean{
 if(value===undefined)return true;
 if(!record(value))return false;
 const c=value;
 return OUTCOMES.has(c.status)&&REASONS.has(c.reason)&&count(c.representedLevels)&&c.representedLevels===levels&&
  count(c.constructedLevels)&&c.constructedLevels<=levels&&count(c.partitionedLevels)&&c.partitionedLevels<=c.constructedLevels&&
  (constructed===undefined||constructed===c.constructedLevels);
}
// Inspection heights are signed ASL. Unknown/unconstructed doorway height can
// be zero; bounding extents may be zero. Never invent a positive survey size.
function inspection(value:unknown):boolean{
 if(!record(value))return false;
 const r=value;
 return identity(r.id)&&text(r.name)&&SEMANTICS.has(r.semanticKind)&&text(r.osmKind)&&text(r.provenance)&&
  position(r.lat,r.lon)&&nonnegative(r.widthM)&&nonnegative(r.depthM)&&positive(r.heightM)&&
  (r.footprintAreaM2===undefined||nonnegative(r.footprintAreaM2))&&count(r.levels)&&r.levels>0&&
  (r.constructedLevels===undefined||(count(r.constructedLevels)&&r.constructedLevels<=r.levels))&&
  construction(r.construction,r.levels,r.constructedLevels)&&positive(r.floorHeightM)&&nonnegative(r.doorHeightM)&&
  finite(r.baseElevM)&&finite(r.roofElevM)&&r.roofElevM>=r.baseElevM&&
  (r.distanceM===undefined||nonnegative(r.distanceM));
}
// Call after structural admission. Duplicate door IDs within one packet would
// share a changed-pose key; reject rather than silently alias the door state.
export function hasValidArchitectureMetadataRecords(packet:ArchitecturePacket):boolean{
 const seen=new Set<string>();
 for(const d of packet.records.entryDoors){
  if(!door(d)||seen.has(d.id))return false;
  seen.add(d.id);
 }
 for(const s of packet.records.nameSigns)if(!sign(s))return false;
 for(const r of packet.records.inspectRecords)if(!inspection(r))return false;
 return true;
}
