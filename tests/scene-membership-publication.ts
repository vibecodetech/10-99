/**
 * File: tests/scene-membership-publication.ts — native publication controls.
 * Engineering unit test; synthetic structural owner models documented event order,
 * not Three.js, GPU or gameplay. Depends on sceneMembershipPublication.ts and
 * node:assert/strict; consumer scripts/validateGeometry.mjs. Counts/identities only.
 * Deterministic, no network/IO except stdout; assertion failure is fatal.
 * KB r189-continuity-reconciliation.md; CHANGELOG R190 pending; candidate.
 */
import assert from 'node:assert/strict';
import {publishSceneMembership} from '../src/world/streaming/sceneMembershipPublication.ts';
class Member { parent: unknown = null; }
class Owner {
  children: Member[] = [];
  before: ()=>void = ()=>{};
  after: ()=>void = ()=>{};
  noOp=false;
  add(m:Member):void {
    this.before(); if(this.noOp)return;
    m.parent=this;this.children.push(m);this.after();
  }
  remove(m:Member):void {
    this.before(); if(this.noOp)return;
    m.parent=null;this.children.splice(this.children.indexOf(m),1);this.after();
  }
}
let checks=0;
function check(f:()=>void){f();checks++;}
// Normal changes and failures on both sides of the structural mutation.
for(const attach of [true,false])for(const mode of ['normal','before','after','noop'] as const){
  const owner=new Owner(),member=new Member(),index=new Map<string,Member>();
  if(!attach){owner.add(member);index.set('tile',member);}
  const fault=Error(mode);
  owner.before=()=>{
    check(()=>assert.equal(index.has('tile'),attach));
    if(mode==='before')throw fault;
  };
  owner.after=()=>{
    check(()=>assert.equal(index.has('tile'),attach));
    if(mode==='after')throw fault;
  };
  owner.noOp=mode==='noop';
  const mutate=()=>publishSceneMembership(index,'tile',owner,member,attach);
  if(mode==='normal')check(mutate);
  else if(mode==='noop')check(()=>assert.throws(mutate,/did not commit/));
  else check(()=>assert.throws(mutate,e=>e===fault));
  const committed=mode==='normal'||mode==='after';
  const resident=committed?attach:!attach;
  check(()=>assert.equal(index.has('tile'),resident));
  check(()=>assert.equal(owner.children.includes(member),resident));
  check(()=>assert.equal(member.parent,resident?owner:null));
  check(()=>assert.equal(owner.children.length,resident?1:0));
  // Recovery must not duplicate an already attached object or retry old events.
  owner.before=owner.after=()=>{};owner.noOp=false;
  if(resident)publishSceneMembership(index,'tile',owner,member,false);
  check(()=>assert.equal(index.size+owner.children.length,0));
}
// Refuse ID takeover and cross-parent adoption; never suppress invariant errors.
{
  const owner=new Owner(),other=new Owner(),member=new Member(),index=new Map<string,Member>();
  other.add(member);
  check(()=>assert.throws(()=>publishSceneMembership(index,'tile',owner,member,true),/precondition/));
  check(()=>assert.equal(member.parent,other));
  other.remove(member);index.set('tile',new Member());
  check(()=>assert.throws(()=>publishSceneMembership(index,'tile',owner,member,true),/precondition/));
  index.clear();
  const fault=Error('callback corrupts parent');owner.after=()=>{member.parent=null;throw fault;};
  check(()=>assert.throws(()=>publishSceneMembership(index,'tile',owner,member,true),e=>e instanceof AggregateError&&e.errors[0]===fault));
  check(()=>assert.equal(index.size,0));
}
console.log(`R189 scene membership publication: ${checks}/${checks} PASS`);
