/* Drives actual stage controls; never writes state, teleports, or skips goals. */
window.epicQADrivers ||= {};
// Optional targeted browser route proof; records only test diagnostics, never
// changes game state. EPIC_EXPLORE visits secrets via the outer test driver;
// EPIC_RIGHT chooses leave-original and divert-all-water for the closed branch.
const bRouteQA=new WeakMap();
window.epicBRouteQA ||= [];
window.epicQADrivers.b = ({G,held,src,fresh,t,tap,set,release,PB,opts={}}) => {
  const w=G.world;
  if(w?.part!=='b')return false;
  if(G.mode==='choice'&&(w.task==='evidence-choice'||w.task==='water-choice')&&opts.epicRight){
    // Outer driver already waits for the choices to be enabled/read.
    release();tap('R');return true;
  }
  if(G.mode==='walk'){
    // The ordinary driver remains unchanged unless explicitly exploring.
    // Probe geometry with normal engine query APIs, then WALK to the actual
    // opened passage landmarks. Reaching a target is not a state override.
    if(opts.epicExplore&&PB.map){
      let q=bRouteQA.get(w);
      if(!q){q={checks:new Set(),visited:new Set()};bRouteQA.set(w,q);}
      const add=(event,info={})=>window.epicBRouteQA.push({scene:G.scene,area:w.area,event,t,...info});
      const check=(id,a,b,p,expected)=>{
        if(q.checks.has(id))return;
        const to=v=>({x:v[0]*.72,z:v[1]*.72});
        const point=to(p),clear=PB.map.clear(point.x,point.z),sight=PB.map.sight(to(a),to(b));
        if(clear!==expected||sight!==expected)throw Error('B route geometry mismatch: '+id+' '+JSON.stringify({clear,sight,expected}));
        q.checks.add(id);add('geometry',{id,clear,sight,expected});
      };
      let target=null;
      if(w.area==='Register of the Lost'){
        check(w.quietPassageOpen?'staff-open':'staff-closed',[-16,-34],[-16,-25],[-16,-27],!!w.quietPassageOpen);
        if(w.quietPassageOpen&&PB.me.x/.72>-19.1&&PB.me.x/.72<-12.9&&PB.me.z/.72>-32&&PB.me.z/.72<-24&&!q.visited.has('staff')){
          q.visited.add('staff');add('walked',{id:'staff',me:{...PB.me}});
        }
      }else if(w.area==='The Drowned Works'){
        check(w.serviceGrateOpen?'grate-open':'grate-closed',[-19,12],[-26,12],[-25,10],!!w.serviceGrateOpen);
        if(w.serviceGrateOpen&&w.target==='Intake pump'&&!q.visited.has('grate'))target={id:'grate',x:-25*.72,z:10*.72};
      }else if(w.area==='The Listening Chapel'){
        const opened=!!w.lowAisleOpen,tag=opened?'open':w.lowAisleFlooded?'flooded':'closed';
        check('aisle-'+tag,[-27,-20],[-8,-20],[-18,-20],opened);
        check('threshold-'+tag,[27,10],[27,3],[27,6],opened);
        if(opened&&w.target==='First opening'&&!q.visited.has('threshold'))target={id:'threshold',x:27*.72,z:6*.72};
        if(opened&&w.target==='Ringing steps'&&!q.visited.has('aisle'))target={id:'aisle',x:-18*.72,z:-20*.72};
      }
      if(target){
        if(PB.map.sight(PB.me,target)&&PB.rel(target.x,target.z).d<.65){
          release();q.visited.add(target.id);add('walked',{id:target.id,me:{...PB.me}});return true;
        }
        const p=PB.map.route(target),{a}=PB.rel(p.x,p.z);
        set('Z',false);set('F',Math.abs(a)<.13);set('L',a<-.13);set('R',a>.13);return true;
      }
    }
    if(G.goal?.confirm&&PB.rel(G.goal.x,G.goal.z).d<G.goal.confirmRadius&&(!PB.map||PB.map.sight(PB.me,G.goal))){release();tap('I');return true;}
    const target=G.nav||G.goal;
    if(target){ const {a}=PB.rel(target.x,target.z); set('Z',false);set('F',Math.abs(a)<.13);set('L',a<-.13);set('R',a>.13); }
    return true;
  }
  if(G.mode==='epb-pressure'||G.mode==='epb-balance'){
    set('L',w.expected==='L');set('R',w.expected==='R');return true;
  }
  if(G.mode==='epb-latch'){set('A',w.expected==='A');return true;}
  if(G.mode==='epb-bearing'){
    set('L',w.expected==='L');set('R',w.expected==='R');set('Z',false);
    if(w.expected==='A')tap('A');return true;
  }
  if(G.mode==='epb-classify'||G.mode==='epb-echo'){
    if(w.expected)tap(w.expected);return true;
  }
  return false; // normal dialogue/choice code should still run.
};
