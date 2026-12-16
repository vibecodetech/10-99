/**
 * src/planet/retainedBankTerrain.ts — finite land contact at retaining banks.
 * L3 pure shared dimension policy. Owns land-contact reach in metres, not
 * geography, mesh allocation, water ownership, survey or collision.
 * Consumers canalMaskSections.ts and tests/retained-bank-terrain.ts.
 * Depends on continuousChannelTerrain.ts for existing unretained fade reach.
 * Contract: protect only actual surviving bank spans; extent includes the
 * structural outer face plus a 12 cm sampling margin, or the existing
 * exterior bed transition, whichever is wider. No added assets.
 * Deterministic; invalid wall width rejects. R246 candidate.
 * See artifacts/r246-bank-contact-audit.md and CHANGELOG.md.
 */
import {BED_TRANSITION_M} from './continuousChannelTerrain.ts';

/** The wall centre is 0.45 width outside the wet edge; its outer face
 * is another half-width away. The contact margin is terrain sampling
 * support, not an increase in the authored channel or wall dimensions. */
export function retainedBankReach(wallWidth:number):number{
 if(!Number.isFinite(wallWidth)||wallWidth<=0)throw new RangeError('Invalid retaining wall width');
 return Math.max(BED_TRANSITION_M,.95*wallWidth+.12);
}
