/* In a box with flat walls, sound going in direction u loses c*(|ux|/Lx*ln(1/(R0R1)) + ...) of its power each second (R = pressure left per bounce, power R*R). Averaged over all directions, that is the decay, without Eyring's assumption */
const E=require('./exact.cjs'),C=343;
const T=(f,a,b)=>{let ta,tb;for(let t=0;t<4;t+=.0005){const d=10*Math.log10(f(t));if(ta===undefined&&d<=a)ta=t;if(d<=b){tb=t;break}}return 60/(a-b)*(tb-ta)};
for(const [name,w] of [['all .85',[.85,.85,.85,.85,.85,.85]],['walls .9, floor .8, ceiling .7',[.9,.9,.8,.7,.9,.9]]]){const L=[14,4.1,10],k=[0,1,2].map(i=>C/L[i]*-Math.log(w[2*i]*w[2*i+1])),D=[];
 for(let i=0;i<20000;i++){const z=1-(2*i+1)/20000,r=Math.sqrt(1-z*z),p=i*2.399963;D.push(k[0]*Math.abs(r*Math.cos(p))+k[1]*Math.abs(z)+k[2]*Math.abs(r*Math.sin(p)))}
 const s=t=>{let v=0;for(const d of D)v+=Math.exp(-d*t)/d;return v},s0=s(0);
 const room={x:[0,14],y:[0,4.1],z:[0,10],walls:{x0:w[0],x1:w[1],y0:w[2],y1:w[3],z0:w[4],z1:w[5]}},tm=1.5,imgs=E.images(room,{x:3.1,y:1.5,z:2.7},tm),n=3000,h=new Float64Array(n);
 for(const p of [[9.3,1.7,6.9],[5.2,1.6,8.1],[11.7,1.2,3.3]])for(const m of imgs){const r=Math.hypot(m.x-p[0],m.y-p[1],m.z-p[2]),b=Math.floor(r/C/tm*n);if(b<n)h[b]+=(m.g[1]/r)**2}
 const c=new Float64Array(n+1);for(let i=n-1;i>=0;i--)c[i]=c[i+1]+h[i];const m=t=>c[Math.min(n,Math.round(t/tm*n))]/c[0];
 console.log(name,'| T30 worked out over directions',T(t=>s(t)/s0,-5,-35).toFixed(3),'| from the images',T(m,-5,-35).toFixed(3),'| images',imgs.length)}
