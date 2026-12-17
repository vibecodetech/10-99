/** tests/continuousSweep.ts — standalone topology and rejection regression.
 * Depends on ../src/geometry/continuousSweep.ts; consumer package.json test:unit; no runtime consumers or I/O except report.
 * Local metres, deterministic fixtures; throws on failure. Experimental R261; see 10-99/knowledge/project_engineering_reference/artifacts/r259-recovery.md.
 */
import {sweep,type Point} from '../src/geometry/continuousSweep';
let checks=0;
function check(ok:boolean){if(!ok)throw Error('Assertion '+(checks+1));checks++;}
const p:Point[]=[[0,0,0],[0,1,0],[.4,2,0],[1,3,.2]];
const m=sweep(p,[.3,.25,.15,.08]);
check(m.positions.length/3===50);check(m.indices.length/3===96);
check(JSON.stringify(m)===JSON.stringify(sweep(p,[.3,.25,.15,.08])));
// Every undirected edge must occur twice with opposite orientation.
const edges=new Map<string,number[]>();
for(let i=0;i<m.indices.length;i+=3){const tri=m.indices.slice(i,i+3);check(new Set(tri).size===3);for(let j=0;j<3;j++){const a=tri[j],b=tri[(j+1)%3],key=[Math.min(a,b),Math.max(a,b)].join(':');const e=edges.get(key)??[];e.push(a<b?1:-1);edges.set(key,e);}}
for(const e of edges.values())check(e.length===2&&e[0]+e[1]===0);
// Invalid inputs must reject explicitly.
for(const fn of [()=>sweep(p,[1,1,1,0]),()=>sweep([[0,0,0],[0,0,0]],[1,1]),()=>sweep(p,[1,1,1,1],2)]){let rejected=false;try{fn();}catch{rejected=true;}check(rejected);}
// Sparse coordinates and radii must fail at the input boundary, not during mesh assembly.
for(const fn of [()=>sweep([[0,0,0],[0,1,0]],Array<number>(2)),()=>sweep([[0,0,0],Array<number>(3) as unknown as Point],[1,1]),()=>sweep(Array<Point>(2),[1,1])]){
 let rejected=false;try{fn();}catch(e){rejected=e instanceof Error&&e.message==='Invalid sweep samples';}check(rejected);
}
// Finite coordinates and radii can overflow while adding the ring offset.
let overflowRejected=false;
try{sweep([[Number.MAX_VALUE,0,0],[Number.MAX_VALUE,1,0]],[Number.MAX_VALUE,Number.MAX_VALUE]);}
catch(e){overflowRejected=e instanceof Error&&e.message==='Non-finite sweep output';}
check(overflowRejected);
console.log(`${checks} assertions PASS`);
