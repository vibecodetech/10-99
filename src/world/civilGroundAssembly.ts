/**
 * File: src/world/civilGroundAssembly.ts — reviewed native ground asset contract.
 * L2 serializable constructed data, not raw map features, renderer state or survey.
 * Depends on no modules. Producers civilGroundAssemblyCodec.ts (construction
 * invocation), civilGroundReviewCompiler.ts; consumers worldRegistryTypes.ts,
 * civilGroundReplacement.ts, reviewedGroundAdmission.mjs.
 * Public CivilGroundAssembly, CivilGroundMaterial and geographic triangles.
 * WGS84 [lat,lon,ASL metres]; source IDs and review references are mandatory.
 * Whole self-contained ground batch only; no bridges, structures or arbitrary
 * cross-chunk clipping. Exact reviewed removals explicitly expose ground.
 * Complete marking inventory is required even if empty; no inferred stripes.
 * No IO, runtime mutation or automatic authorization. Tests
 * civil-ground-replacement.ts; knowledge notes/continuation.md. Staged.
 */
export type CivilGroundMaterial='asphalt'|'unpaved'|'concreteRoad'|'curb'|'redCurb'|'yellowCurb'|'turf';
export type CivilGroundVertex=readonly [lat:number,lon:number,asl:number];
export type CivilGroundTriangle=readonly [CivilGroundVertex,CivilGroundVertex,CivilGroundVertex];
export type CivilGroundPoint=readonly [lat:number,lon:number];
export type CivilGroundRole='road'|'sidewalk'|'median'|'refuge';
export type CivilGroundTop={sourceId:string;role:CivilGroundRole;material:CivilGroundMaterial;triangle:CivilGroundTriangle};
export type CivilGroundWall={sourceId:string;material:'curb'|'redCurb'|'yellowCurb';triangle:CivilGroundTriangle};
export type CivilGroundRemoval={reference:string;triangle:readonly [CivilGroundPoint,CivilGroundPoint,CivilGroundPoint]};
export type CivilGroundMarking={sourceId:string;color:'white'|'yellow';triangle:CivilGroundTriangle};
export interface CivilGroundAssembly {
 readonly schema:1;
 readonly chunkId:string;
 readonly reviewReference:string;
 readonly markingReviewReference:string;
 readonly sourceIds:readonly string[];
 /** Grade provenance is explicit for compiled review assets, not a survey assertion. */
 readonly gradeEvidence?:readonly {id:string;basis:'measured'|'source-derived'|'estimated';reference:string}[];
 readonly roadIds:readonly string[];
 readonly junctionKeys:readonly string[];
 readonly roundaboutIds:readonly string[];
 readonly tops:readonly CivilGroundTop[];
 readonly walls:readonly CivilGroundWall[];
 readonly removals:readonly CivilGroundRemoval[];
 readonly markings:readonly CivilGroundMarking[];
}
