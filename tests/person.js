// PERSON=1: the automatic player walks the way somebody does who is listening. A second and a half of walking, two of standing still.
(()=>{const GO=1400,STOP=2100;let still=false;
  const walking=()=>typeof PB!=='undefined'&&PB.state?.mode==='walk'&&!PB.state.world?.quiet;
  addEventListener('keydown',e=>{if(still&&e.key==='ArrowUp'&&walking())e.stopImmediatePropagation();},true);
  setInterval(()=>{const was=still;still=performance.now()%(GO+STOP)>GO;if(still&&!was&&walking()&&PB.held.F)dispatchEvent(new KeyboardEvent('keyup',{key:'ArrowUp',bubbles:true}));},30);
})();
