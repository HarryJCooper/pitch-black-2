/* pb3d 2, audio thread. One 'pb3d' processor per sound, one 'pb3d-host' that plays the echoes and width of them all. They share one copy of the renderer. */
const NG=4; let W=null;
/* Which of two buffers is being filled this block, and which played. Chrome leaves currentFrame as it was for a block when the page happens to be changing the sound graph just then. Two blocks then seem to be the same one, and the echoes of one were lost and of another played twice: a tick, some 11 to 30 dB under the sound. So each processor counts on by itself when the clock stands still */
const half=o=>{const f=currentFrame;o.at=f===o.raw?o.at+128:f;o.raw=f;return o.at/128&1};
class Host extends AudioWorkletProcessor{
  static get parameterDescriptors(){return[{name:'heading',defaultValue:0,automationRate:'k-rate'}]}
  constructor(o){super();const m=new WebAssembly.Instance(new WebAssembly.Module(o.processorOptions.wasm),{}).exports,F=(p,n,off=0)=>new Float32Array(m.memory.buffer,p.value+off,n);m._initialize?.();
    W={m,order:18,low:false,live:[],least:0,i:F(m.in,128),l:F(m.out,128),r:F(m.out,128,512),table:F(m.table,m.tablesize()),walls:F(m.walls,24),sides:F(m.sides,18),g:[...Array(NG*2)].map((_,k)=>F(m.gout,128,k*512))};
    this.port.onmessage=({data:d})=>{if(d.end)this.end=1;if(d.table){W.table.set(d.table);m.start(sampleRate,d.head);W.up=true;this.a=NaN}if(d.room)m.set_room(...d.room);if(d.walls){W.walls.set(d.walls);m.set_walls()}if(d.order!=null)m.set_order(d.order);if(d.look)m.set_head(...d.look);if(d.ping)this.port.postMessage('ready')}}
  process(_,out,p){const h=half(this);if(W.up){const a=p.heading[0];/* each sound is told the way you face through a wire, not by a note left here: so it always has this block's, whichever of them the browser works out first */out[NG]?.[0].fill(a);if(!(Math.abs(a-this.a)<1e-5))W.m.set_heading(this.a=a);const L=W.live;/* in a crowded scene the 16 sounds that send out most keep all their echoes, and the others those off a single wall, to spare the phone. Up to 2.53 they all lost the rest together */W.least=L.length>16?L.sort((a,b)=>b-a)[15]:0;W.live=[];W.m.room(1-h);for(let g=0;g<NG;g++){out[g][0].set(W.g[2*g]);out[g][1].set(W.g[2*g+1])}}return !this.end}
}
const P=['positionX','positionY','positionZ','echo','width','travel','still','turn'];
class Voice extends AudioWorkletProcessor{
  static get parameterDescriptors(){return P.map((name,i)=>({name,defaultValue:i===2?-1:i===3?1:0,automationRate:'k-rate'}))}
  constructor(o){super();this.id=-1;this.group=0;this.sides=null;this.loud=0;this.few=false;this.port.onmessage=({data:d})=>{if(d.group!=null)this.group=d.group;if(d.sides){this.sides=d.sides;if(this.id>=0)this.see()}if(d.rest){this.free();this.sides=null}if(d.end){this.free();this.end=1}}}
  see(){W.sides.set(this.sides);W.m.src_see(this.id)}
  free(){if(this.id>=0)W.m.src_free(this.id);this.id=-1}
  process(inp,[o],p){const h=half(this);
    if(this.end)return false;let x=inp[0][0];if(x){/* a millionth is nothing yet. Filters used before let go of a last trace of the sound before, and up to 2.71 that alone could begin the new sound, where the old one was: it then slid over, and its echoes off the walls were still some centimetres out when it was heard (tests/again.cjs) */const o=this.id<0?1e-6:0;let i=0;while(i<128&&Math.abs(x[i])<=o)i++;if(i===128)x=null}
    if(this.id<0){if(!x||!W?.up)return true;if((this.id=W.m.src_new())<0)return true;this.few=false;this.loud=0;if(this.sides)this.see()}      // a place is taken only while there is something to hear
    if(x)W.i.set(x);let e=0;if(x)for(let i=0;i<128;i+=2)e+=x[i]*x[i];/* the loudest of the last quarter of a second or so */this.loud=Math.max(e*p.echo[0]*p.echo[0],this.loud*.99);W.live.push(this.loud);const few=this.loud<W.least*(this.few?1.4:.7);if(few!==this.few)W.m.src_few(this.id,(this.few=few)?1:0);
    /* still: the place is given as the room lies, not as you face, and is turned here, block by block, by the same heading as the walls. So a sound goes round you as you turn, always as far off, and never through your head */let X=p.positionX[0],Z=p.positionZ[0];if(p.still[0]>.5&&p.turn[0]){const c=Math.cos(p.turn[0]),s=Math.sin(p.turn[0]),u=c*X+s*Z;Z=c*Z-s*X;X=u}
    if(W.m.run(this.id,this.group,h,x?0:1,X,p.positionY[0],Z,p.echo[0],p.width[0],p.travel[0])){o[0].set(W.l);o[1].set(W.r)}else this.free();
    return true;
  }
}
registerProcessor('pb3d-host',Host);registerProcessor('pb3d',Voice);
