import { test } from 'node:test';
import assert from 'node:assert/strict';
import { passwordHash,matchesPassword,sign,verify,playbackDecision } from '../backend/security.mjs';

const secret='streamsphere-test-only-token-key';
test('password verification uses per-password salts',()=>{
  const first=passwordHash('a synthetic credential');
  const second=passwordHash('a synthetic credential');
  assert.notEqual(first,second);
  assert.equal(matchesPassword('a synthetic credential',first),true);
  assert.equal(matchesPassword('wrong password',first),false);
});
test('signed playback ticket rejects expiration, changes, and cross-purpose use',()=>{
  const token=sign({sid:'fixture'},'playback-ticket',secret,100,1000);
  assert.equal(verify(token,'playback-ticket',secret,1099).sid,'fixture');
  assert.equal(verify(token,'playback-ticket',secret,1100),null);
  assert.equal(verify(token+'.modified','playback-ticket',secret,1001),null);
  assert.equal(verify(token,'playback-stream',secret,1001),null);
});
test('entitlement fails closed when a premium subscription expires, is revoked, or lacks the capability',()=>{
  const active={published:true,ready:true,premium:true,status:'active',expiresAt:2000,entitled:true};
  assert.equal(playbackDecision(active,1999),null);
  assert.equal(playbackDecision(active,2000),'ENTITLEMENT_REQUIRED');
  assert.equal(playbackDecision({...active,status:'cancelled'},1000),'ENTITLEMENT_REQUIRED');
  assert.equal(playbackDecision({...active,entitled:false},1000),'ENTITLEMENT_REQUIRED');
  assert.equal(playbackDecision({...active,expiresAt:'invalid'},1000),'ENTITLEMENT_REQUIRED');
  assert.equal(playbackDecision({...active,published:false},1000),'MEDIA_UNAVAILABLE');
  assert.equal(playbackDecision({...active,premium:false,status:null},1000),null);
});
