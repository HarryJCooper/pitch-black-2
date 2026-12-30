/* A side of a room that is open, or made of something else (ends): no echo from the open side, all the others as they were */
const assert=require('assert');const S=new Function(require('fs').readFileSync(__dirname+'/../pb3d/world.js','utf8').split('const PBWorld=')[0]+';return PBSpace')();
const map=ends=>({rooms:{u:{x:[-2,2],z:[-10,10],high:3,wall:'brick',floor:'stone',...(ends&&{ends})}}});
const make=e=>new S.Space(map(e),0,0),p={x:.5,z:-4},q={x:.5,z:-2};
const shut=make(),open=make({front:true}),glass=make({left:'glass'});
const mats=s=>s.sides(p).map(o=>o.mat);
assert.deepEqual(mats(shut),['brick','brick','brick','brick']);
assert.deepEqual(mats(open),['brick','brick','sky','brick']);
assert.deepEqual(mats(glass),['glass','brick','brick','brick']);
const face=(s,ax,d)=>s.faces(p).filter(f=>f.ax===ax&&f.s===d&&f.mat!=='sky').length;
assert(face(shut,'z',-1)>0);assert.equal(face(open,'z',-1),0);assert(face(open,'z',1)>0);assert(face(open,'x',-1)>0);
const T=s=>s.rooms[0].T[1],E=s=>s.rooms[0].E[1];
assert(T(open)<T(shut)*.95,'rings shorter');assert(E(open)<E(shut),'and fainter');
/* saying what is already so changes nothing */
const same=make({front:'brick',back:'brick',left:'brick',right:'brick'});assert(Math.abs(T(same)/T(shut)-1)<1e-9);
console.log('ends: ring',T(shut).toFixed(2),'s shut,',T(open).toFixed(2),'s with one end open. ok');
