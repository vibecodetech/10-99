/**
 * File: src/pocket/generated/recipe.ts — reviewed generator catalogue contract.
 * Owns versioned data admission, bounds and defaults; no rendering or script execution.
 * Consumers: ../pocketModel.ts, forestLayout.ts, registry.ts, ../pocketStudio.ts, tests/pocket-forest.ts.
 * Deterministic, unitless integer seed/counts. Unknown recipes and unsafe counts fail.
 * No network, storage or Earth effects. See artifacts/r253-forest.md and CHANGELOG.md.
 * Status: R256 implemented; forest recipe supports optional member selection.
 * R256 implemented. ../../botany/habitat.ts supplies approved coastal member keys. Consumer ../assetPanel.ts.
 * Tests: tests/pocket-botany.ts, tests/foliage-stage-transaction.ts. ADR and map: artifacts/r256.md, CHANGELOG.md.
 */
import {coast,type Coastal} from '../../botany/habitat.ts';
// A member is a reproducible identity in this seed's admitted layout.
export type Member={kind:ForestCount|Coastal;index:number};
export interface ForestRecipe {
  member?:Member;
  id:'procedural-forest-v1'; seed:number; trees:number; bamboo:number;
  stumps:number; rocks:number; grass:number; puddles:number;
}
export const forestLimits={trees:42,bamboo:24,stumps:8,rocks:55,grass:28000,puddles:16} as const;
export type ForestCount=keyof typeof forestLimits;
export type GeneratedRecipe=ForestRecipe;
export function defaultForest():ForestRecipe{return {id:'procedural-forest-v1',seed:1099,...forestLimits};}
export function validateRecipe(raw:unknown):GeneratedRecipe{
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Expected generator recipe');
  const v=raw as Record<string,unknown>;
  if(v.id!=='procedural-forest-v1')throw Error('Unknown generator version');
  function count(key:string,max:number):number{
    const n=v[key];if(typeof n!=='number'||!Number.isSafeInteger(n)||n<0||n>max)throw Error('Invalid generator '+key);
    return n;
  }
  // Do not let an imported selector bypass count bounds.
  let member:Member|undefined;
  if(v.member!==undefined){
    const m=v.member as Member;
    if(!m||typeof m.kind!=='string'||!Number.isSafeInteger(m.index)||m.index<0)throw Error('Invalid member identity');
    const limit=Object.hasOwn(forestLimits,m.kind)?forestLimits[m.kind as ForestCount]:coast.includes(m.kind as Coastal)?1:0;
    if(m.index>=limit)throw Error('Unknown or oversized forest member');
    member={kind:m.kind,index:m.index};
  }
  return {...(member?{member}:{}),id:'procedural-forest-v1',seed:count('seed',4294967295),trees:count('trees',42),
    bamboo:count('bamboo',24),stumps:count('stumps',8),rocks:count('rocks',55),
    grass:count('grass',28000),puddles:count('puddles',16)};
}
