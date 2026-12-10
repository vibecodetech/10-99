/**
 * File: tests/asset-batch-publication.mjs — synchronous L2 rollback controls.
 * Test-only temp directory and scoped fs.renameSync injection; consumer
 * validateGeometry.mjs. Depends publishAssetBatch.mjs. Exact byte witnesses,
 * no coordinate units, no external IO. Tests existing/new target rollback,
 * failed rollback backup retention, idempotence and symlink rejection.
 * Does not claim crash durability, reader isolation or real terrain authority.
 * Knowledge native-terrain64.md; R116 implemented regression.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {publishAssetBatch} from '../scripts/narco/publishAssetBatch.mjs';
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'asset-batch-'));
const rename=fs.renameSync,rm=fs.rmSync,write=fs.writeFileSync;
const old=Buffer.from('old');const next=Buffer.from('new');
const entries=[['a',next],['b',next],['c',next]];
try{
 const a=path.join(temp,'a'),b=path.join(temp,'b'),c=path.join(temp,'c');
 fs.writeFileSync(a,old);fs.writeFileSync(c,old);
 // Fail after replacing an existing target and creating a new target.
 fs.renameSync=(from,to)=>{if(path.basename(from)==='next-2')throw Error('injected replacement failure');return rename(from,to);};
 assert.throws(()=>publishAssetBatch(temp,entries),/injected replacement/);
 assert.deepEqual(fs.readFileSync(a),old);assert.equal(fs.existsSync(b),false);assert.deepEqual(fs.readFileSync(c),old);
 assert.deepEqual(fs.readdirSync(temp).sort(),['a','c']);
 fs.renameSync=rename;
 // Reject a symlink before touching earlier outputs.
 fs.symlinkSync(a,b);assert.throws(()=>publishAssetBatch(temp,entries),/not a regular file/);assert.deepEqual(fs.readFileSync(a),old);fs.unlinkSync(b);
 assert.throws(()=>publishAssetBatch(temp,[['a',next],['a',next]]),/Invalid asset batch/);
 assert.throws(()=>publishAssetBatch(temp,[['../escape',next]]),/Invalid asset batch/);
 // If restoration itself fails, the original backup must remain recoverable.
 fs.renameSync=(from,to)=>{if(['next-2','old-0'].includes(path.basename(from)))throw Error('injected IO failure');return rename(from,to);};
 assert.throws(()=>publishAssetBatch(temp,entries),e=>e instanceof AggregateError&&e.errors.length===2);
 const recovery=fs.readdirSync(temp).find(n=>n.startsWith('.asset-batch-'));
 assert.ok(recovery);assert.deepEqual(fs.readFileSync(path.join(temp,recovery,'old-0')),old);
 assert.equal(fs.existsSync(b),false);assert.deepEqual(fs.readFileSync(c),old);
 fs.renameSync=rename;rename(path.join(temp,recovery,'old-0'),a);fs.rmSync(path.join(temp,recovery),{recursive:true});
 assert.ok(publishAssetBatch(temp,entries).every(r=>r.written));
 assert.ok(publishAssetBatch(temp,entries).every(r=>!r.written));
 assert.ok([a,b,c].every(p=>fs.readFileSync(p).equals(next)));
 // A failed staging write must not touch the published generation.
 fs.writeFileSync=(name,...args)=>{if(path.basename(name)==='next-1')throw Error('injected staging failure');return write(name,...args);};
 assert.throws(()=>publishAssetBatch(temp,[['a',old],['b',old],['c',old]]),/injected staging failure/);
 assert.ok([a,b,c].every(p=>fs.readFileSync(p).equals(next)));fs.writeFileSync=write;
 // Cleanup after publication must not be misreported as rollback.
 fs.rmSync=(name,...args)=>{if(path.basename(name).startsWith('.asset-batch-'))throw Error('injected cleanup failure');return rm(name,...args);};
 assert.throws(()=>publishAssetBatch(temp,[['a',old],['b',old],['c',old]]),/Asset batch published; staging cleanup failed/);
 assert.ok([a,b,c].every(p=>fs.readFileSync(p).equals(old)));fs.rmSync=rm;
 for(const name of fs.readdirSync(temp).filter(n=>n.startsWith('.asset-batch-')))rm(path.join(temp,name),{recursive:true,force:true});
 console.log('ASSET_BATCH_PUBLICATION_PASS rollback_existing=1 rollback_new=1 recovery_retained=1 symlink_rejected=1 idempotent=3 staging_failure=1 published_cleanup_failure=1');
}finally{fs.renameSync=rename;fs.writeFileSync=write;fs.rmSync=rm;fs.rmSync(temp,{recursive:true,force:true});}
