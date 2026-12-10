/**
 * File: src/ui/routeParcelMeasurePanel.ts — developer sampled route/land tool.
 * UI owns ephemeral waypoints; no physics, routing, survey or persistence.
 * Depends on physicalMeasurements.ts, customaryUnits.ts, types.ts;
 * consumer devDrawerView.ts. WGS84 inputs, SI maths, customary output.
 * User actions capture or clear positions; maximum 256, errors visible.
 * Tests dimensional-inspection.ts (math); browser smoke pending.
 * Knowledge world-reconstruction.md; CHANGELOG v0.1.43.
 */
import {measureRouteMetres,measureLocalBoundaryArea} from '../geodesy/physicalMeasurements.ts';
import {formatDistance,formatArea} from '../geodesy/customaryUnits.ts';
import type {GeodeticCoord} from '../types.ts';
export function createRouteParcelMeasurePanel(capture:()=>GeodeticCoord|null):HTMLElement{
 const el=document.createElement('div');el.className='dev-section';
 const title=document.createElement('h3');title.className='dev-section-title';title.textContent='Sampled Road Route / Land Boundary';
 const add=document.createElement('button');add.className='btn btn-sm';add.textContent='Add current position';
 const clear=document.createElement('button');clear.className='btn btn-sm';clear.textContent='Clear route / boundary';
 const output=document.createElement('p');output.className='audit-detail';output.style.whiteSpace='pre-line';
 const note=document.createElement('p');note.className='audit-detail';note.textContent='Collect ordered positions along a route or around a property. Distance sums geodesic legs; area closes a local horizontal boundary. Not automatic routing or legal survey.';
 const points:GeodeticCoord[]=[];
 function render(message=''){
  let route='Add at least two points',area='Add at least three boundary points';
  if(points.length>=2){try{route=formatDistance(measureRouteMetres(points));}catch(e){route=String(e);}}
  if(points.length>=3){try{area=formatArea(measureLocalBoundaryArea(points));}catch(e){area=String(e);}}
  output.textContent=points.length+' points\nSampled route: '+route+'\nClosed boundary: '+area+(message?'\n'+message:'');
 }
 add.addEventListener('click',()=>{
  if(points.length>=256){render('Limit reached; clear first.');return;}
  const p=capture();if(!p||!Number.isFinite(p.latDeg)||!Number.isFinite(p.lonDeg)){render('Current position unavailable.');return;}
  const last=points.at(-1);if(last&&p.latDeg===last.latDeg&&p.lonDeg===last.lonDeg){render('Position already captured.');return;}
  points.push({...p});render();
 });
 clear.addEventListener('click',()=>{points.length=0;render();});
 el.append(title,add,clear,output,note);render();return el;
}
