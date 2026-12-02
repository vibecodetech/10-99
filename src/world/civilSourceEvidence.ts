/**
 * File: src/world/civilSourceEvidence.ts — persisted native civil evidence types.
 * L2 schema contract, owns no state or IO. Depends on no modules.
 * Consumers: worldRegistryTypes.ts, future construction validation and
 * reconstruction planners. Producers: scripts/narco/civilSourceEvidence.mjs and civilRelationEvidence.mjs.
 * WGS84 [latitude,longitude] degrees; ordered decimal OSM node IDs.
 * Unknown or incomplete evidence must not become a surveyed road, paint,
 * ramp, median, island or support collider. Raw tags retain source meaning.
 * Deterministic serializable types; backward compatibility is optional
 * chunk-level presence, not implicit empty/surveyed coverage. No renderer
 * or runtime geometry implementation here. Tests civil-source-evidence.mjs;
 * knowledge world-reconstruction.md. Status: staged.
 */
export type CivilSourceRole = 'crossing' | 'crossing_restriction' | 'refuge_path'
  | 'island_presence' | 'island_area' | 'kerb' | 'sidewalk_path' | 'pavement_area';
export type CivilSourceGeometryKind = 'point' | 'line' | 'area' | 'multipolygon' | 'incomplete';
export type CivilMarkingEvidence = 'marked' | 'unmarked' | 'unknown' | 'conflict';
export type CivilSourceCoordinate = readonly [latitude: number, longitude: number];

/** Source roles and marking evidence are deliberately separate from the
 * future physical construction plan and from independently measured features. */
export type CivilRelationMember={readonly type:'node'|'way'|'relation';readonly role:string;readonly ref:string;
  readonly nodeRefs?:readonly string[];readonly coordinates?:readonly (CivilSourceCoordinate|null)[];readonly tags?:Readonly<Record<string,string>>};
export type CivilRelationRing={readonly role:'outer'|'inner';readonly wayRefs:readonly string[];readonly nodeRefs:readonly string[];readonly coordinates:readonly CivilSourceCoordinate[]};
export type CivilRelationGeometry={readonly members:readonly CivilRelationMember[];readonly rings:readonly CivilRelationRing[];readonly issue:string|null};
export interface CivilSourceEvidence {
  readonly id: string;
  readonly sourceType: 'node' | 'way' | 'relation';
  readonly sourceId: string;
  readonly roles: readonly CivilSourceRole[];
  readonly geometryKind: CivilSourceGeometryKind;
  readonly nodeRefs: readonly string[];
  readonly coordinates: readonly (CivilSourceCoordinate | null)[];
  readonly tags: Readonly<Record<string, string>>;
  readonly marking: CivilMarkingEvidence;
  /** Relation rings are separate from linear geometry; never flatten into a connecting chord. */
  readonly relation?: CivilRelationGeometry;
}
