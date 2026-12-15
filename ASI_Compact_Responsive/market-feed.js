/* Accumulator Intelligence resilient Deriv public market feed.
   One ticks_history(count=200, subscribe=1) request primes historical indicators
   and keeps a single real-time stream. No authenticated trade API is used. */
(function(root,factory){
  const api=factory();
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
  if(root) root.ShekemuMarketFeed=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const DEFAULT_WS='wss://api.derivws.com/trading/v1/options/ws/public';
  function cleanTicks(history){
    const prices=history&&history.prices, times=history&&history.times;
    if(!Array.isArray(prices)||!Array.isArray(times)||prices.length!==times.length)return [];
    const byEpoch=new Map();
    for(let i=0;i<times.length;i++){
      const epoch=Number(times[i]),quote=Number(prices[i]);
      if(Number.isSafeInteger(epoch)&&Number.isFinite(quote)&&quote>0)byEpoch.set(epoch,{epoch,quote});
    }
    return Array.from(byEpoch.values()).sort((a,b)=>a.epoch-b.epoch);
  }
  function mergeTicks(historyRows, buffered, limit){
    const all=new Map();
    for(const row of historyRows.concat(buffered))all.set(row.epoch,row);
    return Array.from(all.values()).sort((a,b)=>a.epoch-b.epoch).slice(-limit);
  }
  class MarketFeed {
    constructor(options={}){
      this.symbol=options.symbol||'1HZ100V';
      this.url=options.url||DEFAULT_WS;
      this.count=options.count||200;
      this.onHistory=options.onHistory||(()=>{});
      this.onTick=options.onTick||(()=>{});
      this.onStatus=options.onStatus||(()=>{});
      this.onInterrupted=options.onInterrupted||(()=>{});
      this.onError=options.onError||(()=>{});
      this.onDiscovery=options.onDiscovery||(()=>{});
      this.discoveryIds=new Map();
      this.makeSocket=options.makeSocket||((url)=>new WebSocket(url));
      this.clock=options.clock||(()=>Date.now());
      this.setTimeout=options.setTimeout||((fn,ms)=>setTimeout(fn,ms));
      this.clearTimeout=options.clearTimeout||((t)=>clearTimeout(t));
      this.setInterval=options.setInterval||((fn,ms)=>setInterval(fn,ms));
      this.clearInterval=options.clearInterval||((t)=>clearInterval(t));
      this.random=options.random||Math.random;
      this.reconnectBaseMs=options.reconnectBaseMs??700;
      this.reconnectMaxMs=options.reconnectMaxMs??12000;
      this.staleAfterMs=options.staleAfterMs??12000;
      this.handshakeMs=options.handshakeMs??12000;
      this.pingEveryMs=options.pingEveryMs??25000;
      this.socket=null;
      this.stopped=true;
      this.ready=false;
      this.phase='offline';
      this.lastTick=null;
      this.lastDataAt=0;
      this.lastPingAt=0;
      this.retries=0;
      this.seq=100;
      this.initialReqId=null;
      this.resyncReqId=null;
      this.pendingTicks=[];
      this.generation=0;
      this.reconnectTimer=null;
      this.waitTimer=null;
      this.monitor=null;
      this.lastDisconnectNotified=false;
    }
    status(text,state='late'){this.onStatus(text,state);}
    clearTimers(){
      if(this.waitTimer!==null){this.clearTimeout(this.waitTimer);this.waitTimer=null;}
      if(this.monitor!==null){this.clearInterval(this.monitor);this.monitor=null;}
    }
    send(payload){
      if(!this.socket||this.socket.readyState!==1)return false;
      try{this.socket.send(JSON.stringify(payload));return true;}catch{return false;}
    }
    start(){
      if(!this.stopped)return;
      this.stopped=false;
      this.open();
    }
    open(){
      if(this.stopped)return;
      if(this.reconnectTimer!==null){this.clearTimeout(this.reconnectTimer);this.reconnectTimer=null;}
      this.clearTimers();
      this.ready=false;
      this.phase='connecting';
      this.initialReqId=null;
      this.resyncReqId=null;
      this.pendingTicks=[];
      this.discoveryIds.clear();
      this.lastTick=null;
      this.lastDataAt=0;
      this.lastPingAt=0;
      this.status('Inaunganisha Deriv…','late');
      let socket;
      try{socket=this.makeSocket(this.url);}catch(e){this.fail(`Unable to open WebSocket: ${e.message||e}`);return;}
      this.socket=socket;
      const generation=++this.generation;
      const active=()=>!this.stopped&&this.socket===socket&&this.generation===generation;
      this.waitTimer=this.setTimeout(()=>{if(active())this.fail('WebSocket haijajibu kwa muda');},this.handshakeMs);
      socket.onopen=()=>{
        if(!active())return;
        this.clearTimers();
        this.phase='loading';
        this.initialReqId=++this.seq;
        // ticks_history+subscribe creates ONE subscription, so no race between
        // an independent history request and the live ticks stream.
        if(!this.send({ticks_history:this.symbol,count:this.count,end:'latest',style:'ticks',subscribe:1,req_id:this.initialReqId})){
          this.fail('Ombi la ticks 200 halijatumwa');return;
        }
        if(globalThis.ShekemuDeriv){
          const ids={symbols:++this.seq,contracts:++this.seq};
          this.discoveryIds.set(ids.symbols,'symbol');this.discoveryIds.set(ids.contracts,'contract');
          for(const request of globalThis.ShekemuDeriv.discovery(this.symbol,ids))this.send(request);
        }
        this.status(`Inapakia ticks ${this.count} za historia…`,'late');
        this.waitTimer=this.setTimeout(()=>{if(active()&&this.phase==='loading')this.fail('History haijajibu kwa muda');},this.handshakeMs);
        this.monitor=this.setInterval(()=>{
          if(!active())return;
          const now=this.clock();
          if(this.phase==='live'&&now-this.lastDataAt>this.staleAfterMs){this.fail('Live ticks zimechelewa');return;}
          if(this.phase==='sync'&&now-this.lastDataAt>this.handshakeMs){this.fail('Backfill ya ticks imeshindwa');return;}
          if(now-this.lastPingAt>=this.pingEveryMs){this.send({ping:1,req_id:++this.seq});this.lastPingAt=now;}
        },1000);
        this.lastPingAt=this.clock();
      };
      socket.onmessage=(event)=>{
        if(!active())return;
        let data;
        try{data=JSON.parse(event.data);}catch{return;}
        if(this.discoveryIds.has(data.req_id)){
          const kind=this.discoveryIds.get(data.req_id);this.discoveryIds.delete(data.req_id);
          const result=data.error?{kind,status:'unavailable',message:String(data.error.message||data.error.code||'API error')}:globalThis.ShekemuDeriv.parseDiscovery(data,this.symbol);
          this.onDiscovery(result||{kind,status:'unavailable'});return;
        }
        if(data.error){
          this.onError(String(data.error.message||data.error.code||'Deriv API error'));
          this.fail('Deriv API: '+String(data.error.message||data.error.code||'error'));return;
        }
        if(data.msg_type==='history'){
          if(this.phase==='loading'&&data.req_id===this.initialReqId){this.applyHistory(data,'initial');}
          else if(this.phase==='sync'&&data.req_id===this.resyncReqId){this.applyHistory(data,'resync');}
          return;
        }
        if(data.msg_type!=='tick')return;
        if(data.tick?.symbol&&data.tick.symbol!==this.symbol)return;
        const epoch=Number(data.tick?.epoch),quote=Number(data.tick?.quote);
        if(!Number.isSafeInteger(epoch)||!Number.isFinite(quote)||quote<=0)return;
        const tick={epoch,quote,pip_size:data.tick?.pip_size??data.pip_size};
        if(this.phase==='loading'||this.phase==='sync'){
          this.pendingTicks.push(tick);
          if(this.pendingTicks.length>this.count*2)this.pendingTicks.shift();
          return;
        }
        if(this.phase!=='live')return;
        if(this.lastTick&&tick.epoch<=this.lastTick.epoch){
          // Exact duplicates or older delayed packets are not new ticks.
          if(tick.epoch<this.lastTick.epoch||tick.quote===this.lastTick.quote)return;
          this.resync('Two different prices at the same timestamp');return;
        }
        if(this.lastTick&&tick.epoch!==this.lastTick.epoch+1){
          this.pendingTicks.push(tick);
          this.resync('Missing market ticks detected');return;
        }
        this.lastTick=tick;
        this.lastDataAt=this.clock();
        this.onTick(tick);
      };
      socket.onerror=()=>{if(active())this.fail('WebSocket imepata hitilafu');};
      socket.onclose=()=>{if(active())this.fail('WebSocket imekatika');};
    }
    applyHistory(data,mode){
      const rows=cleanTicks(data.history);
      if(!rows.length){this.fail('Hakuna tick history iliyopatikana');return;}
      const combined=mergeTicks(rows,this.pendingTicks,this.count);
      this.pendingTicks=[];
      this.lastTick=combined[combined.length-1];
      this.lastDataAt=this.clock();
      this.ready=true;
      this.phase='live';
      this.retries=0; // Reset retry budget only after valid data, not merely socket OPEN.
      this.lastDisconnectNotified=false;
      if(this.waitTimer!==null){this.clearTimeout(this.waitTimer);this.waitTimer=null;}
      this.onHistory(combined,{mode,requested:this.count,received:rows.length,latestEpoch:this.lastTick.epoch,pip_size:data.pip_size});
      this.status(`History ${combined.length}/${this.count} · inasubiri live tick`,'late');
    }
    resync(reason){
      if(this.phase!=='live')return;
      this.phase='sync';this.ready=false;
      this.notifyInterrupted(reason);
      this.resyncReqId=++this.seq;
      this.lastDataAt=this.clock();
      this.status('Gap ya ticks · inapakia historia upya…','late');
      if(!this.send({ticks_history:this.symbol,count:this.count,end:'latest',style:'ticks',req_id:this.resyncReqId}))this.fail('Backfill request failed');
    }
    notifyInterrupted(reason){
      if(this.lastDisconnectNotified)return;
      this.lastDisconnectNotified=true;
      this.onInterrupted(reason);
    }
    fail(reason){
      if(this.stopped)return;
      this.notifyInterrupted(reason);
      const socket=this.socket;
      this.socket=null;
      this.ready=false;
      this.phase='offline';
      this.clearTimers();
      if(socket){
        socket.onopen=null;socket.onmessage=null;socket.onerror=null;socket.onclose=null;
        try{socket.close();}catch{}
      }
      if(this.reconnectTimer!==null)return;
      // Exponential backoff with bounded jitter: ~0.6s initially, max ~12s.
      const delayBase=Math.min(this.reconnectMaxMs,this.reconnectBaseMs*Math.pow(2,Math.min(this.retries,7)));
      const delay=Math.round(delayBase*(0.85+0.3*this.random()));
      this.retries++;
      this.status(`${reason} · reconnect ${Math.max(1,Math.ceil(delay/1000))}s`,'late');
      this.reconnectTimer=this.setTimeout(()=>{this.reconnectTimer=null;this.open();},delay);
    }
    reconnectNow(reason='Manual reconnect'){
      if(this.stopped){this.start();return;}
      this.notifyInterrupted(reason);
      const socket=this.socket;
      this.socket=null;
      this.clearTimers();
      if(this.reconnectTimer!==null){this.clearTimeout(this.reconnectTimer);this.reconnectTimer=null;}
      if(socket){socket.onopen=null;socket.onclose=null;socket.onerror=null;socket.onmessage=null;try{socket.close();}catch{}}
      this.ready=false;this.retries=0;
      this.open();
    }
    checkFreshness(){
      if(!this.stopped&&this.phase==='live'&&this.clock()-this.lastDataAt>this.staleAfterMs)this.reconnectNow('Page resumed after stale ticks');
    }
    stop(){
      this.stopped=true;
      if(this.reconnectTimer!==null){this.clearTimeout(this.reconnectTimer);this.reconnectTimer=null;}
      this.clearTimers();
      const socket=this.socket;this.socket=null;
      if(socket){socket.onopen=null;socket.onmessage=null;socket.onerror=null;socket.onclose=null;try{socket.close();}catch{}}
      this.ready=false;
      this.phase='offline';
    }
  }
  return {MarketFeed,cleanTicks,mergeTicks,DEFAULT_WS};
});
