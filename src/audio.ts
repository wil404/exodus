import type { Settings } from './store';

export class ShipAudio {
  private context:AudioContext|undefined;
  private ambience:GainNode|undefined;
  private music:GainNode|undefined;
  private settings:Settings|undefined;

  enable(settings:Settings) {
    this.settings=settings;
    if(!this.context) {
      try {
        this.context=new AudioContext();
        this.ambience=this.drone([44,53.8],'sine');
        this.music=this.drone([65.41,98,130.81],'sine');
      } catch { return; }
    }
    void this.context.resume().catch(()=>{});
    this.update(settings);
  }
  update(settings:Settings) {
    this.settings=settings;
    if(!this.context) return;
    this.ambience?.gain.setTargetAtTime(settings.ambience/3200,this.context.currentTime,.25);
    this.music?.gain.setTargetAtTime(settings.music/5200,this.context.currentTime,.25);
  }
  private drone(frequencies:number[],kind:OscillatorType) {
    const ctx=this.context!;
    const gain=ctx.createGain();
    gain.gain.value=0;
    gain.connect(ctx.destination);
    frequencies.forEach((frequency,i)=>{
      const osc=ctx.createOscillator();
      osc.type=kind;
      osc.frequency.value=frequency;
      osc.detune.value=i*1.3;
      osc.connect(gain);
      osc.start();
    });
    return gain;
  }
  cue(kind:'interface'|'message'|'critical'|'success') {
    const ctx=this.context;
    if(!ctx||ctx.state!=='running'||!this.settings) return;
    const sounds={interface:[510],message:[390,570],critical:[235,207,235],success:[330,440,554,660]};
    const volume=(kind==='interface'?this.settings.interface:this.settings.alerts)/2200;
    sounds[kind].forEach((frequency,i)=>{
      const now=ctx.currentTime+i*.095;
      const osc=ctx.createOscillator();
      const gain=ctx.createGain();
      osc.frequency.value=frequency;
      gain.gain.setValueAtTime(0,now);
      gain.gain.linearRampToValueAtTime(volume,now+.017);
      gain.gain.exponentialRampToValueAtTime(.00001,now+.18);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now+.19);
    });
  }
}
export const audio=new ShipAudio();
