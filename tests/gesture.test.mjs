import test from 'node:test';
import assert from 'node:assert/strict';
import {pinchRatio,pinchState,mapPoint,smoothPoint} from '../gesture.mjs';
test('pinch distance scales relative to palm width',()=>{
  const hand=Array.from({length:21},()=>({x:0.5,y:0.5}));
  hand[5]={x:.1,y:.5};hand[17]={x:.5,y:.5};hand[4]={x:.2,y:.3};hand[8]={x:.24,y:.3};
  assert.ok(Math.abs(pinchRatio(hand)-.1)<1e-6);
});
test('hysteresis resists toggling near threshold',()=>{
  assert.equal(pinchState(.29,false),true);
  assert.equal(pinchState(.35,false),false);
  assert.equal(pinchState(.35,true),true);
  assert.equal(pinchState(.49,true),false);
  assert.equal(pinchState(Infinity,true),false);
});
test('camera x is mirrored and margins clamped',()=>{
  assert.deepEqual(mapPoint({x:.94,y:.06}),{x:0,y:0});
  const p=mapPoint({x:.5,y:.5});
  assert.ok(Math.abs(p.x-.5)<1e-6&&Math.abs(p.y-.5)<1e-6);
  assert.deepEqual(mapPoint({x:-.1,y:1.1}),{x:1,y:1});
});
test('smoothing suppresses cursor jumps',()=>{
  assert.deepEqual(smoothPoint(null,{x:1,y:1}),{x:1,y:1});
  assert.deepEqual(smoothPoint({x:0,y:0},{x:1,y:1},.5),{x:.5,y:.5});
});
