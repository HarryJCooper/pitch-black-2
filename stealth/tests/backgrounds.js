/* How loud is each room with nobody in it? Loaded into the recorder: see backgrounds.sh */
{const c0=Snd.create;Snd.create=async(ctx,clips,o)=>{const b=PBWorld.tongue(ctx,1);clips.__click=b;const M=await c0(ctx,clips,o);const p0=M.play;M.play=function(n,o,...r){if(!(o&&o.loop)&&n!=='v:o_i_am'){console.log('PLAY '+n);o={...o,g:0};}return p0.call(this,n,o,...r);};M.sum.disconnect();M.sum.connect(ctx.destination);return M;};
const own0=Hush.Game.prototype.own;Hush.Game.prototype.own=function(n,...a){if(this.L&&this.L.title2==='own')return own0.call(this,n,...a);return null;};
const NM=[],src=Hush.levels.splice(0),T=[];
const add=(i,title,at,f,secs=7,keep=true)=>(NM.push(title),0)||Hush.levels.push({title:src[i].title,make(){const L=src[i].make();L.start=at;L.guards=[];L.items=[];L.tick=null;L.way=null;L.noRadio=true;L.hint=null;for(const m of L.masks||[]){m.level=0;m.update=null;}if(!keep){L.sounds=[];L.rain=null;}
  L.title2=title.startsWith('bg own')?'own':'';L.script=async g=>{g.guide.quiet=true;g.guide.x=0;g.guide.z=-999;g.guide.on=false;const p=f&&f(g);await g.wait(secs);g.done();};return L;}});
// the voice, 1 m ahead of you, on the open shore with nothing else there
add(5,'cal voice',[0,-114,0],g=>{g.M.play('v:o_i_am',{x:0,z:-115,room:'shore',y:.1,g:2.35*.45*1.3,ref:2,voice:true});},9,false);
for(let i=0;i<7;i++){const L=src[i].make();for(const k in L.rooms){const R=L.rooms[k],w=new W.World(L);let x=(R.x[0]+R.x[1])/2,z=(R.z[0]+R.z[1])/2,n=0;while(!w.free(x,z)&&n++<40){x+=.4;z+=.3;}
  add(i,'bg '+i+'.'+k,[x,z,0],k==='shore'?g=>{g.fx('sea',{loop:true,x:6,z:-131,room:'shore',y:-1,g:.8,ref:12,width:9});}:k==='dorm'&&i===0?null:null,9);}}
add(4,'bg own breath only (wool room)',[0,-16,0],null,9,false);
add(5,'bg 5.shore, sea dropped',[0,-117,0],g=>{const s=g.fx('sea',{loop:true,x:6,z:-131,room:'shore',y:-1,g:.8,ref:12,width:9});s.level=.5;},9);
console.log('NAMES '+JSON.stringify(NM));}
