// Small original synthesized effects. Audio is opt-in and only unlocked by a
// user gesture; it is not part of the deterministic simulation state.
export class MatchAudio {
  constructor(settings){this.settings=settings;this.context=null;this.last=0;}
  unlock(){if(!this.settings.sound)return;try{this.context??=new (window.AudioContext||window.webkitAudioContext)();if(this.context.state==='suspended')this.context.resume().catch(()=>{});}catch{/* Audio is optional. */}}
  play(type,weapon='') {
    const ctx=this.context;if(!ctx||!this.settings.sound||ctx.state!=='running')return;
    if(type==='shot') {
      if(ctx.currentTime-this.last<.055)return;this.last=ctx.currentTime;
      const duration=weapon==='AWP'?.18:.075,buffer=ctx.createBuffer(1,Math.floor(ctx.sampleRate*duration),ctx.sampleRate),data=buffer.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*Math.exp(-i/data.length*8);
      const source=ctx.createBufferSource(),gain=ctx.createGain(),filter=ctx.createBiquadFilter();source.buffer=buffer;filter.type='lowpass';filter.frequency.value=weapon==='AWP'?500:1500;gain.gain.value=this.settings.volume*.2;source.connect(filter);filter.connect(gain);gain.connect(ctx.destination);source.start();source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();};
    } else if(['bomb_planted','bomb_defused','round_end','bomb_exploded','kill'].includes(type)) {
      const osc=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime;
      osc.type='sine';osc.frequency.setValueAtTime(type==='kill'?720:type==='bomb_planted'?420:280,t);osc.frequency.exponentialRampToValueAtTime(140,t+.12);
      gain.gain.setValueAtTime(this.settings.volume*.1,t);gain.gain.exponentialRampToValueAtTime(.001,t+.16);osc.connect(gain);gain.connect(ctx.destination);osc.start();osc.stop(t+.17);osc.onended=()=>{osc.disconnect();gain.disconnect();};
    }
  }
  dispose(){this.context?.close();this.context=null;}
}
