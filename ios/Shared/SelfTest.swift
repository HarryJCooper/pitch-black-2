import WebKit

/// Run with `devicectl device process launch --console ... --selftest`.
/// Silently loads and decodes every sound in the app on the real device and prints the result.
enum SelfTest {
    static let perf = CommandLine.arguments.contains("--perfcheck")
    static let offlinePerf = CommandLine.arguments.contains("--offlineperf")
    static let transitionPerf = CommandLine.arguments.contains("--transitionperf")
    static let phoneCheck = CommandLine.arguments.contains("--phonecheck")
    static let wanted = CommandLine.arguments.contains("--selftest") || perf || offlinePerf || transitionPerf || phoneCheck
    @MainActor static func run(_ v: WKWebView) async {
        if phoneCheck { await measurePhone(v); return }
        if transitionPerf { await transitionPerformance(v); return }
        if offlinePerf { await offlinePerformance(v); return }
        if perf { await performance(v); return }
        let js = """
        const out={ua:navigator.userAgent,secure:isSecureContext,mic:!!navigator.mediaDevices?.getUserMedia,index:0,ok:0,bad:[],missing:[],text:document.body.innerText.slice(0,160)};
        const off=new OfflineAudioContext(2,48000,48000);
        const files=\(files); const t=performance.now();
        for(const f of files){const r=await fetch(f);if(!r.ok)out.missing.push(f);}
        out.files=files.length;
        // Episode 2: {name:[pack,start,length]}. Audio Pong: {pack:{name:[start,length]}}.
        const isEp=files.includes('audio/scene1.flac');
        const clips=isEp?Object.entries(PB.index).map(([n,a])=>[n,'audio/scene'+(a[0]+1)+'.flac',a[1],a[2]]):Object.entries(PB.index).flatMap(([p,m])=>Object.entries(m).map(([n,a])=>[n,'audio/'+p+'.mp3',a[0],a[1]]));
        clips.sort((x,y)=>x[1]<y[1]?-1:x[1]>y[1]?1:0);out.index=clips.length;
        const packs={};
        for(const [n,src,from,len] of clips)try{
          if(!packs[src]){for(const k in packs)delete packs[k];const r=await fetch(src);if(!r.ok)throw Error(src+' '+r.status);packs[src]=await r.arrayBuffer();}
          const b=await off.decodeAudioData(packs[src].slice(from,from+len));
          if(b.duration>0)out.ok++;else throw Error('empty');
        }catch(e){if(out.bad.length<8)out.bad.push(n+' '+e);else out.more=(out.more||0)+1;}
        const c=new OfflineAudioContext(2,4800,48000),o=c.createOscillator(),p=new PannerNode(c,{panningModel:'HRTF',positionX:3});
        o.connect(p).connect(c.destination);o.start();const b=await c.startRendering();
        const e=i=>b.getChannelData(i).reduce((s,x)=>s+x*x,0);out.rightLouder=e(1)>e(0)*1.5;
        out.seconds=Math.round((performance.now()-t)/1000);return JSON.stringify(out);
        """
        do { print("SELFTEST \(try await v.callAsyncJavaScript(js, contentWorld: .page) ?? "nil")") }
        catch { print("SELFTEST FAILED \(error)") }
        exit(0)
    }
    /// --phonecheck --place=<whatever the script understands>: runs phonecheck.js from the app's own files, on a store that is
    /// thrown away. The script is the body of an async function: it is given `place` and returns text.
    @MainActor static func measurePhone(_ v: WKWebView) async {
        let place = CommandLine.arguments.first(where: { $0.hasPrefix("--place=") }).map { String($0.dropFirst(8)) } ?? ""
        let web = Bundle.main.resourceURL!.appendingPathComponent("web")
        let found = ["phonecheck.js", "pb3d/phonecheck.js"].lazy.compactMap { try? String(contentsOf: web.appendingPathComponent($0), encoding: .utf8) }.first
        print("PHONECHECK START \(place)")
        guard let js = found else { print("PHONECHECK FAILED no phonecheck.js in this build"); exit(0) }
        do { print("PHONECHECK \(try await v.callAsyncJavaScript(js, arguments: ["place": place], contentWorld: .page) ?? "nil")") }
        catch { print("PHONECHECK FAILED \(error)") }
        print("PHONECHECK_THERMAL \(ProcessInfo.processInfo.thermalState.rawValue)")
        exit(0)
    }
    /// A silent on-device, production-engine workload. No save, campaign or user
    /// settings changes. The 18 overlapping point sources deliberately exceed a
    /// normal dialogue scene; both measured HRTF profiles and native are exercised.
    @MainActor static func performance(_ v: WKWebView) async {
        let requested = CommandLine.arguments.first(where: { $0.hasPrefix("--profile=") }).map { String($0.dropFirst(10)) } ?? "native"
        // --profile=heads: Standard against our own 3D sound with each of its heads, in the open market with its real walls
        let profiles = requested == "heads" ? ["native", "pb3d:8", "pb3d:0"] : requested == "all" ? ["native", "D1", "D2"] : (["native", "D1", "D2", "pb3d"].contains(requested) ? [requested] : ["native"])
        let profileJSON = String(data: try! JSONSerialization.data(withJSONObject: profiles), encoding: .utf8)!
        print("PERFCHECK START \(requested)")
        let js = """
        const requested=\(profileJSON);const out={profiles:[],directions:[],secure:isSecureContext,screen:[innerWidth,innerHeight],ua:navigator.userAgent};
        try {
          if(!PB.scenes || !PB.memorySnapshot)throw Error('Episode Two engine unavailable');
          await PB.start();
          PB.setLevels({master:.000001}); // -120 dB, genuinely active processing without audible test
          const market=['market','lw_market','fire','cab','fountain','wind','lw_vault','siren','bell0','step0','step1','ep_rail_amb','ep_waterpump','ep_clockwork','ep_platform_creak','husk','breath','chain','whistle','good'];
          const scenes=requested.length===1?[requested[0]==='native'?2:requested[0]==='D1'?19:10]:[2,19,10];
          const t0=performance.now();
          for(const i of scenes){const a=performance.now();PB.cancel();await PB.need(PB.scenes[i].need());out.loads=(out.loads||[]).concat([{scene:i,ms:Math.round(performance.now()-a),memory:PB.memorySnapshot()}]);}
          PB.cancel();await PB.need(market);
          const percentile=(a,p)=>{const t=[...a].sort((x,y)=>x-y);return t[Math.floor((t.length-1)*p)]||0};
          for(const asked of requested){
            const [profile,head]=asked.split(':');await PBHRTF.select(profile,48000);if(head)await PB3D.fit(PB.ctx,{profile:+head});
            PB.me.x=PB.me.z=PB.me.h=0;const evidence={profile:asked,sides:[]};
            if(profile==='pb3d'){ // only runs live, so listen to the running engine, one side at a time
              evidence.ready=PB3D.ready(PB.ctx);const c=PB.ctx;PB.setRoom(.5,.05,5000,.02);
              for(const x of [-3,3]){const s=PB.play('market',{x,z:-.01,mode:'poi',loop:true,g:.5,ref:3,wet:0}),sp=c.createChannelSplitter(2),an=[0,1].map(i=>{const a=c.createAnalyser();a.fftSize=8192;sp.connect(a,i);return a});
                (s.pan.output||s.pan).connect(sp);evidence.own=!!s.pan.pb3d;await new Promise(r=>setTimeout(r,900));
                const en=a=>{const d=new Float32Array(8192);a.getFloatTimeDomainData(d);return d.reduce((q,v)=>q+v*v,0)};evidence.sides.push({x,left:en(an[0]),right:en(an[1])});s.stop(.05);await new Promise(r=>setTimeout(r,250));}
            } else for(const x of [-3,3]){
              const ac=new OfflineAudioContext(2,4800,48000),b=ac.createBuffer(1,480,48000),w=b.getChannelData(0);
              for(let i=0;i<w.length;i++)w[i]=Math.sin(2*Math.PI*1800*i/48000)*Math.sin(Math.PI*i/480)*.25;
              const src=ac.createBufferSource();src.buffer=b;
              const node=PBHRTF.create(ac)||new PannerNode(ac,{panningModel:'HRTF',distanceModel:'linear',rolloffFactor:0});
              if(node.positionX)node.positionX.value=x;else node.setPosition(x,0,-.01);
              src.connect(node.input||node);node.connect(ac.destination);src.start();
              const audio=await ac.startRendering(),en=i=>audio.getChannelData(i).reduce((a,b)=>a+b*b,0);
              evidence.sides.push({x,left:en(0),right:en(1)});
            }
            evidence.correct=evidence.sides[0].left>evidence.sides[0].right*1.25&&evidence.sides[1].right>evidence.sides[1].left*1.25;out.directions.push(evidence);
            await PBHRTF.select(profile,PB.ctx.sampleRate);
            PB.setRoom(2.1,.38,3200,.04);
            if(requested.length>1&&requested.some(q=>q.includes(':'))){PB.me.x=PB.me.z=0;const zones=[{name:'Passage',test:(x,z)=>z<-9,surface:'stone',room:[1.35,.34,3300,.032]},{name:'Market',test:()=>true,surface:'stone',open:'courtyard',high:7,wall:'brick',room:[.55,.16,4800,.014]}];PB.acoustics?.enter('ground-map',{rects:[[-12,12,-9,9],[-3,3,-24,-8],[-12,12,-34,-23]],zones});}
            const sources=[];
            for(let j=0;j<18;j++){const angle=j*Math.PI*2/18,d=2+(j%7)*1.7;const name=market[j%market.length];sources.push(PB.play(name,{x:Math.sin(angle)*d,z:Math.cos(angle)*d,mode:j%3===0?'poi':'world',loop:true,g:.16,ref:3,wet:.3,rate:1+(j%3)*.025}));}
            const metricsBefore=PBHRTF.metrics?.()||null;
            const dt=[],audioAt=PB.ctx.currentTime,start=performance.now(),duration=requested.some(q=>q.includes(':'))?12000:3500;let prev=start,frames=0,stall=0;
            await new Promise(resolve=>{const frame=now=>{
              dt.push(now-prev);prev=now;frames++;PB.me.h=(now-start)*.0014;PB.me.x=Math.sin((now-start)*.001)*1.4;
              if(frames===60)PB.setRoom(.45,.17,5500,.012);
              if(frames===110)PB.setRoom(2.8,.44,2500,.055);
              if(PB.ctx.state!=='running')stall++;
              if(!document.hidden&&now-start<duration)requestAnimationFrame(frame);else resolve();
            };requestAnimationFrame(frame)});
            const wall=(performance.now()-start)/1000,clock=PB.ctx.currentTime-audioAt;
            out.profiles.push({profile:asked,rooms:PB.acoustics?{on:!!PB.acoustics.active,light:!!PB.acoustics.status?.().light,failed:PB.acoustics.failed||null}:null,frames,wall,clock,interrupted:document.hidden||wall<3.3,clockRatio:clock/wall,frameMedianMs:percentile(dt,.5),frameP95Ms:percentile(dt,.95),frameMaxMs:Math.max(...dt),framesOver50ms:dt.filter(x=>x>50).length,stall,sources:sources.length,memory:PB.memorySnapshot(),hrtfMetricsBefore:metricsBefore,hrtfMetricsAfter:PBHRTF.metrics?.()||null});
            PB.silence(.08);PB.acoustics?.leave();await new Promise(r=>setTimeout(r,250));
          }
          out.totalSeconds=(performance.now()-t0)/1000;out.final=PB.memorySnapshot();await PB.ctx.suspend();
        }catch(e){out.error=String(e.stack||e);}
        return JSON.stringify(out);
        """
        do {
            let result = try await v.callAsyncJavaScript(js, contentWorld: .page)
            print("PERFCHECK \(result ?? "nil")")
            print("PERFCHECK_THERMAL \(ProcessInfo.processInfo.thermalState.rawValue)")
        } catch { print("PERFCHECK FAILED \(error)") }
        exit(0)
    }
    /// Actual A15 offline convolution-throughput workload; does not need a
    /// running live AudioContext or create sound on the physical speakers.
    @MainActor static func offlinePerformance(_ v: WKWebView) async {
        let js = """
        const out={profiles:[]};
        try {
          for(const profile of ['native','D1','D2']){
            await PBHRTF.select(profile,48000);
            const seconds=2,ac=new OfflineAudioContext(2,48000*seconds,48000);
            const dry=ac.createBuffer(1,48000,48000),d=dry.getChannelData(0);
            let seed=123456;
            for(let i=0;i<d.length;i++){seed=(1664525*seed+1013904223)>>>0;d[i]=(seed/4294967296-.5)*.025;}
            for(let i=0;i<18;i++){
              const a=i*2*Math.PI/18,dist=2+i%5,x=Math.sin(a)*dist,z=Math.cos(a)*dist;
              const src=ac.createBufferSource();src.buffer=dry;src.loop=true;
              const p=PBHRTF.create(ac)||new PannerNode(ac,{panningModel:'HRTF',distanceModel:'linear',rolloffFactor:0});
              if(p.positionX){p.positionX.value=x;p.positionZ.value=z;}else p.setPosition(x,0,z);
              src.connect(p.input||p);p.connect(ac.destination);src.start();
            }
            const t=performance.now(),b=await ac.startRendering(),wall=(performance.now()-t)/1000;
            let finite=true,energy=0;for(let i=0;i<2;i++)for(const v of b.getChannelData(i)){finite=finite&&Number.isFinite(v);energy+=v*v;}
            out.profiles.push({profile,seconds,wall,realtimeRatio:seconds/wall,finite,energy});
          }
        }catch(e){out.error=String(e.stack||e)}
        return JSON.stringify(out);
        """
        do { print("OFFLINEPERF \(try await v.callAsyncJavaScript(js, contentWorld: .page) ?? "nil")") }
        catch { print("OFFLINEPERF FAILED \(error)") }
        exit(0)
    }
    /// Cold and repeated actual scene entry on the physical device. An isolated
    /// WKWebsiteDataStore makes the production game loop safe to call without
    /// touching the player’s save. This measures first actual sound/voice, not
    /// human perception, and reports engine-managed memory, not whole RSS.
    @MainActor static func transitionPerformance(_ v: WKWebView) async {
        let js = """
        const out={entries:[],steps:[],errors:[],screen:[innerWidth,innerHeight],ua:navigator.userAgent};
        try {
          if(!PB.scenes||!PB.go||!PB.memorySnapshot)throw Error('Episode Two engine unavailable');
          out.steps.push({phase:'visible',hidden:document.hidden,visibility:document.visibilityState});
          for(let j=0;j<30&&document.hidden;j++)await new Promise(r=>setTimeout(r,100));
          if(document.hidden)throw Error('WebView is not visible');
          out.steps.push({phase:'start'});await PB.start();PB.setLevels({master:.000001});out.steps.push({phase:'audio-ready',state:PB.ctx.state});
          const nextFrame=()=>new Promise(r=>requestAnimationFrame(r));
          const start=performance.now(),limit=()=>performance.now()-start<20000&&!document.hidden;
          for(const scene of [2,19,2]){
            if(!limit())throw Error('Transition probe interrupted');
            out.steps.push({phase:'enter',scene});
            const previous=new Set(PB.srcs),t=performance.now(),before=PB.memorySnapshot();
            await PB.go(scene);out.steps.push({phase:'called',scene,actual:PB.state.scene});
            let sound=null,voice=null,loaded=null,peak=before.decodedBytes,frames=0;
            while(limit()&&performance.now()-t<5000){
              await nextFrame();frames++;
              const m=PB.memorySnapshot(),fresh=[...PB.srcs].filter(s=>!previous.has(s)&&!s.dead&&!s.stopping&&s.g>0&&s.dur>0);
              peak=Math.max(peak,m.decodedBytes);
              if(PB.state.scene===scene&&fresh.length&&!sound){sound={id:fresh[0].n,ms:Math.round(performance.now()-t)};loaded=m;}
              const line=fresh.find(s=>s.n.startsWith('v_'));
              if(line&&!voice)voice={id:line.n,ms:Math.round(performance.now()-t)};
              if(sound&&voice)break;
            }
            if(!sound||!voice){out.steps.push({phase:'no-cue',scene,mode:PB.state.mode,sound,voice,frames,ready:document.getElementById('ready')?.textContent,caption:document.getElementById('cap')?.textContent,audio:PB.ctx.state,sources:[...PB.srcs].map(s=>s.n)});throw Error('No actual initial sound/voice for scene '+scene);}
            out.entries.push({scene,sound,voice,frames,before,loaded,after:PB.memorySnapshot(),peakDecodedBytes:peak});
          }
          PB.cancel();await PB.ctx.suspend();
          out.totalSeconds=(performance.now()-start)/1000;out.final=PB.memorySnapshot();
        }catch(e){out.error=String(e);out.errorDetail={name:e.name,message:e.message,stack:String(e.stack||''),hidden:document.hidden}}
        return JSON.stringify(out);
        """
        do { print("TRANSITIONPERF \(try await v.callAsyncJavaScript(js, contentWorld: .page) ?? "nil")") }
        catch { print("TRANSITIONPERF FAILED \(error)") }
        exit(0)
    }
    private static var files: String {
        let root = Bundle.main.resourceURL!.appendingPathComponent("web").resolvingSymlinksInPath()
        let all = FileManager.default.enumerator(at: root, includingPropertiesForKeys: [.isRegularFileKey])!.compactMap { ($0 as? URL)?.resolvingSymlinksInPath() }
            .filter { (try? $0.resourceValues(forKeys: [.isRegularFileKey]).isRegularFile) == true }.map { String($0.path.dropFirst(root.path.count + 1)) }
        return String(data: try! JSONSerialization.data(withJSONObject: all), encoding: .utf8)!
    }
}
