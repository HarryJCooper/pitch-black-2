// Real browser receipt validator. Pass paths in order: direct, explore.
// The Playwright runner drives normal controls and the instrumented driver
// records positions before actual Interact and later earned scene evidence.
const fs=require('node:fs'),a=require('node:assert/strict');
const direct=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const explore=JSON.parse(fs.readFileSync(process.argv[3],'utf8'));
function common(doc){
 a.deepEqual(doc.errs,[],'page errors');
 const r=doc.r;
 a(r.stopReached||r.finished,'stopped before target without completion');
 a(r.history.some(h=>h.chapter==='epA-flood')&&r.history.some(h=>h.chapter==='epA-rail')&&r.history.some(h=>h.chapter==='epA-listen'),'three early chapters');
 a(r.history.some(h=>h.scene===4)||r.finished,'Lantern House reached');
 a(r.earlyFlags['epic.flood.docket']&&r.earlyFlags['epic.listening.dispatch']);
 const listening=r.history.find(h=>h.chapter==='epA-listen').scene;
 const answers=r.earlyEvidence.answers.filter(x=>x.scene===listening);
 a.deepEqual(answers.map(x=>[x.round,x.pattern]),[[1,[2,0,1]],[4,[2,1,0]]]);
 a(answers.every(x=>JSON.stringify(x.learned)===JSON.stringify(x.pattern)),'answered actually acquired call');
 return r;
}
const d=common(direct),e=common(explore);
a(!d.earlyFlags['epic.flood.relief']&&!d.earlyFlags['epic.flood.inspectionCall']&&!d.earlyFlags['epic.rail.serviceWire']&&!d.earlyFlags['epic.listening.usedWire']);
a.deepEqual(d.earlyEvidence.tunes.map(x=>x.round),[1,2]);a.equal(d.earlyEvidence.interacts.length,0);
for(const id of ['flood-relief-wheel','flood-missing-names','rail-inspection-handset','listen-wired-receiver']){
 const hit=e.earlyEvidence.interacts.find(x=>x.id===id),got=e.earlyEvidence.acquired.find(x=>x.id===id);
 a(hit&&got,'actual interaction and acquired state for '+id);
 a(hit.distance<2.05&&hit.sight,'in reachable range and line-of-sight '+id);
}
const wheel=e.earlyEvidence.interacts.find(x=>x.id==='flood-relief-wheel'),relay=e.earlyEvidence.interacts.find(x=>x.id==='rail-inspection-handset'),wire=e.earlyEvidence.interacts.find(x=>x.id==='listen-wired-receiver');
a(wheel.x<-4&&wheel.z<-7&&relay.x<-8&&relay.z<-11&&wire.x<-3,'physically reached side areas');
for(const k of ['epic.flood.relief','epic.flood.inspectionCall','epic.rail.serviceWire','epic.listening.usedWire'])a(e.earlyFlags[k],k);
a.deepEqual(e.earlyEvidence.tunes.map(x=>x.round),[1],'only first radio tune; actual wire replaced second');
a(e.earlyEvidence.answers.some(x=>x.round===4&&x.wired),'guard answer actually sourced from wire');
const bank=e.earlyEvidence.banks.find(x=>x.bank===3);a(bank?.relief&&bank.pressures.length===2&&bank.pressures.every(x=>x.pressure>.25&&x.pressure<.61),'actual relieved bank-three pressure');
a(e.voiceEvents.some(x=>x.asset==='v_n3a_r_wire_known'),'cross-scene learned signal recognized');
a(e.voiceEvents.some(x=>x.asset==='v_n3a_l_wire_use'),'wire action acknowledged');
console.log('PASS: direct and all-explore actual browser journeys; physical wheel, names, relay, receiver, real acquired call, reduced live tank pressure and guard answer evidence');
