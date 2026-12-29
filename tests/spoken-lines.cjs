/* A line a chapter can speak has to be in that chapter's list of sounds, or it is silent: play() finds nothing to play.
   This reads the source, follows every function a chapter can reach, gathers each spoken line it names, and checks the
   list the game really loads. No playthrough needed, so prompts a player only hears when lost are covered too.
   node pass8/serve.cjs 8772 &   GAME_URL=http://127.0.0.1:8772 node --expose-internals tests/spoken-lines.cjs */
'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),{chromium}=require('./pw.cjs');
const acorn=require('internal/deps/acorn/acorn/dist/acorn'); // The parser inside Node: nothing to install.
const root=path.join(__dirname,'..'),FILES=['game.js',...'abcde'.split('').map(x=>`epic-part-${x}.js`)];
const pad=n=>String(n).padStart(2,'0');
// The short names each file uses for its own lines.
const lib={id:k=>'epc_'+k};
const PREFIX={
  'epic-part-a.js':{line:(c,n)=>'epa'+c+pad(n),sayN:(c,n)=>'epa'+c+pad(n)},
  'epic-part-b.js':{line:(c,n)=>'epb'+c+pad(n)},
  'epic-part-c.js':{id:lib.id,sayc:lib.id,barkc:lib.id,nc:k=>'nc_'+k,ncb:k=>'nc_'+k},
  'epic-part-d.js':{line:n=>'epd'+pad(n),talk:n=>'epd'+pad(n),nc:k=>'nc_w_'+k,p3:k=>'n3c_ward_'+k},
};
const MANY={'epic-part-a.js':{calls:PREFIX['epic-part-a.js'].line},'epic-part-b.js':{speak:PREFIX['epic-part-b.js'].line}};
const isFn=n=>/Function/.test(n.type),kids=n=>Object.entries(n).filter(([k])=>k!=='parent').flatMap(([,v])=>Array.isArray(v)?v:[v]).filter(v=>v&&typeof v.type==='string');
const programs={};
for(const f of FILES){
  const ast=programs[f]=acorn.parse(fs.readFileSync(path.join(root,f),'utf8'),{ecmaVersion:'latest',locations:true});
  (function link(n,p){n.parent=p;n.file=f;for(const k of kids(n))link(k,n);})(ast,null);
  (function names(n){
    const scope=(from=>{let q=from;while(q.parent&&!isFn(q)&&q.type!=='BlockStatement'&&q.type!=='Program')q=q.parent;return q;})(n.parent||n);
    const put=(name,v)=>{(scope.names||=new Map());if(!scope.names.has(name))scope.names.set(name,[]);scope.names.get(name).push(v);};
    if(n.type==='FunctionDeclaration')put(n.id.name,n);
    if(n.type==='VariableDeclarator'&&n.id.type==='Identifier'&&n.init)put(n.id.name,n);
    if(isFn(n))for(const p of n.params)if(p.type==='Identifier'){(n.names||=new Map()).set(p.name,[]);}
    if(n.type==='AssignmentExpression'&&n.left.type==='Identifier')(programs[f].set||=[]).push(n);
    for(const k of kids(n))names(k);
  })(ast);
}
const shared=(function f(n){if(n.names?.has('epicAPI'))return n.names;for(const k of kids(n)){const r=f(k);if(r)return r;}})(programs['game.js']);
const find=(name,from)=>{for(let q=from;q;q=q.parent)if(q.names?.has(name))return q.names.get(name);return shared.get(name)||null;};
const leaves=n=>!n?[]:n.type==='Literal'?[n.value]:n.type==='ConditionalExpression'?[...leaves(n.consequent),...leaves(n.alternate)]:n.type==='LogicalExpression'?[...leaves(n.left),...leaves(n.right)]:n.type==='ArrayExpression'?n.elements.flatMap(leaves):[null];
const unread=new Map();
function gather(start,known){
  const said=new Map(),seen=new Set(),add=(id,n)=>{if(known.has(id)&&!said.has(id))said.set(id,`${n.file}:${n.loc.start.line}`);};
  (function walk(n,top){
    // A function written inside another counts only if something names it.
    if(!top&&n.type==='FunctionDeclaration')return;
    if(!top&&n.type==='VariableDeclarator'&&n.id.type==='Identifier'&&n.init&&isFn(n.init))return;
    if(n.type==='CallExpression'&&n.callee.type==='Identifier'){
      const one=PREFIX[n.file]?.[n.callee.name],many=MANY[n.file]?.[n.callee.name];
      if(one||many){
        const args=n.arguments,sets=many?args.slice(1).flatMap(a=>leaves(a).map(v=>[leaves(args[0])[0],v])):one.length===2?leaves(args[1]).flatMap(v=>leaves(args[0]).map(c=>[c,v])):leaves(args[0]).map(v=>[v]);
        for(const s of sets)if(s.every(v=>v!==null))add((one||many)(...s),n);else unread.set(`${n.file}:${n.loc.start.line}`,n.callee.name);
        for(const a of args)if(leaves(a).includes(null))walk(a);
        return;
      }
    }
    if(n.type==='Literal'&&typeof n.value==='string'){add(n.value.replace(/^v_/,''),n);return;}
    // 'mb2'+v names every line that starts that way.
    if(n.type==='BinaryExpression'&&n.operator==='+'&&n.left.type==='Literal'&&/^[a-z]\w{2,}$/.test(n.left.value)){for(const id of known)if(id.startsWith(n.left.value.replace(/^v_/,''))&&/^(\d+|[a-z]+)$/.test(id.slice(n.left.value.replace(/^v_/,'').length)))add(id,n);}
    if(n.type==='Identifier'&&!(n.parent.type==='MemberExpression'&&n.parent.property===n&&!n.parent.computed)&&!(n.parent.type==='Property'&&n.parent.key===n&&!n.parent.shorthand))
      for(const d of find(n.name,n)||[])if(!seen.has(d)){seen.add(d);walk(d,true);}
    for(const k of kids(n))walk(k);
  })(start,true);
  return said;
}
// Where each chapter's own code starts: the object with its name in it.
const chapters=new Map();
for(const f of FILES)(function look(n){
  if(n.type==='ObjectExpression'){const p=Object.fromEntries(n.properties.filter(q=>q.key?.name).map(q=>[q.key.name,q.value]));
    if(p.name?.type==='Literal'&&p.need&&(p.go||n.properties.some(q=>q.method&&q.key.name==='go')))chapters.set(p.id?.value||p.name.value,p.go);}
  for(const k of kids(n))look(k);
})(programs[f]);
/* Lines the reader finds but the chapter can't reach, because a shared function chooses by chapter. Each needs a reason. */
const NOT_HERE=JSON.parse(fs.readFileSync(path.join(__dirname,'spoken-lines-not-here.json'),'utf8'));
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true}),page=await browser.newPage();
  try{
    await page.goto(process.env.GAME_URL||'http://127.0.0.1:8765',{timeout:90000});await page.waitForFunction(()=>typeof PB!=='undefined'&&PB.epicOrder&&PB.chapterSounds&&PB.lines);
    const game=await page.evaluate(()=>({lines:Object.keys(PB.lines),takes:PB.retakes||{},order:PB.epicOrder.map(i=>({i,id:PB.scenes[i].id||PB.scenes[i].name,name:PB.scenes[i].name,list:PB.chapterSounds(i)}))}));
    const known=new Set(game.lines);let checked=0;const silent=[];
    for(const c of game.order){
      const go=chapters.get(c.id);assert(go,'no code found for '+c.name);
      const said=gather(go,known),have=new Set(c.list.map(n=>game.takes[n.slice(2)]?'v_'+game.takes[n.slice(2)]:n));checked+=said.size;
      for(const [id,at] of said)if(!have.has('v_'+(game.takes[id]||id))&&!NOT_HERE[c.name]?.[id]&&!NOT_HERE['*'][id])silent.push(`${c.name}: ${id}  ${at}`);
    }
    if(process.env.SHOW)console.log([...unread].map(x=>x.join(' ')).join('\n'));
    assert.deepEqual(silent,[],'lines that would be silent');console.log('PASS',checked,'spoken lines are loaded in',game.order.length,'chapters');
  }finally{await browser.close();}
})().catch(e=>{console.error(e.message);process.exitCode=1;});
