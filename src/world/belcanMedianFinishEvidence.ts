/**
 * File: src/world/belcanMedianFinishEvidence.ts — local curb finish evidence.
 * L2 immutable interpretation of supplied May 2024 Street View and v0.1.63
 * owner HUD near 17.5043 N, 88.1970 W. The photographed yellow finish is
 * observed; the geographic extent and color value are provisional estimates.
 * Depends on belcanCarriagewayEvidence.ts, worldRegistryTypes.ts and
 * chunkCorridorTypes.ts (type). Consumer chunkRoadBuilder.ts; test
 * tests/civil-corridor-integration.ts. WGS84 degrees, metres; no IO or mutation.
 * Public belcanYellowMedian: guard archived west approach identities and
 * finite local inspection extent; only landscaped median segments qualify.
 * No changes to dimensions, support, road paint or unrelated curbs.
 * Knowledge recording-audit-register.md/core-dependencies.md; v0.1.84 candidate.
 */
import {archivedBelcanCarriageway} from './belcanCarriagewayEvidence.ts';
import type {NarcoRoad} from './worldRegistryTypes.ts';
import type {MedianStripSpec} from '../planet/chunkCorridorTypes.ts';

const west=new Set(['w_1157114445','w_1157114446']);
/** Apply paint to the existing concrete base, not the grass or road. */
export function belcanYellowMedian(m:MedianStripSpec,road:NarcoRoad|undefined):boolean{
 if(!road||!west.has(road.id)||road.id!==m.roadId||!archivedBelcanCarriageway(road))return false;
 // Limit to the photographed western approach; endpoints are not surveyed paint stations.
 const inside=(lat:number,lon:number)=>lat>=17.5040&&lat<=17.5046&&lon>=-88.19765&&lon<=-88.19665;
 if(!inside(m.lat1,m.lon1)||!inside(m.lat2,m.lon2))return false;
 // Avoid painting a bare concrete splitter as if it were a landscaped curb.
 return Math.min(m.taper?.startWidthM??m.widthM,m.taper?.endWidthM??m.widthM)>=1.65;
}
