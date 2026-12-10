/**
 * File: src/world/siteSourceEvidence.ts — native architectural/hydrologic evidence.
 * L2 schema; owns immutable serializable source records, no runtime state/IO.
 * Producers scripts/narco/siteSourceEvidence.mjs, siteRelationEvidence.mjs;
 * consumer worldRegistryTypes.ts; validation siteSourceValidation.mjs.
 * Depends on civilSourceEvidence.ts for shared WGS84 coordinate/ring/member
 * types. Raw OSM tags preserve independent dimensions, level, entrance,
 * access and material evidence; no inferred layout, water stage or mesh.
 * Unknown geometry remains explicit, never an occupied or flooded area.
 * Tests site-source-evidence.mjs; notes/continuation.md. Staged.
 */
import type {CivilSourceCoordinate,CivilRelationGeometry} from './civilSourceEvidence.ts';
export type SiteSourceRole='building_outline'|'building_part'|'entrance'|'entrance_restriction'|'door'|'indoor'|'elevator'|'stairs'|'building_relation'|'level_relation'|'water_area'|'wetland';
export interface SiteSourceEvidence {
 readonly id:string;
 readonly sourceType:'node'|'way'|'relation';
 readonly sourceId:string;
 readonly roles:readonly SiteSourceRole[];
 readonly geometryKind:'point'|'line'|'area'|'multipolygon'|'relationship'|'incomplete';
 readonly nodeRefs:readonly string[];
 readonly coordinates:readonly (CivilSourceCoordinate|null)[];
 readonly tags:Readonly<Record<string,string>>;
 readonly relation?:CivilRelationGeometry;
}
