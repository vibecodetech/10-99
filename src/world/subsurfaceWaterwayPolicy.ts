/**
 * File: src/world/subsurfaceWaterwayPolicy.ts — explicit underground channel admission.
 * L2 evidence policy; no terrain edits, hydraulic model, network or state.
 * Depends on worldRegistryTypes.ts and archivedSubsurfaceEvidenceData.ts; consumers reconstructionCorrections.ts,
 * narcoHydrology.ts, mapVectorOverlay.ts, chunkPhysicalOccupancy.ts and chunkCorridorTopology.ts. WGS84 degrees, metres.
 * 923 exact archived records matched against user PBF 261130 (SHA256
 * 5e6c50552ec723d74ab07d9690f0a4132a2429845b43460315a617011d5ae839).
 * Retains original geometry and width; newer explicit evidence always wins.
 * covered=yes alone is not proof of a buried culvert. Missing/conflicting
 * evidence must not suppress an exposed channel. No inferred portals or depth.
 * Tests: archived-subsurface-migration.ts, covered-culvert-surface.ts; fixture data/coney-native-drain.json.
 * Knowledge: consolidated-repair-working.md. Status: uncommitted.
 */
import {ARCHIVED_SUBSURFACE_ROWS,ARCHIVED_BURIED_OVERVIEW_KEYS} from './archivedSubsurfaceEvidenceData.ts';
import type {NarcoWaterway} from './worldRegistryTypes.ts';

/** An explicit tunnel culvert is not an exposed surface channel. */
export function isSubsurfaceWaterway(w:Pick<NarcoWaterway,'kind'|'enclosure'>):boolean {
 return w.kind!=='coastline'&&w.enclosure?.kind==='covered'&&w.enclosure.source==='osm_tunnel'&&w.enclosure.value==='culvert';
}

/** Restore only the enclosure tag proven by the complete native identity. */
export function restoreArchivedSubsurfaceEvidence(w:NarcoWaterway):NarcoWaterway {
 if(w.widthEvidence||w.enclosure||!Object.prototype.hasOwnProperty.call(ARCHIVED_SUBSURFACE_ROWS,w.id))return w;
 const [name,kind,width,coords]=ARCHIVED_SUBSURFACE_ROWS[w.id];
 if(w.name!==name||w.kind!==kind||w.width!==width||w.coords.length!==coords.length||!w.coords.every((p,i)=>p[0]===coords[i][0]&&p[1]===coords[i][1]))return w;
 return {...w,enclosure:{kind:'covered',source:'osm_tunnel',value:'culvert'}};
}
/** Suppress only a frozen overview signature with no exposed legacy owner. */
export function isArchivedBuriedOverview(w:{name:string;kind:string;coords:readonly (readonly [number,number])[]}):boolean {
 return ARCHIVED_BURIED_OVERVIEW_KEYS.has(JSON.stringify({name:w.name,kind:w.kind,coords:w.coords}));
}
