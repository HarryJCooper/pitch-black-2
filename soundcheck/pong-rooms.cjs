/* Audio Pong 2's arena echoes straight from its own sums, with one perfect click in front: no browser, and the longest ones whole.
     node soundcheck/pong-rooms.cjs PONG_REPO OUT       then bright.py ROOMS OUT and flutter.py OUT */
const fs=require('fs'),[,,R,out]=process.argv,S=require(require('path').resolve(R,'site/spaces.js')),sr=48000,rows=[],fd=fs.openSync(out+'.f32','w');
const add=(n,L,Rr)=>{const pre=Math.round(.7*sr),m=n+Math.ceil(1.4*sr),b=new Float32Array((pre+m)*2);b[pre*2]=b[pre*2+1]=1;if(L)for(let i=0;i<n;i++){b[(pre+i)*2]+=L[i];b[(pre+i)*2+1]+=Rr[i]}fs.writeSync(fd,Buffer.from(b.buffer));return (pre+m)/sr};
let t=0;for(const id of Object.keys(S.all))for(const where of ['near','far']){const b=S.build(id,where,sr);if(!b)continue;const [L,Rr]=b,secs=add(L.length,L,Rr);rows.push({name:id+' '+(where==='far'?'theirs':'yours'),at:t+.7,secs:Math.max(3,L.length/sr+1)});t+=secs}
fs.closeSync(fd);fs.writeFileSync(out+'.json',JSON.stringify(rows));console.log(rows.length,'echoes');
