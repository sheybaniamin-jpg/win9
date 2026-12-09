import { addStats, emptyStats } from './stats.js';
import { clamp } from './random.js';
export const userTeam = game => game.teams.find(t=>t.id===game.userTeamId);
export const getTeam = (game,id) => game.teams.find(t=>t.id===id);
export const getPlayer = (game,id) => game.players.find(p=>p.id===id);
export const careerHistory = game => game.careerResults || game.results.filter(r=>[r.homeId,r.awayId].includes(game.userTeamId));
export const ranks = game => [...game.teams].sort((a,b)=>b.elo-a.elo);
export function ledger(game,amount,category,description) {
  const team=userTeam(game); team.balance=Math.round(team.balance+amount);
  game.ledger.unshift({id:`tx-${game.sequence++}`,day:game.day,amount:Math.round(amount),category,description,balance:team.balance});
  game.ledger=game.ledger.slice(0,1000);
}
export function news(game,title,body,category='Organization',teamId=null) {
  game.news.unshift({id:`news-${game.sequence++}`,day:game.day,title,body,category,teamId,read:false});
  game.news=game.news.slice(0,180);
}
export function applyMatchResult(game,result,competitionName='Exhibition') {
  const home=getTeam(game,result.homeId),away=getTeam(game,result.awayId);
  const winHome=result.winnerId===home.id;
  const expected=1/(1+10**((away.elo-home.elo)/400));
  const delta=28*((winHome?1:0)-expected);
  home.elo+=delta;away.elo-=delta;
  for(const [team,won] of [[home,winHome],[away,!winHome]]) {
    team.form.push(won?'W':'L');team.form=team.form.slice(-8);
    team.wins+=Number(won);team.losses+=Number(!won);
    team.reputation=clamp(team.reputation+(won?.5:-.15),1,99);
    for(const id of team.lineup) {
      const p=getPlayer(game,id);p.form=clamp(p.form+(won?2:-2),30,99);p.morale=clamp(p.morale+(won?3:-2),20,99);p.fatigue=clamp(p.fatigue+4,0,100);p.experience=clamp(p.experience+.4,0,100);p.confidence=clamp(p.confidence+(won?3:-2),20,99);
    }
  }
  for(const [id,s] of Object.entries(result.stats||{})) {const p=getPlayer(game,id);if(p) addStats(p.stats??(p.stats=emptyStats(id)),s);}
  const own=[home.id,away.id].includes(game.userTeamId);
  const record={id:result.id,day:game.day,homeId:home.id,awayId:away.id,score:result.score,winnerId:result.winnerId,bestOf:result.bestOf,competition:competitionName,mapScores:result.maps?.map(m=>m.score)||result.mapScores||[],mvp:result.mvp};
  game.results.unshift(record);game.results=game.results.slice(0,500);
  if(own) {
    (game.careerResults??=[]).unshift(record);
    const winner=getTeam(game,result.winnerId);
    news(game,`${winner.name} take the series ${Math.max(...result.score)}–${Math.min(...result.score)}`,`${home.name} and ${away.name} met in ${competitionName}. ${winner.name} secured the win. ${getPlayer(game,result.mvp)?.handle||'The team'} earned the highest player rating.`,'Results',winner.id);
    if(result.winnerId===game.userTeamId) {
      for(const deal of result.sponsorSnapshot||game.sponsors) if(deal.expires>game.day) ledger(game,deal.winBonus,'Sponsorship',`${deal.name} — match win bonus`);
    }
    const key=[home.id,away.id].sort().join(':');game.rivalries[key]=(game.rivalries[key]||0)+1;
    if(game.rivalries[key]===3) news(game,'A rivalry is taking shape',`Three meetings between ${home.name} and ${away.name}. Neither side is forgetting these results.`,'Rivalry');
  }
  return record;
}
export function nextFixture(game) {
  return game.competitions.flatMap(c=>c.matches.map(m=>({...m,competitionId:c.id,competitionName:c.name}))).filter(m=>m.status==='scheduled'&&(m.homeId===game.userTeamId||m.awayId===game.userTeamId)).sort((a,b)=>a.day-b.day)[0];
}
export function allFixtures(game) {
  return game.competitions.flatMap(c=>c.matches.map(m=>({...m,competitionId:c.id,competitionName:c.name}))).sort((a,b)=>a.day-b.day);
}
