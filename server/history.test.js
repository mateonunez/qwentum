import test from 'node:test'
import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chmod, mkdtemp, rm, stat, writeFile } from 'node:fs/promises'
import { localHistory,sequenceHash } from './history.js'

test('private history accepts only completed, hash-matched answers on the same lane and question',async t=>{
  const root=await mkdtemp(join(tmpdir(),'qwentum-history-'))
  t.after(()=>rm(root,{recursive:true,force:true}))
  const store=localHistory(root)
  const ids=[1,2,248046]
  const sha='0853110c08f16ab830ddc156984ca55320769d45d717f0aa51ceddab97ec94f2'
  assert.equal(sequenceHash(ids),sha)
  const question=33
  const frame={done:true,lane:'long',question,emitted:3,naturalEnd:true,budget:4096,started:11,arm:'H8'}
  const url='/history/long/33/'+sha
  for(const partial of [{done:false},{naturalEnd:false},{emitted:5},{lane:'math'},{question:'../33'}]){
    await store.save({...frame,...partial},ids)
    assert.equal(await store.read(url),null)
  }
  await store.save(frame,ids)
  const path=join(root,'.bench-cache','response-history','long-33-'+sha+'.json')
  assert.equal((await stat(path)).mode&0o777,0o600)
  assert.deepEqual(await store.index('long'),['33-'+sha])
  assert.deepEqual(await store.index('short'),[])
  assert.deepEqual(await store.read(url),[['long','H8',33,4096,11],0,ids,true,0])
  for(const wrong of ['short/33','../long/33','long/44'])assert.equal(await store.read('/history/'+wrong+'/'+sha),null)
  await writeFile(path,JSON.stringify({meta:['long','H8',33,4096,11],ids:[12,248046]}))
  await assert.rejects(store.read(url),/Mismatched/)
  await chmod(path,0o644)
  await assert.rejects(store.read(url),/private/)
})
