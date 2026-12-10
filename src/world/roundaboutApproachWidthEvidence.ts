/**
 * File: src/world/roundaboutApproachWidthEvidence.ts — exact archived
 * Princess Margaret Drive northern roundabout connector width precedence.
 * L2-derived read-only evidence policy; depends on worldRegistryTypes.ts.
 * Consumer src/planet/roadDimensionPolicy.ts; tests/roundabout-approach-widths.ts.
 * Public archivedNorthernApproachWidth. WGS84 degrees and metres. Deterministic.
 * The four archived separate approach ribbons have 4m legacy estimates,
 * not surveyed widths. Applying a generic 7.4m two-lane secondary minimum
 * to each consumes the intervening island envelope. Preserve source estimate
 * only for unchanged exact coordinate sequences and source identity.
 * Owner Coney approach 12.59m sample is contextual, not a surveyed width
 * at these four individual ways. Explicit width/lane evidence wins upstream;
 * changed geometry or tags invalidate this policy. No inferred one-way tags,
 * source relocation, new splitter mesh, survey, IO or persistent mutation.
 * Knowledge world-reconstruction.md/recording-audit-register.md;
 * CHANGELOG v0.1.75. Candidate, Cloudflare and owner acceptance pending.
 */
import type {NarcoRoad} from './worldRegistryTypes.ts';
const APPROACHES:Readonly<Record<string,readonly (readonly[number,number])[]>>={
 w_553113462:[[17.507572,-88.196996],[17.507835,-88.197263]],
 w_553113463:[[17.507879,-88.197323],[17.508077,-88.197537]],
 w_1157118197:[[17.508015,-88.197572],[17.507963,-88.197513],[17.50792,-88.197482],[17.507878,-88.197467],[17.507834,-88.19745]],
 w_1157118198:[[17.507674,-88.197338],[17.507665,-88.197274],[17.507646,-88.197202],[17.507611,-88.197137],[17.507537,-88.197052]],
};
/** Scope the provisional estimate to the unchanged archived narrow ways.
 * A new explicit measurement or changed geometry must use ordinary policy. */
export function archivedNorthernApproachWidth(road:NarcoRoad):number|null{
 const points=APPROACHES[road.id];
 if(!points||road.name!=='Princess Margaret Drive'||road.highway!=='secondary'||
    road.surface!=='concrete'||road.bridge||road.width!==4||road.widthEvidence||
    road.lanes!==undefined||road.oneway!==undefined||road.coords.length!==points.length)return null;
 if(!points.every(([lat,lon],i)=>road.coords[i][0]===lat&&road.coords[i][1]===lon))return null;
 return road.width;
}
