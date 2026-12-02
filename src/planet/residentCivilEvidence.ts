/**
 * File: src/planet/residentCivilEvidence.ts — active civil source identity.
 * L3 residency planning, transient read-only references only; no ownership
 * of persistent L2 data, GPU meshes, source mutation, network or eviction.
 * Depends on ../world/civilSourceEvidence.ts. Consumers narcoChunk3dManager.ts,
 * chunkResidencyPlan.ts (signature input), tests/resident-civil-crossings.ts.
 * Public mergeResidentCivilEvidence. Deterministic lexical source IDs.
 * Duplicate records must have identical content. Evidence follows the
 * active road owner, rather than disappearing when the source record is
 * in another resident chunk. Absent legacy coverage remains distinct.
 * Limits: active-set scope; full persistent L2 feature ownership remains open.
 * Knowledge world-reconstruction.md; staged, uncommitted.
 */
import type {CivilSourceEvidence} from '../world/civilSourceEvidence.ts';
export function mergeResidentCivilEvidence(chunks:readonly {id:string;civilFeatures?:readonly CivilSourceEvidence[]}[]):CivilSourceEvidence[]{
 const byId=new Map<string,{record:CivilSourceEvidence;bytes:string}>();
 for(const chunk of [...chunks].sort((a,b)=>a.id.localeCompare(b.id))){
  for(const record of chunk.civilFeatures??[]){
   const bytes=JSON.stringify(record),prior=byId.get(record.id);
   if(prior&&prior.bytes!==bytes)throw Error('Conflicting resident civil evidence '+record.id+' at '+chunk.id);
   if(!prior)byId.set(record.id,{record,bytes});
  }
 }
 return [...byId.values()].map(v=>v.record).sort((a,b)=>a.id.localeCompare(b.id));
}
