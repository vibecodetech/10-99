/**
 * File: src/pocket/pocketField.ts — transactional inspector field admission.
 * Owns last accepted display value and numeric parsing, not DOM or draft state.
 * Layer: creative UI policy. Consumers pocketStudio.ts and tests/pocket-editor-policy.ts.
 * Public createFieldCommit, finiteField; numbers use caller-supplied SI units.
 * Synchronous, deterministic; rejection restores the last accepted canonical value.
 * Caller apply must validate before mutating; no storage or renderer side effects here.
 * Knowledge: 10-99/knowledge/project_engineering_reference/artifacts/r250-pocket-audit.md.
 * Status: R250 uncommitted candidate; CHANGELOG.md (R249 baseline).
 */
export interface FieldPort {value:string}
export function createFieldCommit(field:FieldPort,apply:(raw:string)=>string):()=>void{
  let accepted=field.value;
  // Preserve the latest accepted value, not the stale value at DOM creation.
  return ()=>{
    try{accepted=apply(field.value);field.value=accepted;}
    catch(error){field.value=accepted;throw error;}
  };
}
export function finiteField(raw:string,min:number,max:number):number{
  // Empty strings and nonfinite values must never become zero or GPU transforms.
  if(!raw.trim())throw Error('A numeric value is required');
  const value=Number(raw);
  if(!Number.isFinite(value)||value<min||value>max)throw Error('Value outside permitted numeric range');
  return value;
}
