import { Random } from './random.js';
import { getTeam, ledger, news } from './services.js';

export const FORMATS = { single:'Single elimination', double:'Double elimination', league:'Round robin', swiss:'Swiss system', groups:'Groups + playoffs', qualifier:'Qualifier' };
const standing = id => ({id,wins:0,losses:0,points:0,mapDiff:0,played:0});
export const table = (c, ids=c.teamIds) => ids.map(id=>c.standings[id]||standing(id)).sort((a,b)=>b.points-a.points||b.mapDiff-a.mapDiff||a.id.localeCompare(b.id));
function fixture(c,a,b,day,round,stage) {
  return {id:`${c.id}-m${c.matches.length+1}`,homeId:a,awayId:b,day,round,stage,bestOf:stage==='Grand final'&&c.tier===1?5:c.bestOf,status:'scheduled',score:null,winnerId:null};
}
function addPairs(c,ids,day,round,stage) {
  const created=[];
  for(let i=0;i<ids.length-1;i+=2) {const m=fixture(c,ids[i],ids[i+1],day,round,stage);c.matches.push(m);created.push(m);}
  return created;
}
function roundRobin(c,ids,offset=0,group='League') {
  let rotating=[...ids];if(rotating.length%2)rotating.push(null);
  for(let r=0;r<rotating.length-1;r++) {
    for(let i=0;i<rotating.length/2;i++) {
      const a=rotating[i],b=rotating[rotating.length-1-i];
      if(a&&b)c.matches.push(fixture(c,a,b,c.startDay+offset+r*2,r+1,group));
    }
    rotating=[rotating[0],rotating.at(-1),...rotating.slice(1,-1)];
  }
}
export function startCompetition(c,day=c.startDay) {
  c.status='active';c.matches=[];c.standings=Object.fromEntries(c.teamIds.map(id=>[id,standing(id)]));c.round=1;c.phase='initial';
  if(c.format==='league') roundRobin(c,c.teamIds);
  else if(c.format==='groups') {
    const half=Math.ceil(c.teamIds.length/2);c.groups=[c.teamIds.slice(0,half),c.teamIds.slice(half)];
    roundRobin(c,c.groups[0],0,'Group A');roundRobin(c,c.groups[1],0,'Group B');
  } else addPairs(c,c.teamIds,Math.max(day,c.startDay),1,c.format==='swiss'?'Swiss round 1':c.format==='double'?'Upper / lower bracket':'Quarter-final');
  return c;
}
export function createCompetition(config,teamIds,registration=false) {
  const c={...config,teamIds:[...teamIds],matches:[],standings:{},status:registration?'registration':'scheduled',round:0,phase:'initial',championId:null,prizesPaid:false,seed:config.seed||120,maxTeams:config.maxTeams||8};
  if(!registration) startCompetition(c);
  return c;
}
function finish(game,c,winnerId) {
  c.status='completed';c.championId=winnerId;c.endDay=game.day;
  const ordered=table(c).map(x=>x.id).filter(id=>id!==winnerId);ordered.unshift(winnerId);
  const final=c.matches.findLast(m=>m.stage==='Grand final');
  if(final) {const runner=final.homeId===winnerId?final.awayId:final.homeId;ordered.splice(ordered.indexOf(runner),1);ordered.splice(1,0,runner);}
  c.placements=ordered;
  if(!c.prizesPaid) {
    [.5,.25,.15,.1].forEach((share,i)=>{
      const team=getTeam(game,ordered[i]);if(!team)return;
      const money=Math.floor(c.prize*share);team.points+=c.prize>0?Math.max(10,Math.round((5-i)*c.prize/10000)):0;
      if(money>0){if(team.id===game.userTeamId) ledger(game,money,'Prize money',`${c.name} — place ${i+1}`);else team.balance+=money;}
    });c.prizesPaid=true;
  }
  news(game,`${getTeam(game,winnerId).name} lift the ${c.name} trophy`,`${c.teamIds.length} organizations competed. The champions collect €${Math.floor(c.prize*.5).toLocaleString('en')} and valuable qualification points.`,'Tournaments',winnerId);
}
export function recordTournamentResult(game,c,match,result) {
  if(match.status==='completed')return;
  match.status='completed';match.score=[...result.score];match.winnerId=result.winnerId;match.resultId=result.id;
  const loser=result.winnerId===match.homeId?match.awayId:match.homeId;
  const w=c.standings[result.winnerId]??(c.standings[result.winnerId]=standing(result.winnerId));
  const l=c.standings[loser]??(c.standings[loser]=standing(loser));
  w.wins++;w.points+=3;w.played++;l.losses++;l.played++;
  const diff=Math.abs(result.score[0]-result.score[1]);w.mapDiff+=diff;l.mapDiff-=diff;
  progressCompetition(game,c);
}
export function progressCompetition(game,c) {
  if(c.status==='completed'||c.matches.some(m=>m.status!=='completed'))return;
  const day=Math.max(game.day+2,c.startDay+2);
  if(c.format==='league') {finish(game,c,table(c)[0].id);return;}
  if(c.format==='groups'&&c.phase==='initial') {
    const a=table(c,c.groups[0]),b=table(c,c.groups[1]);
    c.phase='playoffs';c.round=Math.max(...c.matches.map(m=>m.round))+1;addPairs(c,[a[0].id,b[1].id,b[0].id,a[1].id],day,c.round,'Semi-final');return;
  }
  if(c.format==='swiss'&&c.phase==='initial') {
    const maxRounds=Math.ceil(Math.log2(c.teamIds.length))+1;
    if(c.round<maxRounds) {
      c.round++;
      const remaining=table(c).map(t=>t.id),pairs=[];
      while(remaining.length>1) {
        const a=remaining.shift();let index=remaining.findIndex(b=>!c.matches.some(m=>m.homeId===a&&m.awayId===b||m.homeId===b&&m.awayId===a));
        if(index<0)index=0;pairs.push(a,remaining.splice(index,1)[0]);
      }
      addPairs(c,pairs,day,c.round,`Swiss round ${c.round}`);return;
    }
    c.phase='playoffs';c.round++;const top=table(c).slice(0,4);addPairs(c,[top[0].id,top[3].id,top[1].id,top[2].id],day,c.round,'Semi-final');return;
  }
  if(c.format==='double') {
    const active=c.teamIds.filter(id=>c.standings[id].losses<2);
    if(active.length===1){finish(game,c,active[0]);return;}
    c.round++;
    const sorted=active.sort((a,b)=>c.standings[a].losses-c.standings[b].losses);
    // A two-life bracket: odd fields receive a rotating bye, never an invented result.
    if(sorted.length%2) {const bye=(c.round-1)%sorted.length;sorted.splice(bye,1);}
    addPairs(c,sorted,day,c.round,active.length===2?'Grand final':'Upper / lower bracket');return;
  }
  const lastRound=Math.max(...c.matches.map(m=>m.round));
  const winners=c.matches.filter(m=>m.round===lastRound).map(m=>m.winnerId);
  if(winners.length===1){finish(game,c,winners[0]);return;}
  c.round++;addPairs(c,winners,day,c.round,winners.length===2?'Grand final':'Semi-final');
}
export function openRegistrations(game) {
  for(const c of game.competitions) {
    if(c.status==='registration'&&c.startDay<=game.day) {
      const rng=new Random(c.seed);const fill=rng.shuffle(game.teams.filter(t=>t.id!==game.userTeamId&&!c.teamIds.includes(t.id))).map(t=>t.id);
      while(c.teamIds.length<c.maxTeams&&fill.length)c.teamIds.push(fill.shift());
      startCompetition(c,game.day);news(game,`${c.name} is underway`,`${c.teamIds.length} teams enter the ${FORMATS[c.format].toLowerCase()} event.`,'Tournaments');
    }
  }
}
