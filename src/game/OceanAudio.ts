/** Original procedural sounds. No downloads, recordings, or audio before an explicit toggle. */
export class OceanAudio {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private surf: GainNode | null = null;
  private surfFilter: BiquadFilterNode | null = null;
  private noise: AudioBuffer | null = null;
  private active = false;
  private disposed = false;
  private volume = .35;
  private nextStroke = 0;
  private lastTap = 0;

  get enabled(){return this.active;}
  get state(){return this.active ? this.context?.state??'off' : 'off';}

  async enable(){
    if(this.disposed)return;
    if(!this.context){
      const ctx=new AudioContext();this.context=ctx;
      this.master=ctx.createGain();this.master.gain.value=this.volume;this.master.connect(ctx.destination);
      // Two independently offset noise layers avoid an obvious repeating surf rhythm.
      const buffer=ctx.createBuffer(2,ctx.sampleRate*7,ctx.sampleRate);
      for(let channel=0;channel<2;channel++){
        const data=buffer.getChannelData(channel);let low=0;
        for(let i=0;i<data.length;i++){const white=Math.random()*2-1;low=(low+.035*white)/1.035;data[i]=low*2.2+white*.22;}
      }
      this.noise=buffer;this.surf=ctx.createGain();this.surf.gain.value=.18;
      this.surfFilter=ctx.createBiquadFilter();this.surfFilter.type='lowpass';this.surfFilter.frequency.value=1100;this.surfFilter.Q.value=.35;
      this.surfFilter.connect(this.surf);this.surf.connect(this.master);
      for(let i=0;i<2;i++){const source=ctx.createBufferSource();source.buffer=buffer;source.loop=true;source.playbackRate.value=i?1.037:.973;source.connect(this.surfFilter);source.start(0,i*2.37);}
    }
    await this.context.resume();
    if(this.disposed)return;
    this.active=true;this.master!.gain.setTargetAtTime(this.volume,this.context.currentTime,.08);
  }

  mute(){this.active=false;void this.context?.suspend().catch(()=>{});}
  setVolume(volume: number){this.volume=Math.max(0,Math.min(1,volume));if(this.context&&this.master)this.master.gain.setTargetAtTime(this.volume,this.context.currentTime,.06);}
  visibility(hidden: boolean){if(!this.context||!this.active)return;void(hidden?this.context.suspend():this.context.resume()).catch(()=>{});}

  update(sailing: boolean){
    const ctx=this.context;if(!this.active||!ctx||ctx.state!=='running')return;
    const t=ctx.currentTime;
    this.surf?.gain.setTargetAtTime(.15+Math.sin(t*.31)*.035+Math.sin(t*.13+.8)*.018,t,.25);
    this.surfFilter?.frequency.setTargetAtTime(950+Math.sin(t*.24)*260,t,.3);
    if(sailing&&t>=this.nextStroke){this.nextStroke=t+.95+Math.random()*.17;this.stroke();}
    if(!sailing)this.nextStroke=Math.max(this.nextStroke,t+.1);
  }

  private noiseNote(at: number,duration: number,frequency: number,amount: number,pan=0){
    const ctx=this.context;if(!ctx||!this.noise||!this.master)return;
    const source=ctx.createBufferSource();source.buffer=this.noise;
    const filter=ctx.createBiquadFilter();filter.type='bandpass';filter.frequency.value=frequency;filter.Q.value=.65;
    const gain=ctx.createGain();gain.gain.setValueAtTime(.0001,at);gain.gain.exponentialRampToValueAtTime(amount,at+.035);gain.gain.exponentialRampToValueAtTime(.0001,at+duration);
    const panner=ctx.createStereoPanner();panner.pan.value=pan;
    source.connect(filter);filter.connect(gain);gain.connect(panner);panner.connect(this.master);
    source.start(at,Math.random()*4,duration);source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();panner.disconnect();};
  }

  private tone(at: number,duration: number,from: number,to: number,amount: number,pan=0,type: OscillatorType='sine'){
    const ctx=this.context;if(!ctx||!this.master)return;
    const oscillator=ctx.createOscillator(),gain=ctx.createGain(),panner=ctx.createStereoPanner();oscillator.type=type;
    oscillator.frequency.setValueAtTime(from,at);oscillator.frequency.exponentialRampToValueAtTime(Math.max(20,to),at+duration*.75);
    gain.gain.setValueAtTime(.0001,at);gain.gain.exponentialRampToValueAtTime(amount,at+.018);gain.gain.exponentialRampToValueAtTime(.0001,at+duration);
    panner.pan.value=pan;oscillator.connect(gain);gain.connect(panner);panner.connect(this.master);oscillator.start(at);oscillator.stop(at+duration);
    oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();panner.disconnect();};
  }

  private stroke(){
    const ctx=this.context;if(!ctx)return;const t=ctx.currentTime,pan=Math.sin(t*1.8)*.45;
    this.noiseNote(t,.65,720,.21,pan);this.noiseNote(t+.16,.35,1750,.055,-pan);
    this.tone(t,.28,125,91,.012,pan); // Low wooden oar creak, without animating the hull.
  }

  gull(pan: number){
    const ctx=this.context;if(!this.active||!ctx||ctx.state!=='running')return;
    const t=ctx.currentTime,voice=780+Math.random()*140;
    for(let i=0;i<2;i++){
      const at=t+i*.28;this.tone(at,.38,voice,voice*.69,.035,pan,'triangle');
      this.tone(at+.035,.27,voice*1.97,voice*1.46,.009,pan);this.noiseNote(at,.26,2300,.045,pan);
    }
  }

  tap(island=false){
    const ctx=this.context;if(!this.active||!ctx||ctx.state!=='running'||ctx.currentTime-this.lastTap<.07)return;
    const t=ctx.currentTime;this.lastTap=t;
    this.tone(t,.12,island?530:390,island?460:330,.055);
    this.noiseNote(t,.075,1100,.05);
    if(island)this.tone(t+.045,.16,795,730,.025);
  }

  dispose(){
    if(this.disposed)return;this.disposed=true;this.active=false;
    const ctx=this.context;if(!ctx)return;
    // Let a docking click finish while fading the ocean out during the scene change.
    this.master?.gain.setTargetAtTime(0,ctx.currentTime,.055);
    window.setTimeout(()=>{void ctx.close().catch(()=>{});},220);
  }
}
