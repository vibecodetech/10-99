/**
 * File: horizontalContactEvidence.ts — bounded last physical contact evidence.
 * Engineering/physics diagnostics; owns one immutable snapshot, no collision decisions.
 * Public HorizontalContactEvidence, ContactEvidenceStore. WGS84 degrees and metres ASL.
 * Deterministic; no IO. Last contact persists across idle frames and is cleared explicitly.
 * Consumer worldCollisionSystem.ts; UI devDiagnosticsTab.ts via CollisionStats.
 * Tests tests/horizontal-contact-evidence.ts; knowledge core-dependencies.md.
 * Unreleased engineering diagnostics; not a surveyed or owner-accepted collision result.
 */
export type HorizontalContactEvidence={chunkId:string;kind:string;source:string;
 lat:number;lon:number;altM:number;baseM:number;topM:number};
export class ContactEvidenceStore{
 private value:HorizontalContactEvidence|null=null;
 record(contact:HorizontalContactEvidence):void{this.value={...contact};}
 snapshot():HorizontalContactEvidence|null{return this.value?{...this.value}:null;}
 clear():void{this.value=null;}
}
