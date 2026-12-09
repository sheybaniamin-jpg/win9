import { clamp } from '../game/random.js';
export function sampleMap(map,time) {
  time=clamp(time,0,map.duration);
  let roundIndex=map.rounds.findIndex((r,i)=>time<r.start+r.duration||i===map.rounds.length-1);
  if(roundIndex<0)roundIndex=0;
  const round=map.rounds[roundIndex],local=time-round.start;
  let lo=0,hi=round.frames.length-1;
  while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(round.frames[mid].t<=local)lo=mid;else hi=mid-1;}
  const a=round.frames[lo],b=round.frames[Math.min(lo+1,round.frames.length-1)]||a;
  if(!a)throw new Error('This archived result does not contain replay frames.');
  const alpha=clamp((local-a.t)/(b.t-a.t||1),0,1);
  const positions=a.p.map((p,i)=>{
    const q=b.p[i],delta=Math.atan2(Math.sin(q[3]-p[3]),Math.cos(q[3]-p[3]));
    return {x:p[0]+(q[0]-p[0])*alpha,z:p[1]+(q[1]-p[1])*alpha,hp:p[2],angle:p[3]+delta*alpha,armor:p[4]};
  });
  const past=[];
  for(let i=0;i<=roundIndex;i++)for(const event of map.rounds[i].events)if(i<roundIndex||event.t<=local)past.push({...event,absolute:map.rounds[i].start+event.t,round:map.rounds[i].number});
  return {time,roundIndex,round,local,positions,bomb:a.bomb,score:local>=round.duration-3?round.scoreAfter:round.scoreBefore,events:past,killfeed:past.filter(e=>e.type==='kill'&&time-e.absolute<12).slice(-5).reverse()};
}
export const clock = time => `${Math.floor(Math.max(0,time)/60).toString().padStart(2,'0')}:${Math.floor(Math.max(0,time)%60).toString().padStart(2,'0')}`;
