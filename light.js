/* Light, for Streamer mode. The same file runs in Pitch Black 2 and Audio Pong 2.
   A map of the ground holds light the way a room holds sound: it spreads out from wherever something
   is heard, stops at walls, bends round corners, and fades slowly in a big place and quickly in a small one.
   A sudden sound also sends one faint wave through the light, at a speed the eye can follow.
   Then that ground is seen from above and behind the player, through drifting mist.
     LIGHT.emit(x,z,r,[r,g,b],a,kick)  light at a place on the ground, this frame (metres, world directions)
     LIGHT.walls(rects)           where light can go, as [x0,x1,z0,z1]; null for open ground
     LIGHT.draw(g,w,h,dt,view)    move the light on by dt and paint it. In view: fade is how long the place
                                  holds a sound, loose how far light wanders, even how smooth the mist is */
'use strict';
const LIGHT=globalThis.LIGHT={};
{
const N=128,CELL=.32,MAX=28,HALF=N*CELL/2;
const VERT='#version 300 es\nin vec2 p;out vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
// One small step of light spreading. A wall gives back what reaches it.
const SPREAD=`#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform sampler2D was,room;uniform vec3 keep;uniform vec2 drift;const float e=1./${N}.;
void main(){float here=texture(room,v).r;if(here<.02){o=vec4(0.);return;}
 vec2 u=v-drift*e;vec4 c=texture(was,u),s=vec4(0.);
 for(int i=0;i<8;i++){float a=float(i)*.785398;vec2 q=vec2(cos(a),sin(a))*e*1.3;float m=texture(room,v+q).r;s+=mix(c,texture(was,u+q),m);}
 o=(c*.12+s*.11)*vec4(keep,1.)*smoothstep(0.,.5,here);}`;
const POUR=`#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform sampler2D was,room;uniform vec2 shift;uniform vec4 at[${MAX}];uniform vec3 hue[${MAX}];uniform int n;
void main(){vec2 u=v+shift;vec4 c=(u.x<0.||u.y<0.||u.x>1.||u.y>1.)?vec4(0.):texture(was,u);vec2 p=(v-.5)*${(N*CELL).toFixed(3)};vec3 add=vec3(0.);
 for(int i=0;i<${MAX};i++){if(i>=n)break;vec2 d=p-at[i].xy;add+=hue[i]*at[i].w*exp(-dot(d,d)/(at[i].z*at[i].z));}
 float edge=smoothstep(.5,.40,max(abs(v.x-.5),abs(v.y-.5)));o=vec4((c.rgb+add*texture(room,v).r)*mix(.9,1.,edge),1.);}`;
// The wave: how far it is pushed, and how fast it is moving. It passes through doorways and comes back off walls.
const WAVE=`#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform sampler2D was,room;uniform vec2 shift;uniform vec4 at[${MAX}];uniform int n;const float e=1./${N}.;
vec2 get(vec2 u){return (u.x<0.||u.y<0.||u.x>1.||u.y>1.)?vec2(0.):texture(was,u+shift).rg;}
void main(){float here=texture(room,v).r;if(here<.02){o=vec4(0.);return;}vec2 c=get(v);float s=0.;
 for(int i=0;i<8;i++){float a=float(i)*.785398;vec2 q=vec2(cos(a),sin(a))*e*1.5;s+=mix(c.r,get(v+q).r,texture(room,v+q).r);}
 float push=0.;vec2 p=(v-.5)*${(N*CELL).toFixed(3)};for(int i=0;i<${MAX};i++){if(i>=n)break;vec2 d=p-at[i].xy;push+=at[i].w*exp(-dot(d,d)/(at[i].z*at[i].z));}
 float speed=(c.g+(s*.125-c.r)*.62+push)*.982,edge=smoothstep(.5,.4,max(abs(v.x-.5),abs(v.y-.5)));o=vec4(clamp((c.r+speed)*.988,-4.,4.)*mix(.9,1.,edge),speed*mix(.9,1.,edge),0.,1.);}`;
// The mist. Light is gathered along each line of sight, so it has depth and no edges.
const MIST=`#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform sampler2D light,grain,wave;uniform vec2 size,turn;uniform vec4 eye;uniform vec3 air,glow;uniform vec2 here;uniform float t,gain,lens,horizon,tall,tick,even;
vec2 bend(vec3 p){return texture(grain,p.xz*.021+vec2(t*.0045,-t*.003)+p.y*.013).rg+.6*texture(grain,p.xz*.063-vec2(t*.008,t*.005)).ba-.74;}
float fog(vec3 p,vec2 b){float big=texture(grain,p.xz*.030+b*.10+p.y*.03+vec2(-t*.004,t*.003)).b,fine=texture(grain,p.xz*.086+b*.17-p.y*.05+vec2(t*.010,t*.006)).g;return mix(pow(smoothstep(.22,.80,big*.66+fine*.42),1.7),.5,even);}
void main(){vec2 s=(v-.5)*vec2(size.x/size.y,1.);s.y+=horizon;
 float ct=cos(eye.w),st=sin(eye.w);vec3 d=normalize(vec3(s.x,s.y*ct-lens*st,s.y*st+lens*ct));      // right, up, ahead
 float speck=fract(52.9829189*fract(dot(gl_FragCoord.xy+5.588238*tick,vec2(.06711056,.00583715))));
 vec3 sum=vec3(0.);float far=min(d.y<-.01?-eye.y/d.y:44.,44.),near=min(far,d.y<0.?max(0.,(tall-eye.y)/d.y):far);float span=max(0.,far-near),stepd=span/14.;
 for(int i=0;i<14;i++){float k=near+(float(i)+speck)*stepd;vec3 p=vec3(0.,eye.y,eye.z)+d*k;vec2 g=vec2(p.x*turn.y+p.z*turn.x,p.x*turn.x-p.z*turn.y);
  vec3 q=vec3(g.x+here.x,p.y,g.y+here.y);vec2 b=bend(q);vec2 u=(g+b*1.7)/${(N*CELL).toFixed(3)}+.5;if(u.x>0.&&u.y>0.&&u.x<1.&&u.y<1.){float high=exp(-max(p.y,0.)*1.5/tall);float w=texture(wave,u).r,f=fog(q,b);sum+=(textureLod(light,u,.5+p.y*.55).rgb*(1.+clamp(w,-.7,2.)*.8)+glow*max(w,0.)*.035)*(.07+f*2.1)*high*stepd*exp(-k*.022);}}
 if(d.y<-.01&&far<44.){vec3 p=vec3(0.,0.,eye.z)+vec3(d.x,0.,d.z)*far;vec2 g=vec2(p.x*turn.y+p.z*turn.x,p.x*turn.x-p.z*turn.y);vec3 q=vec3(g.x+here.x,0.,g.y+here.y);vec2 b=bend(q);sum+=texture(light,(g+b*1.7)/${(N*CELL).toFixed(3)}+.5).rgb*(.25+.9*fog(q,b))*exp(-far*.03);}
 sum*=smoothstep(.01,.13,-d.y);vec3 c=sum*gain;float haze=texture(grain,s*.19+vec2(t*.0021,t*.0013)).b*texture(grain,s*.31-vec2(t*.0017,0.)).r;c+=air*haze*.55;
 c=1.-exp(-c*.72);float l=dot(c,vec3(.3,.55,.15));c=mix(c,mix(vec3(1.,.96,.9),glow/max(glow.r,max(glow.g,glow.b)),.4)*l,smoothstep(.62,1.,l)*.45);
 c*=1.-.55*pow(length((v-.5)*vec2(1.05,.95))*1.32,2.4);c*=.62+.38*smoothstep(.02,.36,v.y);c+=(speck-.5)*.014;o=vec4(max(c,0.),1.);}`;

let gl=null,canvas=null,runs={},ground=[],roomTex,grainTex,ready=false,failed=false;
let waves=[],late=0,moved=[0,0],lights=[],rects=null,roomKey='',centre=[0,0],shift=[0,0],owed=0,flood=0,clock=0,ticks=0;
const sheet=document.createElement('canvas');sheet.width=sheet.height=N;const ink=sheet.getContext('2d',{willReadFrequently:true});
function program(frag){
  const p=gl.createProgram();
  for(const [kind,text] of [[gl.VERTEX_SHADER,VERT],[gl.FRAGMENT_SHADER,frag]]){const s=gl.createShader(kind);gl.shaderSource(s,text);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));gl.attachShader(p,s);}
  gl.bindAttribLocation(p,0,'p');gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
  const at={};return {p,u:n=>n in at?at[n]:(at[n]=gl.getUniformLocation(p,n))};
}
function texture(size,data,wrap,format=[gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE]){
  const x=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,x);gl.texImage2D(gl.TEXTURE_2D,0,format[0],size,size,0,format[1],format[2],data);
  for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,wrap],[gl.TEXTURE_WRAP_T,wrap]])gl.texParameteri(gl.TEXTURE_2D,k,v);return x;
}
// Soft cloud, made once. Each colour holds a different one, and all of them repeat without a seam.
function cloud(){
  const n=256,out=new Uint8Array(n*n*4),noise=(x,y,p,k)=>{const f=(a,b)=>{const v=Math.sin(((a%p+p)%p)*127.1+((b%p+p)%p)*311.7+k*74.7)*43758.5453;return v-Math.floor(v);},X=Math.floor(x),Y=Math.floor(y),u=x-X,w=y-Y,s=u*u*(3-2*u),r=w*w*(3-2*w);return (f(X,Y)*(1-s)+f(X+1,Y)*s)*(1-r)+(f(X,Y+1)*(1-s)+f(X+1,Y+1)*s)*r;};
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)for(let c=0;c<4;c++){let v=0,a=.5,p=4;for(let o=0;o<5;o++){v+=a*noise(x/n*p,y/n*p,p,c*9+o);a*=.52;p*=2;}out[(y*n+x)*4+c]=Math.min(255,v*262);}
  return texture(n,out,gl.REPEAT);
}
function start(){
  try{
    canvas=document.createElement('canvas');canvas.id='light';canvas.setAttribute('aria-hidden','true');gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,powerPreference:'low-power'});if(!gl)throw Error('no WebGL 2');
    if(!gl.getExtension('EXT_color_buffer_float')&&!gl.getExtension('EXT_color_buffer_half_float'))throw Error('no fine light');
    runs={spread:program(SPREAD),pour:program(POUR),wave:program(WAVE),mist:program(MIST)};
    const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    [ground,waves]=[0,1].map(()=>[0,1].map(()=>{const tex=texture(N,null,gl.CLAMP_TO_EDGE,[gl.RGBA16F,gl.RGBA,gl.HALF_FLOAT]),to=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,to);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('no fine light');gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT);return {tex,to};}));
    for(const s of ground){gl.bindTexture(gl.TEXTURE_2D,s.tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.generateMipmap(gl.TEXTURE_2D);}
    roomTex=texture(N,null,gl.CLAMP_TO_EDGE);grainTex=cloud();roomKey='';ready=true;
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();ready=false;canvas.remove();});canvas.addEventListener('webglcontextrestored',()=>failed||start(),{once:true});
  }catch(e){failed=true;gl=null;console.warn('Streamer mode: simple light,',e.message);}
}
const bind=(i,tex)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,tex);};
const pass=(run,to,size)=>{gl.useProgram(run.p);gl.bindFramebuffer(gl.FRAMEBUFFER,to);gl.viewport(0,0,...size);};
const paint=()=>gl.drawArrays(gl.TRIANGLES,0,3);
const swap=()=>ground.reverse();
function plan(x,z){
  // The ground moves under the player a whole cell at a time, so nothing blurs from walking.
  const X=Math.round(x/CELL)*CELL,Z=Math.round(z/CELL)*CELL;shift=[(X-centre[0])/CELL/N,(Z-centre[1])/CELL/N];centre=[X,Z];
  const key=X.toFixed(2)+Z.toFixed(2)+(rects?rects.id||(rects.id=Math.random()):'open');if(key===roomKey)return;roomKey=key;
  ink.setTransform(1,0,0,1,0,0);ink.fillStyle=rects?'#000':'#fff';ink.fillRect(0,0,N,N);
  if(rects){ink.fillStyle='#fff';for(const [a,b,c,d] of rects)ink.fillRect((a-X)/CELL+N/2,(c-Z)/CELL+N/2,(b-a)/CELL,(d-c)/CELL);}
  bind(1,roomTex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,sheet);
}
LIGHT.emit=(x,z,r,hue,a,kick=0)=>{if(a>.002&&lights.length<120)lights.push([x,z,r,hue,a,kick]);};
LIGHT.walls=list=>{rects=list;};
LIGHT.clear=()=>{if(ready)for(const s of [...ground,...waves]){gl.bindFramebuffer(gl.FRAMEBUFFER,s.to);gl.clear(gl.COLOR_BUFFER_BIT);}};
LIGHT.draw=(g,w,h,dt,view)=>{
  if(!gl&&!failed)start();
  const {x=0,z=0,turn=0,back=7,up=5,tilt=.5,lens=1,horizon=.1,fade=1,drift=[0,0],air=[.05,.03,.04],gain=1,tall=2.6,sharp=1,last=[1,1,1],glow=[1,.8,.6],loose=1,even=0,seed=0}=view;clock+=dt;
  if(view.plain&&gl){canvas.remove();gl.getExtension('WEBGL_lose_context')?.loseContext();gl=null;ready=false;failed=true;}
  if(!ready){simple(g,w,h,dt,view);lights=[];return;}
  g.clearRect(0,0,w,h);
  // The eye adjusts, so a loud place never turns white.
  const poured=lights.reduce((n,l)=>n+l[4]*l[2]*l[2],0);flood+=(poured-flood)*Math.min(1,dt*(poured>flood?2.5:.35));
  lights.sort((a,b)=>b[4]*b[2]-a[4]*a[2]);lights.length=Math.min(lights.length,MAX);
  plan(x,z);bind(1,roomTex);
  pass(runs.pour,ground[1].to,[N,N]);bind(0,ground[0].tex);const p=runs.pour;gl.uniform1i(p.u('was'),0);gl.uniform1i(p.u('room'),1);gl.uniform2f(p.u('shift'),...shift);gl.uniform1i(p.u('n'),lights.length);
  if(lights.length){gl.uniform4fv(p.u('at'),new Float32Array(lights.flatMap(l=>[l[0]-centre[0],l[1]-centre[1],l[2],l[4]*dt*6])));gl.uniform3fv(p.u('hue'),new Float32Array(lights.flatMap(l=>l[3])));}
  paint();swap();
  // The same number of steps every second, whatever the screen can manage.
  const rate=420*loose;owed=Math.min(20,owed+dt*rate);const s=runs.spread;gl.useProgram(s.p);gl.uniform1i(s.u('was'),0);gl.uniform1i(s.u('room'),1);gl.uniform3fv(s.u('keep'),last.map(k=>Math.exp(-1/(rate*.42*fade*k))));gl.uniform2f(s.u('drift'),drift[0]/CELL/rate,drift[1]/CELL/rate);
  while(owed>=1){owed--;pass(s,ground[1].to,[N,N]);bind(0,ground[0].tex);paint();swap();}
  moved=moved.map((v,i)=>v+shift[i]);late=Math.min(4/60,late+dt);const f=runs.wave,kicks=lights.filter(l=>l[5]);
  if(late>=1/60){gl.useProgram(f.p);gl.uniform1i(f.u('was'),0);gl.uniform1i(f.u('room'),1);if(kicks.length)gl.uniform4fv(f.u('at'),new Float32Array(kicks.flatMap(l=>[l[0]-centre[0],l[1]-centre[1],Math.max(.7,l[2]*.8),l[5]])));}
  while(late>=1/60){late-=1/60;pass(f,waves[1].to,[N,N]);bind(0,waves[0].tex);gl.uniform2f(f.u('shift'),...moved);gl.uniform1i(f.u('n'),kicks.length);moved=[0,0];paint();waves.reverse();}
  bind(0,ground[0].tex);gl.generateMipmap(gl.TEXTURE_2D);
  const scale=Math.min(1,600*sharp/Math.max(w,h)),W=Math.max(2,Math.round(w*scale)),H=Math.max(2,Math.round(h*scale));if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;}
  const m=runs.mist;pass(m,null,[W,H]);bind(0,ground[0].tex);bind(1,grainTex);bind(2,waves[0].tex);gl.uniform1i(m.u('wave'),2);gl.uniform3f(m.u('glow'),...glow);gl.uniform1i(m.u('light'),0);gl.uniform1i(m.u('grain'),1);gl.uniform2f(m.u('size'),W,H);gl.uniform2f(m.u('turn'),Math.sin(turn),Math.cos(turn));gl.uniform4f(m.u('eye'),0,up,-back,tilt);
  gl.uniform3f(m.u('air'),...air);gl.uniform2f(m.u('here'),centre[0]+seed*17.3,centre[1]-seed*9.1);gl.uniform1f(m.u('t'),clock);gl.uniform1f(m.u('gain'),gain/(1+flood*.022));gl.uniform1f(m.u('lens'),lens);gl.uniform1f(m.u('horizon'),horizon);gl.uniform1f(m.u('tall'),tall);gl.uniform1f(m.u('tick'),ticks++%64);gl.uniform1f(m.u('even'),even);paint();
  // It is shown as it is, behind the page's own canvas, so nothing has to be copied.
  if(canvas.parentNode!==g.canvas.parentNode)g.canvas.before(canvas);
  lights=[];
};
// How a sound looks, read from the very samples that are playing now. Nothing is added to the sound's path,
// so this cannot delay or change it. Returns how loud it is, and how high from 0 (a rumble) to 1 (a hiss).
const slice=new Float32Array(384),still={level:0,tone:.4,kick:0};
LIGHT.hear=(s,now)=>{
  const b=s.s?.buffer;if(!b||s.dead||now<(s.positionAt??s.startedAt??0))return still;
  let at=s.cursor?s.cursor(now).position:(now-s.startedAt)*(s.rate||1);
  if(s.loop){const a=s.s.loopStart||0,z=s.s.loopEnd||b.duration;if(at>=z&&z>a)at=a+(at-a)%(z-a);}
  const from=Math.floor(at*b.sampleRate)-192;if(from<0||from>=b.length-8)return still;
  const k=s.seen||(s.seen={level:0,tone:.4,usual:0,kick:0});
  slice.fill(0);b.copyFromChannel(slice,0,from);
  let sum=1e-9,jump=0,mean=0;for(let i=0;i<384;i++)mean+=slice[i];mean/=384;
  for(let i=1;i<384;i++){const v=slice[i]-mean,d=slice[i]-slice[i-1];sum+=v*v;jump+=d*d;}
  const loud=Math.sqrt(sum/384),pitch=Math.sqrt(jump/sum)*b.sampleRate/TAU;
  k.kick=Math.max(0,loud-k.usual*1.25-.004);k.usual+=(loud-k.usual)*.12;
  k.level+=(loud-k.level)*(loud>k.level?.7:.22);
  if(loud>.002)k.tone+=(Math.min(1,Math.max(0,Math.log2(Math.max(90,pitch)/140)/5.2))-k.tone)*.25;
  return k;
};
const TAU=Math.PI*2,RAMP=[[1,.16,.05],[1,.36,.12],[1,.62,.32],[.95,.85,.74],[.55,.76,1]];
LIGHT.hue=(tone,tint,much=.35)=>{const p=Math.min(3.999,Math.max(0,tone*4)),i=Math.floor(p),f=p-i;return [0,1,2].map(c=>{const v=RAMP[i][c]*(1-f)+RAMP[i+1][c]*f;return tint?v*(1-much)+tint[c]*much:v;});};
// Without WebGL, or on a device too slow for it: the same lights as plain soft glows that fade.
function simple(g,w,h,dt,{x=0,z=0,turn=0,back=7,fade=1}){
  g.globalCompositeOperation='source-over';g.fillStyle=`rgba(6,5,8,${1-Math.exp(-dt*3.2/fade)})`;g.fillRect(0,0,w,h);
  g.save();g.globalCompositeOperation='lighter';
  lights.sort((a,b)=>b[4]*b[2]-a[4]*a[2]);
  for(const [X,Z,r,hue,a] of lights.slice(0,14)){
    const dx=X-x,dz=Z-z,R=dx*Math.cos(turn)+dz*Math.sin(turn),F=dx*Math.sin(turn)-dz*Math.cos(turn)+back;if(F<1)continue;
    const k=h/F,X2=w/2+R*k,Y2=h*(.16+.62*back/(F+back*.35)),s=(r+1.1)*k,c=hue.map(v=>Math.round(v*255)).join();
    const q=g.createRadialGradient(X2,Y2,0,X2,Y2,s);q.addColorStop(0,`rgba(${c},${Math.min(.16,a*dt*1.4)})`);q.addColorStop(.4,`rgba(${c},${Math.min(.06,a*dt*.5)})`);q.addColorStop(1,`rgba(${c},0)`);
    g.fillStyle=q;g.fillRect(X2-s,Y2-s,s*2,s*2);
  }
  g.restore();
}
}
