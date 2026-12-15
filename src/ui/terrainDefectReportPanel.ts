/**
 * File: src/ui/terrainDefectReportPanel.ts — local F2 terrain report export.
 * L3 UI; owns form fields, latest diagnostic snapshot and frozen capture.
 * Depends on ../dev/terrainDefectReport.ts, ../types.ts (type-only);
 * consumer devDiagnosticsTab.ts. No terrain changes, credentials, server
 * writes or admin authorization. Native DOM and user-triggered JSON download.
 * Focus is current inspection coordinate, not crosshair/raycast position.
 * SI metres and WGS84 degrees. Reject stale capture and incomplete proposal.
 * R213 candidate; tests/terrain-defect-report.ts (model); browser smoke pending.
 * KB terrain-admin-workflow.md and next cumulative changelog.
 */
import {captureTerrainEvidence,createTerrainDefectReport,TERRAIN_DEFECT_CATEGORIES,
 type TerrainEvidence,type TerrainDefectCategory} from '../dev/terrainDefectReport.ts';
import type {GeodeticCoord,SurfaceCollisionSample} from '../types.ts';

export class TerrainDefectReportPanel{
 readonly element=document.createElement('div');
 private readonly status=document.createElement('p');
 private readonly capturedLabel=document.createElement('p');
 private readonly category=document.createElement('select');
 private readonly note=document.createElement('textarea');
 private readonly delta=document.createElement('input');
 private readonly radius=document.createElement('input');
 private readonly exportButton=document.createElement('button');
 private latest?:TerrainEvidence;
 private captured?:TerrainEvidence;

 constructor(){
  this.element.className='dev-section';
  const title=document.createElement('h3');title.className='dev-section-title';title.textContent='Report Terrain / World Defect';
  const hint=document.createElement('p');hint.className='audit-detail';
  hint.textContent='Capture the current player/vehicle/camera inspection focus. Report and proposed elevation change only; this does not modify the world.';
  for(const category of TERRAIN_DEFECT_CATEGORIES){
   const option=document.createElement('option');option.value=category;option.textContent=category;this.category.appendChild(option);
  }
  this.note.maxLength=2000;this.note.rows=3;this.note.placeholder='Describe what is incorrect and the expected real-world surface';
  this.delta.type='number';this.delta.step='0.01';this.delta.placeholder='Optional: + raise / − lower';
  this.radius.type='number';this.radius.step='0.1';this.radius.min='0.1';this.radius.max='5000';this.radius.placeholder='Optional radius (m)';
  const capture=document.createElement('button');capture.className='btn';capture.textContent='Capture inspection focus';
  capture.addEventListener('click',()=>this.capture());
  this.exportButton.className='btn';this.exportButton.textContent='Download terrain defect JSON';this.exportButton.disabled=true;
  this.exportButton.addEventListener('click',()=>this.download());
  this.capturedLabel.className='audit-detail';this.capturedLabel.textContent='No capture yet';
  this.status.className='audit-detail';this.status.setAttribute('role','status');
  this.element.append(title,hint,capture,this.capturedLabel,this.field('Defect category',this.category),
   this.field('Observation',this.note),this.field('Proposed elevation change (m)',this.delta),
   this.field('Proposed radius (m)',this.radius),this.exportButton,this.status);
 }
 private field(label:string,input:HTMLElement):HTMLLabelElement{
  const element=document.createElement('label');element.className='audit-detail';
  const name=document.createElement('span');name.textContent=label;
  element.style.display='flex';element.style.flexDirection='column';element.append(name,input);return element;
 }

 // Called from the existing open-drawer diagnostic snapshot path. Copy all
 // scalar measurements so later simulation changes cannot rewrite evidence.
 observe(coord:GeodeticCoord,terrainElevationM:number,provenance:string,
  surface?:SurfaceCollisionSample|null,buildingId?:string|null):void{
  try{this.latest=captureTerrainEvidence({coord,terrainElevationM,provenance,surface,buildingId,sampledAtMs:Date.now()});}
  catch{this.latest=undefined;}
 }

 // Freeze a specific focus on request, never export a stale live snapshot.
 private capture():void{
  const current=this.latest,age=current?Date.now()-current.sampledAtMs:Infinity;
  if(!current||age<0||age>2000){
   // A failed recapture must not silently export a previous location.
   this.captured=undefined;this.exportButton.disabled=true;this.capturedLabel.textContent='No capture yet';
   this.status.textContent='No fresh inspection sample. Reopen Diagnostics or move to the location and retry.';return;
  }
  this.captured=current;this.exportButton.disabled=false;
  this.capturedLabel.textContent=current.focus.latDeg.toFixed(8)+', '+current.focus.lonDeg.toFixed(8)+' · terrain '+current.terrainElevationM.toFixed(3)+' m (game ASL)';
  this.status.textContent='Focus captured. Describe the defect before exporting.';
 }

 // Download only explicitly requested JSON; no implicit network submission.
 private download():void{
  if(!this.captured)return;
  let url:string|undefined;
  try{
   if(this.delta.validity.badInput||this.radius.validity.badInput)throw Error('Invalid proposed elevation or radius.');
   const delta=this.delta.value.trim(),radius=this.radius.value.trim();
   if(Boolean(delta)!==Boolean(radius))throw Error('Provide both proposed change and radius, or leave both blank.');
   const report=createTerrainDefectReport(this.captured,{category:this.category.value as TerrainDefectCategory,
    note:this.note.value,proposal:delta?{deltaM:Number(delta),radiusM:Number(radius)}:undefined},Date.now());
   url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)+'\n'],{type:'application/json'}));
   const link=document.createElement('a');link.href=url;
   link.download='10-99-terrain-defect-'+Date.now()+'.json';link.click();
   this.status.textContent='Download requested. Attach the report and optional screenshot/video to your engineering review.';
  }catch(error){this.status.textContent=error instanceof Error?error.message:'Terrain report export failed.';}
  finally{if(url){const owned=url;setTimeout(()=>URL.revokeObjectURL(owned),0);}}
 }
}
