// Jacket illustration. One still frame, generated locally at the screen's
// resolution. The playing screen stays black and has no animation loop.
'use strict';
(()=>{
  const canvas=document.getElementById('art');
  if(!canvas?.getContext)return;
  const c=canvas.getContext('2d',{alpha:false});
  if(!c)return;
  // An HTML base in a versioned build must not turn icon references into
  // loads of a different document.
  if(document.querySelector('base')){
    for(const icon of document.querySelectorAll('use[href^="#"]')){
      icon.setAttribute('href',location.href.split('#')[0]+icon.getAttribute('href'));
    }
  }
  let last='';
  function draw(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const dpr=Math.min(devicePixelRatio||1,2,2500/Math.max(w,h));
    const key=[w,h,dpr].join('/');
    if(key===last)return;
    last=key;
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    const mobile=w<=700&&w/h<1.65,scale=h/1000,center=w*(mobile?.54:.716);
    const L=Math.floor(-center/scale)-10,R=Math.ceil((w-center)/scale)+10;
    c.setTransform(scale*dpr,0,0,scale*dpr,center*dpr,0);
    let seed=31948;
    const random=(a=0,b=1)=>a+(b-a)*((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    const rect=(x,y,w,h,fill)=>{c.fillStyle=fill;c.fillRect(x,y,w,h);};
    function poly(fill,...xy){
      c.beginPath();c.moveTo(xy[0],xy[1]);
      for(let i=2;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1]);
      c.closePath();c.fillStyle=fill;c.fill();
    }
    function line(col,t,x,y,X,Y){
      c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.lineWidth=t;c.strokeStyle=col;c.stroke();
    }
    function disc(x,y,r,col){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=col;c.fill();}
    function fade(g,...stops){for(const [p,col] of stops)g.addColorStop(p,col);return g;}
    const vertical=(y,Y,...stops)=>fade(c.createLinearGradient(0,y,0,Y),...stops);
    function glow(x,y,r,col){
      disc(x,y,r,fade(c.createRadialGradient(x,y,0,x,y,r),[0,col],[1,'#ff611c00']));
    }
    function cable(x,y,X,Y,drop,col,width){
      c.strokeStyle=col;c.lineWidth=width;c.beginPath();c.moveTo(x,y);
      c.quadraticCurveTo((x+X)/2,(y+Y)/2+drop*2,X,Y);c.stroke();
    }
    const sky=vertical(0,780,[0,'#0a0a11'],[.23,'#351320'],[.47,'#952120'],[.68,'#e54321'],[.88,'#ff9650'],[1,'#bb3021']);
    rect(L,0,R-L,1000,sky);
    glow(35,414,540,'#f14d28b0');
    for(let i=0;i<280;i++){
      const x=random(L,R),y=random(0,370);
      disc(x,y,random(.28,1.35),'rgba(255,216,180,'+random(.1,.46)+')');
    }
    // Banks of thin clouds and the split, sinking sun.
    for(let i=0;i<125;i++){
      const x=random(L,R),y=random(85,590),d=random(65,520);
      poly('rgba(45,10,24,'+random(.02,.105)+')',x-d,y+3,x-d*.24,y-random(1,22),x+d,y+2);
    }
    const sunX=26,sunY=391,r=211;
    glow(sunX,sunY,r*1.3,'#ff9b52');
    disc(sunX,sunY,r,vertical(180,604,[0,'#ffb568'],[.48,'#ff7234'],[1,'#f32d1d']));
    for(let i=0;i<38;i++){
      const x=random(-235,220),y=random(320,584);
      poly('rgba(132,23,27,'+random(.06,.24)+')',x-360,y,x,y-random(1,7),x+280,y+1);
    }
    function skyline(y,step,height,fill,lit,detail){
      for(let x=L-100;x<R;){
        const b=random(.5,1.85)*step,top=y-random(.2,1)*height-90*Math.min(1,Math.abs(x)/540);
        rect(x,top,b+2,850-top,fill);
        if(random()<.48)poly(fill,x,top+2,x+b*.48,top-b*random(.2,.7),x+b,top+2);
        if(random()<.48)rect(x+b*.26,top-b*.37,b*.19,b*.4,fill);
        if(random()<.26){
          const a=x+b*.64,v=top-random(25,75);
          line(fill,1.5,a,top,a,v);
          line(fill,1.5,a-7,v+4,a+7,v+4);
          line(fill,1,a-6,v+5,a+4,v+15);
        }
        if(detail){
          for(let k=5;k<b-4;k+=9)for(let j=10;j<96;j+=12){
            if(random()<.16)rect(x+k,top+j,random(2,4),random(2,6),lit);
          }
        }
        x+=b;
      }
    }
    skyline(655,19,84,'#bc3623','#ffbf66',false);
    for(const [x,y,width] of [[-370,303,19],[-328,366,12],[298,312,13],[326,353,12],[383,276,16],[-214,442,7]]){
      const col='#992820';
      poly(col,x-width,y+310,x-width*.38,y,x+width*.38,y,x+width,y+310);
      for(let n=0;n<3;n++)rect(x-width*.65,y+n*17,width*1.3,3,col);
      for(let n=0;n<58;n++){
        disc(x+n*random(2.2,3.2)+random(-6,6),y-n*1.7-Math.sin(n/10)*6,random(3,10)+n*.46,'#40131c18');
      }
    }
    skyline(686,32,123,'#872022','#ff8842',true);
    // Central pumping station, lancets and paired side towers.
    const stone='#270f19',shadow='#160d16',lit='#5e191c';
    for(const side of [-1,1]){
      c.save();c.scale(side,1);
      poly(stone,26,379,66,464,99,464,121,584,157,584,195,712,26,715);
      for(let i=0;i<4;i++){
        const x=48+i*19;
        rect(x,478+24*i,9,163,'#49161b');
        rect(x+5,487+24*i,2,75,'#fb5122');
      }
      rect(76,386,21,255,shadow);poly(shadow,74,389,86,308,99,389);
      rect(71,391,31,7,stone);rect(81,406,3,34,'#c2321e');
      rect(89,406,2,34,'#c2321e');line(stone,1.8,86,315,86,285);
      for(let i=0;i<4;i++)rect(75-i*19,450-i*13,5,90,stone);
      for(const j of [0,14])cable(27,267+j,85,329+j,38,shadow,1.6);
      c.restore();
    }
    poly(shadow,-42,689,-25,231,25,231,42,689);
    poly(stone,-42,689,-25,231,0,231,0,689);
    for(const x of [-25,22])rect(x,235,3,313,lit);
    for(let i=0;i<5;i++){
      rect(-16+i*7.5,252,3,44,i%2?'#9b2922':'#dd4921');
      rect(-16+i*7.5,389,3,121,i%2?'#40131d':'#7c1a18');
    }
    rect(-35,215,70,17,shadow);rect(-40,210,80,6,stone);
    rect(-31,226,62,2,lit);
    rect(-27,158,54,56,shadow);rect(-31,154,62,7,shadow);
    poly(shadow,-33,155,0,74,33,155);poly(stone,-33,155,0,74,-6,155);
    line(shadow,2,0,125,0,40);disc(0,48,2.5,'#ff6329');
    for(let x=-19;x<24;x+=9)rect(x,166,6,38,'#ffda8b');
    for(const x of [-38,38])line(shadow,1.7,x,213,x,193);
    line(shadow,1,-38,195,38,195);
    for(let x=-35;x<=35;x+=7)line(shadow,1,x,196,x,210);
    // The same eight-spoked lamp marks the tower and the title.
    disc(0,342,32,stone);disc(0,342,26,shadow);disc(0,342,22,'#fe5626');
    for(let i=0;i<4;i++){
      const dx=23*Math.cos(i*Math.PI/4),dy=23*Math.sin(i*Math.PI/4);
      line(shadow,3,-dx,342-dy,dx,342+dy);
    }
    disc(0,342,5,shadow);
    for(const side of [-1,1]){
      c.save();c.scale(side,1);
      poly(fade(c.createLinearGradient(0,0,760,0),[0,'#fff3c4c7'],[.2,'#ffe7a55e'],[1,'#fff4d000']),15,168,855,side>0?-68:195,855,side>0?146:432,15,194);
      c.restore();
    }
    glow(0,184,82,'#fff1a4aa');
    for(let i=0;i<19;i++){
      const x=random(130,355),y=325+(x-200)*.5+random(-45,42),size=random(3,11);
      poly('#240e15',x-size,y-size*.4,x,y-1,x+size,y-size*.7,x,y+2);
    }
    rect(L,490,R-L,245,vertical(490,735,[0,'#f7362400'],[1,'#f74622']));
    skyline(741,41,139,'#53151d','#fa6327',true);
    skyline(755,64,100,'#2b1019','#f04e21',true);
    // Black water and broken reflections beneath the rail viaduct.
    rect(L,732,R-L,270,vertical(732,1000,[0,'#862323'],[1,'#0a0910']));
    for(let i=0;i<980;i++){
      const x=random(L,R),y=random(733,1000);
      rect(x,y,random(5,90),random(.7,3),Math.abs(x)<80?'#ff5d2740':'#160b17a0');
    }
    for(let i=0;i<200;i++){
      const y=random(732,970),x=random(-1,1)*(y-646)*.45;
      rect(x,y,random(1,54),random(.5,3),'#ff733642');
    }
    const iron='#110b12';
    for(let x=L-40;x<R;x+=132){
      rect(x,673,14,158,iron);
      c.beginPath();c.moveTo(x,665);c.lineTo(x+132,665);c.lineTo(x+132,754);
      c.bezierCurveTo(x+125,670,x+21,670,x+12,754);c.lineTo(x,754);c.fillStyle=iron;c.fill();
      rect(x-5,717,26,5,iron);
      line(iron,2,x,666,x,610);
      cable(x,612,x+132,612,9,iron,1.3);
      line(iron,1,x,621,x+132,621);
    }
    rect(L,659,R-L,10,iron);rect(L,651,R-L,2,iron);
    for(let x=L;x<R;x+=13)rect(x,651,1.5,10,iron);
    for(let x=38;x<362;x+=105){
      rect(x,632,102,25,iron);rect(x+8,628,72,5,iron);
      for(let i=0;i<10;i++)rect(x+5+i*9.5,637,6,8,i===6?'#9c341e':'#ff7a32');
    }
    glow(35,648,30,'#ffc16895');disc(38,647,3,'#ffe0a1');
    // Near bank, communications lines and lamps.
    const edge='#0a090f';
    for(const side of [-1,1]){
      c.save();c.scale(side,1);
      poly(edge,0,1030,95,900,225,772,345,726,775,655,1450,625,1450,1050);
      for(let i=0;i<16;i++){
        const x=228+63*i,y=740-Math.min(280,i*37)-random(22,110);
        rect(x,y,75,330,edge);poly(edge,x-5,y+2,x+30,y-27,x+81,y+2);
        rect(x+46,y-48,10,45,edge);
        if(i%3){rect(x+12,y+18,6,14,'#b73524');rect(x+20,y+18,6,14,'#a1321c');}
      }
      const px=side>0?316:424,ty=side>0?392:472;
      poly(edge,px-9,840,px-4,ty,px+4,ty,px+9,840);
      for(let j=0;j<2;j++){
        const a=ty+24+j*23;
        rect(px-36,a,72,5,edge);
        for(const k of [-29,-18,19,29]){
          rect(px+k-2,a-7,5,9,edge);
          if(Math.abs(k)===29)cable(px+k,a-6,px+1250,a-750,87+j*19,edge,2);
        }
        cable(px-26,a-7,145,a+180,30+j*19,edge,1.5);
      }
      for(let i=0;i<5;i++){
        const x=169+i*i*6,y=788-i*3,t=32+i*i*4;
        line(edge,2+i*.6,x,y+3,x,y-t);
        line(edge,3,x,y-t,x-t*.21,y-t*1.09);
        disc(x-t*.21,y-t*1.09,2+i*.65,'#ffa653');
        glow(x-t*.21,y-t*1.09,t*.4,'#ff501c99');
      }
      c.restore();
    }
    // Fixed print texture, generated once per layout.
    const tile=document.createElement('canvas');tile.width=tile.height=180;
    const tc=tile.getContext('2d'),bits=tc.createImageData(180,180);
    for(let i=0;i<bits.data.length;i+=4){
      const k=random()>.5?255:0;
      bits.data[i]=bits.data[i+1]=bits.data[i+2]=k;bits.data[i+3]=random(0,17);
    }
    tc.putImageData(bits,0,0);
    rect(L,0,R-L,1000,c.createPattern(tile,'repeat'));
  }
  if(window.ResizeObserver)new ResizeObserver(draw).observe(canvas);
  else addEventListener('resize',draw);
  draw();
})();
