import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normalise,translateHandle,shouldShow,localScale} from '../scripts/main.mjs';

test('safe size, opacity and color bounds',()=>{
 assert.equal(normalise({size:1000,opacity:0,color:'oops'}).size,96);
 assert.equal(normalise({opacity:0}).opacity,.25);
 assert.equal(normalise({color:'oops'}).color,'#ffffff');
 assert.equal(normalise({color:'#ffdd00'}).color,'#ffdd00');
 assert.equal(normalise({lights:false,background:false}).lights,false);
});
test('select only translate handle, never resize handle',()=>{
 const translate={name:'translate'},scale={name:'scale'};
 assert.equal(translateHandle({controls:{handles:{children:[scale,translate]}}}),translate);
 assert.equal(translateHandle({controls:{handles:{children:[scale]}}}),null);
 assert.equal(translateHandle({}),null);
});
test('GM and relevant active layer required',()=>{
 const ctx={gm:true,ready:true,active:true,enabled:true,visible:true};assert.equal(shouldShow(ctx),true);
 for(const k of Object.keys(ctx))assert.equal(shouldShow({...ctx,[k]:false}),false);
});
test('screen-space size is stable at multiple zoom levels',()=>{
 for(const z of [.1,.5,1,2,4])assert.equal(32*localScale(40,z)*z,40);
});
