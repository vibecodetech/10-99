/**
 * File: src/character/characterBarrierSlide.ts — residual horizontal character step.
 * Gameplay physics. Owns one bounded tangent retry after finite barrier entry.
 * No index mutation, input, camera, height, initial penetration or teleport policy.
 * Dependencies ../planet/worldCollisionSystem.ts (query and contact evidence),
 * ../planet/worldCollisionTypes.ts (result), ../geodesy/localWgs84Metric.ts.
 * Consumer ./characterController.ts. Public slideAfterEntry returns a checked
 * position and whether the remaining tangent velocity is obstructed.
 * WGS84 degrees, ASL metres, EN metre offsets. Deterministic for a stable world.
 * Query failures propagate. No recursive corner sliding or polygon sweep.
 * Tests tests/character-barrier-slide.ts. R238 staged. See r238-audit.md
 * in 10-99/knowledge/project_engineering_reference/artifacts and R237 CHANGELOG.md.
 */
import {localWgs84Metric} from '../geodesy/localWgs84Metric.ts';
import type {WorldCollisionSystem} from '../planet/worldCollisionSystem.ts';
import type {HorizontalResolveResult} from '../planet/worldCollisionTypes.ts';

/** Keep the registered first stop and spend only unused motion parallel to it.
 * The registry retains its first-contact contract for all other consumers. */
export function slideAfterEntry(world:Pick<WorldCollisionSystem,'resolveHorizontalMovement'>,
 hit:HorizontalResolveResult,fromLat:number,fromLon:number,toLat:number,toLon:number,
 altitude:number,radius:number){
 const hold={position:hit,stop:false};
 // Leave direct building pushout and nonlocal moves with their existing owner.
 if(!hit.blocked||!hit.hitKind||hit.hitKind==='building'||Math.abs(toLon-fromLon)>180)return hold;
 const {metersPerLat:my,metersPerLon:mx}=localWgs84Metric(toLat);
 const dx=(toLon-fromLon)*mx,dy=(toLat-fromLat)*my,length=Math.hypot(dx,dy);
 if(length<1e-6||length>=4.5)return hold;
 // A corrected overlap may be off the requested path. Never turn pushout
 // distance into extra travel or retry a step that is moving away.
 const x=(hit.lonDeg-fromLon)*mx,y=(hit.latDeg-fromLat)*my;
 const used=(x*dx+y*dy)/length;
 if(used< -1e-6||used>length||Math.abs(x*dy-y*dx)>1e-6*length)return hold;
 const nx=hit.normalEast,ny=hit.normalNorth;
 if(dx*nx+dy*ny>=0)return hold;
 // Orthogonal projection onto (-ny,nx) suppresses the inward displacement.
 const tangent=(dy-y)*nx-(dx-x)*ny;
 if(Math.abs(tangent)<1e-6)return hold;
 const lat=hit.latDeg+tangent*nx/my,lon=hit.lonDeg-tangent*ny/mx;
 // Do not submit an invalid chart at the dateline or poles.
 if(Math.abs(lat)>=90||Math.abs(lon)>180)return hold;
 // Check every active collider again, including shorter spans and corners.
 // A second contact consumes this tick's retry and cancels remaining momentum.
 const position=world.resolveHorizontalMovement(hit.latDeg,hit.lonDeg,lat,lon,altitude,radius);
 return {position,stop:position.blocked};
}
