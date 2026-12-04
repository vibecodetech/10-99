/**
 * File: src/geodesy/physicalVerticalReference.ts — explicit physical height references.
 * L2/L3 pure contracts. Owns signed positive-up metres, datum identity and relative
 * vertical arithmetic; does not own source admission, geoid lookup, water levels,
 * spatial transforms, geometry or collision. Depends on no runtime module.
 * Consumers world/terrainVerticalContract.ts, planet/nativeTerrainPatch.ts and
 * tests/physical-vertical-reference.ts. Public ReferencedHeight, NormalizedTerrainHeight,
 * normalizeReferencedHeight, offsetReferencedHeight, differenceReferencedHeights,
 * readNormalizedTerrainHeight. Finite SI metres; EPSG:4979/3855/5773 only.
 * Same-datum vertical separation applies at the same geographical position; it is
 * not an ECEF distance or permission to infer wetness. Legacy heights are NOT admitted.
 * Deterministic, no I/O. Null denotes absent source only, never datum zero.
 * R68 register, geodesy-physics.md. Implemented migration contract, not live authority.
 */
export type PhysicalVerticalDatum='EPSG:4979'|'EPSG:3855'|'EPSG:5773';
export type ReferencedHeight=Readonly<{datum:PhysicalVerticalDatum;metres:number}>;
export type NormalizedTerrainHeight=Readonly<{
 sourceDatum:PhysicalVerticalDatum;sourceHeightM:number;undulationM:number|null;ellipsoidHeightM:number;
}>;
function checkedDatum(datum:unknown):PhysicalVerticalDatum{
 if(datum!=='EPSG:4979'&&datum!=='EPSG:3855'&&datum!=='EPSG:5773')throw RangeError('Physical height: unsupported datum');
 return datum;
}
function finite(n:number):number{
 if(!Number.isFinite(n))throw RangeError('Physical height: nonfinite metres');return n;
}
/** A gravity-related height requires its matching, already admitted geoid value. */
export function normalizeReferencedHeight(datum:PhysicalVerticalDatum,H:number,N:number|null):NormalizedTerrainHeight{
 checkedDatum(datum);finite(H);
 // An ellipsoidal source is already normalized; applying a geoid twice is invalid.
 if(datum==='EPSG:4979'?N!==null:N===null)throw RangeError('Physical height: incompatible geoid contribution');
 const h=finite(N===null?H:H+finite(N));
 return Object.freeze({sourceDatum:datum,sourceHeightM:H,undulationM:N,ellipsoidHeightM:h});
}
/** Snapshot caller-supplied records and reject conflicting redundant coordinates. */
export function readNormalizedTerrainHeight(value:NormalizedTerrainHeight):NormalizedTerrainHeight{
 if(!value||typeof value!=='object')throw RangeError('Physical height: missing reference record');
 const {sourceDatum,sourceHeightM,undulationM,ellipsoidHeightM}=value;
 const checked=normalizeReferencedHeight(sourceDatum,sourceHeightM,undulationM);
 if(checked.ellipsoidHeightM!==ellipsoidHeightM)throw RangeError('Physical height: inconsistent normalized metres');
 return checked;
}
/** Add a physical clearance/structural offset without changing datum. */
export function offsetReferencedHeight(value:ReferencedHeight,offsetM:number):ReferencedHeight{
 const {datum,metres}=value;
 return Object.freeze({datum:checkedDatum(datum),metres:finite(finite(metres)+finite(offsetM))});
}
/** Compare co-located heights only when both use the same explicit vertical reference. */
export function differenceReferencedHeights(upper:ReferencedHeight,lower:ReferencedHeight):number{
 const a=checkedDatum(upper.datum),b=checkedDatum(lower.datum);
 if(a!==b)throw RangeError('Physical height: mixed vertical datums');
 return finite(finite(upper.metres)-finite(lower.metres));
}
