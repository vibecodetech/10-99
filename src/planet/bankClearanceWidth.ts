/**
 * File: src/planet/bankClearanceWidth.ts — structural wall clearance policy.
 * L3 numeric topology, no geometry, IO or state. Caller channelRoadClearance.ts.
 * Public bankClearanceWidth; dimensionless direction dot, metre half-widths.
 * Does not infer rail evidence or grade separation. Parallel canal clearance
 * uses pavement rather than speculative sidewalk reserve, including canals
 * without documented rails; real overlap still removes a wall span.
 * Legacy non-canal rail behavior retained. Invalid inputs fail explicitly.
 * R235 implemented; tests/canal-terrain-grade.ts, r235-audit.md.
 * R237 integration and dependencies in artifacts/r237-audit.md and CHANGELOG.md.
 */
export function bankClearanceWidth(kind:string,alignment:number,clearance:number,pavement:number,hasRail:boolean):number{
 if(![alignment,clearance,pavement].every(Number.isFinite)||clearance<0||pavement<0||alignment<0||alignment>1+1e-9)
  throw new RangeError('Invalid bank clearance width');
 // Rail evidence never determines whether a parallel canal's concrete exists.
 return alignment>.90&&(kind==='canal'||hasRail)?pavement:clearance;
}
