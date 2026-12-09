import { MAP } from '../game/map.js';
export function drawTacticalMap(canvas,game) {
  const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  const scale=Math.min(w,h)/66,ox=w/2,oz=h/2;
  const p=(x,z)=>[ox+x*scale,oz+z*scale];
  ctx.fillStyle='#141720';ctx.fillRect(0,0,w,h);
  ctx.strokeStyle='#202530';ctx.lineWidth=1;
  for(let i=-30;i<=30;i+=5) {ctx.beginPath();ctx.moveTo(...p(i,-30));ctx.lineTo(...p(i,30));ctx.moveTo(...p(-30,i));ctx.lineTo(...p(30,i));ctx.stroke();}
  ctx.lineWidth=6*scale;ctx.lineCap='round';ctx.strokeStyle='#252b36';
  for(const [a,b] of MAP.edges) {ctx.beginPath();ctx.moveTo(...p(MAP.nodes[a].x,MAP.nodes[a].z));ctx.lineTo(...p(MAP.nodes[b].x,MAP.nodes[b].z));ctx.stroke();}
  for(const [x,z,bw,bd] of MAP.buildings){ctx.fillStyle='#3b414c';ctx.fillRect(...p(x-bw/2,z-bd/2),bw*scale,bd*scale);ctx.strokeStyle='#59606d';ctx.lineWidth=1;ctx.strokeRect(...p(x-bw/2,z-bd/2),bw*scale,bd*scale);}
  for(const [x,z,bw,bd] of MAP.cover){ctx.fillStyle='#75624d';ctx.fillRect(...p(x-bw/2,z-bd/2),bw*scale,bd*scale);}
  for(const [id,site] of Object.entries(MAP.sites)){
    ctx.fillStyle='#b3875830';ctx.strokeStyle='#b38758';ctx.lineWidth=2;ctx.beginPath();ctx.arc(...p(site.x,site.z),4.7*scale,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.font=`700 ${3.4*scale}px Inter,sans-serif`;ctx.textAlign='center';ctx.fillStyle='#dfb27d';ctx.fillText(id,...p(site.x,site.z+1.2));
  }
  const attack=game?.tactics?.attack||'default';
  const route=['split','fake'].includes(attack)?['t_spawn','t_mid','mid','catwalk','b_entry','b_site']:['t_spawn','t_right','a_main','a_entry','a_site'];
  ctx.setLineDash([6,7]);ctx.lineWidth=2;ctx.strokeStyle='#b495ee';ctx.beginPath();route.forEach((id,i)=>{const n=MAP.nodes[id];ctx[i?'lineTo':'moveTo'](...p(n.x,n.z));});ctx.stroke();ctx.setLineDash([]);
  [['a_site',1],['b_site',2],['ct_mid',3],['a_back',4],['b_back',5]].forEach(([id,index])=>{const n=MAP.nodes[id];ctx.fillStyle='#8ec9f0';ctx.beginPath();ctx.arc(...p(n.x+(index%2?1:-1),n.z),1.2*scale,0,Math.PI*2);ctx.fill();});
  for(const [x,z,text] of [[0,28,'T SPAWN'],[0,-29,'CT SPAWN'],[0,4,'MID'],[-23,2,'B MAIN'],[23,2,'A MAIN']]){ctx.fillStyle='#a1a8b9';ctx.font=`600 ${1.15*scale}px Inter,sans-serif`;ctx.textAlign='center';ctx.fillText(text,...p(x,z));}
}
