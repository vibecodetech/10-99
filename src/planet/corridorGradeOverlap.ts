/**
 * File: src/planet/corridorGradeOverlap.ts — reject impossible grade conflicts.
 * L3 pure geometry policy; no data ownership, mutation, IO or survey.
 * Consumers chunkCorridorTopology.ts, roadPathOwnership.ts.
 * Dependencies: none. Local surface metres, including layer offsets.
 * Public surfaceGradesMayMeet. Conservative interval rejection only:
 * disjoint height ranges beyond 0.35m cannot share ground ownership.
 * Overlapping ranges do not prove actual local grade compatibility.
 * Invalid heights throw; deterministic constant work per candidate.
 * Tests civil-ownership-repair.ts; recording-audit-register.md; v0.1.83.
 * Candidate, no browser acceptance.
 */
/** Reject impossible vertically separated interactions without losing slopes. */
export function surfaceGradesMayMeet(a:number,b:number,c:number,d:number):boolean{
 if(![a,b,c,d].every(Number.isFinite))throw RangeError('Invalid corridor grade');
 return Math.max(a,b)+.35>=Math.min(c,d)&&Math.max(c,d)+.35>=Math.min(a,b);
}
