import { Random, clamp, average, hash } from './random.js';
import { TRAINING, FACILITIES, SPONSORS } from './constants.js';
import { overall } from './stats.js';
import { simulateSeries, quickSeries } from './match-engine.js';
import { userTeam, getTeam, getPlayer, ledger, news, nextFixture, applyMatchResult } from './services.js';
import { openRegistrations, recordTournamentResult, createCompetition } from './tournaments.js';

const requireFunds=(game,cost)=>{if(userTeam(game).balance<cost)throw new Error('Not enough available funds for this decision.');};
const assertFree=(game)=>{if(game.pendingMatch)throw new Error('Finish the current match before changing the roster or advancing time.');};
const ownPlayers=game=>game.players.filter(p=>p.teamId===game.userTeamId);
export function weeklyPayroll(game) {return ownPlayers(game).reduce((s,p)=>s+p.salary,0)+game.staff.reduce((s,p)=>s+p.salary,0);}

export function signPlayer(game,id,offer,years=1) {
  assertFree(game);const p=getPlayer(game,id),team=userTeam(game);
  if(!p||p.teamId===team.id)throw new Error('This player is already in your organization.');
  if(team.roster.length>=10)throw new Error('The first-team roster is full (10 players).');
  const salary=Number(offer),duration=Number(years);
  if(!Number.isFinite(salary)||salary<250||![1,2,3].includes(duration))throw new Error('Choose a valid weekly salary and contract duration.');
  const demanded=Math.round(p.salary*(p.teamId?1.15:1));
  if(salary<demanded)throw new Error(`${p.handle} rejected the offer. Their agent asks for at least €${demanded.toLocaleString('en')} per week.`);
  const old=p.teamId?getTeam(game,p.teamId):null;
  if(old&&old.roster.length<=5&&old.academy.length===0)throw new Error('The organization cannot release a starter without a replacement.');
  const fee=old?p.value:salary*2;requireFunds(game,fee);
  if(old) {
    old.balance+=fee;old.roster=old.roster.filter(x=>x!==id);old.academy=old.academy.filter(x=>x!==id);
    if(old.lineup.includes(id)) {
      const replacement=old.roster.find(x=>!old.lineup.includes(x))||old.academy.shift();
      if(!old.roster.includes(replacement))old.roster.push(replacement);
      const rp=getPlayer(game,replacement);rp.academy=false;old.lineup[old.lineup.indexOf(id)]=replacement;
    }
  }
  ledger(game,-fee,'Transfers',`${old?'Transfer fee':'Signing bonus'} — ${p.handle}`);
  p.history.push({day:game.day,from:old?.name||'Free agent',to:team.name,fee});
  Object.assign(p,{teamId:team.id,academy:false,salary,contractUntil:game.day+365*duration,known:true,morale:88});team.roster.push(id);
  news(game,`${p.handle} signs for ${team.name}`,`${p.name} joins on a ${duration}-year contract at €${salary.toLocaleString('en')} per week. ${old?`A €${fee.toLocaleString('en')} fee goes to ${old.name}.`:'The free agent arrives for a two-week signing bonus.'}`,'Transfers',team.id);
  return p;
}
export function renewContract(game,id,salary,years) {
  assertFree(game);const p=getPlayer(game,id);
  if(p?.teamId!==game.userTeamId)throw new Error('This player is not in your organization.');
  salary=Number(salary);years=Number(years);
  if(!Number.isFinite(salary)||salary<p.salary||![1,2,3].includes(years))throw new Error('A renewal must at least match the current salary, for 1–3 years.');
  requireFunds(game,salary);ledger(game,-salary,'Contracts',`${p.handle} — renewal bonus`);p.salary=salary;p.contractUntil=game.day+365*years;p.morale=clamp(p.morale+5,0,99);
  news(game,`${p.handle} commits to the project`,`${years} more years with ${userTeam(game).name}, at €${salary.toLocaleString('en')} per week.`,'Contracts');
}
export function releasePlayer(game,id) {
  assertFree(game);const p=getPlayer(game,id),team=userTeam(game);
  if(p?.teamId!==team.id)throw new Error('This player is not in your organization.');
  if(team.lineup.includes(id))throw new Error('Move this player out of the starting five before releasing them.');
  const severance=p.salary*4;requireFunds(game,severance);ledger(game,-severance,'Contracts',`${p.handle} — four-week severance`);
  team.roster=team.roster.filter(x=>x!==id);team.academy=team.academy.filter(x=>x!==id);p.history.push({day:game.day,from:team.name,to:'Free agent',fee:0});p.teamId=null;p.academy=false;
  news(game,`${p.handle} leaves ${team.name}`,'The organization paid four weeks of severance. The player is now available as a free agent.','Transfers');
}
export function setLineup(game,incoming,outgoing) {
  assertFree(game);const team=userTeam(game),p=getPlayer(game,incoming);
  if(!team.roster.includes(incoming)||!team.lineup.includes(outgoing)||team.lineup.includes(incoming))throw new Error('Select a bench player and a current starter.');
  if(p.unavailableUntil>game.day)throw new Error('This player is temporarily unavailable.');
  team.lineup[team.lineup.indexOf(outgoing)]=incoming;
}
export function promotePlayer(game,id) {
  assertFree(game);const team=userTeam(game),p=getPlayer(game,id);
  if(p?.teamId!==team.id)throw new Error('This player is not in your organization.');
  if(p.academy){if(team.roster.length>=10)throw new Error('The first-team roster is full.');team.academy=team.academy.filter(x=>x!==id);team.roster.push(id);p.academy=false;}
  else {if(team.lineup.includes(id))throw new Error('Bench this player before assigning them to the academy.');team.roster=team.roster.filter(x=>x!==id);team.academy.push(id);p.academy=true;}
  news(game,`${p.handle} moves to the ${p.academy?'academy':'first team'}`,`The organization has updated its development pathway for ${p.name}.`,'Roster');
}
export function hireStaff(game,id) {
  const person=game.staffMarket.find(p=>p.id===id);if(!person)throw new Error('This staff member is no longer available.');
  if(game.staff.some(p=>p.role===person.role))throw new Error(`Release your current ${person.role.toLowerCase()} first. One specialist per role.`);
  requireFunds(game,person.salary*2);ledger(game,-person.salary*2,'Staff',`${person.name} — signing bonus`);game.staff.push(person);game.staffMarket=game.staffMarket.filter(p=>p.id!==id);
  userTeam(game).coach=game.staff.find(p=>p.role==='Coach')?.rating||50;
  news(game,`${person.name} joins the backroom team`,`${person.role}, rating ${person.rating}. Weekly salary: €${person.salary.toLocaleString('en')}.`,'Staff');
}
export function fireStaff(game,id) {
  const p=game.staff.find(p=>p.id===id);if(!p)throw new Error('Staff member not found.');requireFunds(game,p.salary*4);
  ledger(game,-p.salary*4,'Staff',`${p.name} — severance`);game.staff=game.staff.filter(s=>s.id!==id);game.staffMarket.push(p);userTeam(game).coach=game.staff.find(p=>p.role==='Coach')?.rating||50;
}
export function upgradeFacility(game,id) {
  const def=FACILITIES.find(f=>f.id===id),level=game.facilities[id];if(!def||level>=5)throw new Error('This facility is already at its maximum level.');
  const cost=def.baseCost*level**2;requireFunds(game,cost);ledger(game,-cost,'Facilities',`${def.name} — level ${level+1}`);game.facilities[id]++;
  news(game,`${def.name} upgraded to level ${level+1}`,def.description,'Facilities');
}
export function signSponsor(game,id) {
  const def=SPONSORS.find(s=>s.id===id);if(!def)throw new Error('Sponsor not found.');
  if(game.sponsors.some(s=>s.id===id&&s.expires>game.day))throw new Error('This sponsorship is already active.');
  if(game.sponsors.filter(s=>s.expires>game.day).length>=3)throw new Error('All three sponsorship slots are occupied.');
  if(userTeam(game).reputation<def.reputation)throw new Error(`Reach ${def.reputation} reputation to unlock this partner.`);
  game.sponsors=game.sponsors.filter(s=>s.id!==id);game.sponsors.push({...def,expires:game.day+def.duration});ledger(game,def.bonus,'Sponsorship',`${def.name} — signing bonus`);
  news(game,`${def.name} partner with ${userTeam(game).name}`,`A ${def.duration}-day agreement worth €${def.weekly.toLocaleString('en')} per week, plus match win bonuses.`,'Finance');
}
export function startScouting(game,region) {
  if(!['Europe','Americas','Asia-Pacific','MENA','CIS'].includes(region))throw new Error('Select a scouting region.');
  if(game.scouting.some(s=>s.region===region))throw new Error('A scout is already working in this region.');
  const scout=game.staff.find(p=>p.role==='Scout'),cost=scout?1500:3000;requireFunds(game,cost);ledger(game,-cost,'Scouting',`${region} scouting assignment`);
  const days=Math.max(2,7-Math.floor((scout?.rating||30)/25)-Math.floor(game.facilities.analysis/2));
  game.scouting.push({id:`scout-${game.sequence++}`,region,started:game.day,ends:game.day+days});
}
export function registerCompetition(game,id) {
  const c=game.competitions.find(c=>c.id===id),team=userTeam(game);
  if(!c||c.status!=='registration')throw new Error('Registration is closed.');
  if(c.teamIds.includes(team.id))throw new Error('You are already registered.');
  if(c.teamIds.length>=c.maxTeams)throw new Error('The event is full.');
  if(team.reputation<c.requiredRep)throw new Error(`This event requires ${c.requiredRep} organization reputation.`);
  requireFunds(game,c.entryFee);if(c.entryFee)ledger(game,-c.entryFee,'Entry fees',c.name);c.teamIds.push(team.id);
  news(game,`${team.name} enter ${c.name}`,`Registration confirmed. The ${c.format} event starts in ${c.startDay-game.day} days.`,'Tournaments');
}
export function setTraining(game,focus,intensity) {
  if(!TRAINING.some(t=>t.id===focus)||!['light','balanced','intensive'].includes(intensity))throw new Error('Select a valid training program.');
  game.training={focus,intensity};
}
export function setTactics(game,values) {
  assertFree(game);
  if(!['default','rush-a','split','fake','slow'].includes(values.attack)||!['balanced','aggressive','retake'].includes(values.defense)||!['balanced','force','conserve'].includes(values.economy))throw new Error('Choose a valid tactical approach.');
  game.tactics={attack:values.attack,defense:values.defense,economy:values.economy,aggression:clamp(Number(values.aggression)||50,0,100)};
}
export function editOrganization(game,values) {
  const team=userTeam(game);const name=String(values.name||'').trim().slice(0,35),tag=String(values.tag||'').trim().toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,4);
  if(/[<>\u0000-\u001f]/.test(name))throw new Error('Use plain text for the organization name.');
  if(name.length<3||tag.length<2)throw new Error('Use an organization name of at least 3 characters and a tag of 2–4 letters.');
  if(!/^#[\da-f]{6}$/i.test(values.color))throw new Error('Select a valid brand color.');
  Object.assign(team,{name,tag,color:values.color,motto:String(values.motto||'').replace(/[<>\u0000-\u001f]/g,'').slice(0,90),crest:clamp(Number(values.crest)||0,0,5)});
}
function train(game,rng) {
  const focus=TRAINING.find(t=>t.id===game.training.focus),intensity={light:.65,balanced:1,intensive:1.6}[game.training.intensity];
  const coach=game.staff.find(s=>s.role==='Coach')?.rating||40;
  const performance=game.staff.find(s=>s.role==='Performance coach')?.rating||0;
  for(const p of ownPlayers(game)) {
    const growth=(p.age<22?1.4:p.age>29?.55:1)*(p.academy?1+game.facilities.academy*.18:1);
    const amount=.065*intensity*growth*(1+coach/200)*(1+game.facilities.training*.12)*(1-p.fatigue/160);
    if(overall(p)<p.potential)for(const key of focus.attributes)p.attributes[key]=Math.min(Math.max(p.attributes[key],p.potential+5),99,p.attributes[key]+amount);
    if(focus.id==='maps')p.mapKnowledge.observatory=Math.min(100,p.mapKnowledge.observatory+.25*intensity);
    p.fatigue=clamp(p.fatigue+(focus.id==='recovery'?-9:intensity*2.4)-game.facilities.recovery*.65-performance/150,0,100);
    p.morale=clamp(p.morale+(focus.id==='recovery'?1.2:.15)+game.facilities.recovery*.025-Math.max(0,p.fatigue-70)/100,20,99);
    if((p.unavailableUntil||0)<=game.day&&rng.chance(p.fatigue>85?.018:.0004)) {p.unavailableUntil=game.day+rng.int(2,4);news(game,`${p.handle} needs time off`,`The performance team recommend rest until day ${p.unavailableUntil}. A lineup change may be needed.`,'Availability');}
  }
}
function aiManagement(game,rng) {
  const orgs=rng.shuffle(game.teams.filter(t=>t.id!==game.userTeamId)).slice(0,5);
  for(const team of orgs) {
    const candidates=game.players.filter(p=>p.teamId===null&&p.salary*10<team.balance);
    const worst=team.lineup.map(id=>getPlayer(game,id)).sort((a,b)=>overall(a)-overall(b))[0];
    const best=candidates.sort((a,b)=>overall(b)-overall(a))[0];
    if(best&&overall(best)>overall(worst)+2&&team.balance>best.salary*16) {
      team.balance-=best.salary*2;best.teamId=team.id;best.contractUntil=game.day+365;best.academy=false;
      team.lineup[team.lineup.indexOf(worst.id)]=best.id;team.roster=team.roster.filter(id=>id!==worst.id);team.roster.push(best.id);worst.teamId=null;
      best.history.push({day:game.day,from:'Free agent',to:team.name,fee:best.salary*2});
      news(game,`${team.name} bring in ${best.handle}`,`${best.name} replaces ${worst.handle} after a roster review. A ${overall(best)}-rated ${best.role.toLowerCase()} joins the project.`,'Transfers',team.id);
    }
    const prospect=team.academy.map(id=>getPlayer(game,id)).sort((a,b)=>overall(b)-overall(a))[0];
    if(prospect&&overall(prospect)>overall(worst)+1&&worst.teamId===team.id) {
      team.academy=team.academy.filter(id=>id!==prospect.id);team.academy.push(worst.id);team.roster=team.roster.filter(id=>id!==worst.id);team.roster.push(prospect.id);team.lineup[team.lineup.indexOf(worst.id)]=prospect.id;prospect.academy=false;worst.academy=true;
      news(game,`${team.name} promote ${prospect.handle}`,'The academy graduate earns a starting position following strong development.','Roster',team.id);
    }
    if(team.losses>team.wins&&team.balance>100000&&rng.chance(.35)){team.coach=clamp(team.coach+3,40,95);team.balance-=12000;news(game,`${team.name} invest in coaching`,`A new coaching agreement raises the staff rating to ${team.coach}.`,'Staff',team.id);}
  }
}
function renewCalendar(game) {
  if(game.day%42!==0)return;
  const template=game.competitions.filter(c=>!c.id.includes('-cycle')).slice(0,6);
  for(const original of template) {
    const c={...original,id:`${original.id}-cycle${game.day}`,startDay:game.day+7+(original.startDay%21),seed:original.seed+game.day};
    const teams=game.teams.filter(t=>t.id!==game.userTeamId&&t.reputation>=c.requiredRep).slice(0,7).map(t=>t.id);
    game.competitions.push(createCompetition(c,teams,true));
  }
  // Completed brackets remain in the career permanently; only replay frames
  // and the global rolling match feed have retention limits.
  news(game,'The next competitive circuit opens','New events are accepting registrations. Check the tournament calendar to plan your next campaign.','Tournaments');
}
export function advanceDay(game) {
  assertFree(game);const due=nextFixture(game);
  if(due&&due.day<=game.day)return {blocked:true,fixture:due};
  game.day++;game.totalDays++;
  const rng=new Random(game.randomSeed),team=userTeam(game);
  const salary=Math.round(weeklyPayroll(game)/7),upkeep=Object.values(game.facilities).reduce((a,b)=>a+b,0)*28;
  ledger(game,-salary,'Salaries','Daily player & staff payroll');ledger(game,-upkeep,'Operations','Facility operating costs');
  ledger(game,Math.round(team.reputation*(9+rng.next()*3)),'Merchandise','Daily merchandise sales');
  if(game.day%7===0)for(const sponsor of game.sponsors.filter(s=>s.expires>game.day))ledger(game,sponsor.weekly,'Sponsorship',`${sponsor.name} — weekly payment`);
  for(const sponsor of game.sponsors.filter(s=>s.expires===game.day))news(game,`${sponsor.name} agreement expires`,'The sponsorship slot is available again. Negotiate a new partner in Sponsors.','Finance');
  train(game,rng);
  for(const p of game.players.filter(p=>p.teamId!==game.userTeamId)) {
    if(overall(p)<p.potential){const key=rng.pick(Object.keys(p.attributes));p.attributes[key]=Math.min(98,p.attributes[key]+(p.age<22?.11:.04));}
    p.fatigue=Math.max(0,p.fatigue-2);
  }
  for(const assignment of game.scouting.filter(s=>s.ends<=game.day)) {
    const candidates=rng.shuffle(game.players.filter(p=>p.region===assignment.region&&p.teamId!==game.userTeamId)).sort((a,b)=>Number(a.age>23)-Number(b.age>23)).slice(0,8);
    for(const p of candidates)game.reports[p.id]={day:game.day,potential:p.potential,region:assignment.region};
    news(game,`${assignment.region} scouting report delivered`,`${candidates.length} player profiles updated with verified potential. Review the reports in Scouting.`,'Scouting');
  }
  game.scouting=game.scouting.filter(s=>s.ends>game.day);
  for(const p of ownPlayers(game)) {
    if(p.contractUntil===game.day+30)news(game,`${p.handle} enters the final month`,'Thirty days remain on this contract. Open the player profile to negotiate a renewal.','Contracts');
    if(p.contractUntil<=game.day) {
      if(team.lineup.includes(p.id)){p.contractUntil=game.day+7;p.salary=Math.round(p.salary*1.1);news(game,`Emergency extension for ${p.handle}`,'To protect the starting five, a seven-day extension was agreed at a 10% higher salary. Negotiate a long-term deal.','Contracts');}
      else {team.roster=team.roster.filter(id=>id!==p.id);team.academy=team.academy.filter(id=>id!==p.id);p.teamId=null;p.academy=false;news(game,`${p.handle} becomes a free agent`,'The player has left after their contract expired.','Transfers');}
    }
  }
  openRegistrations(game);
  for(const c of game.competitions.filter(c=>c.status==='active')) {
    const matches=c.matches.filter(m=>m.status==='scheduled'&&m.day<=game.day&&m.homeId!==team.id&&m.awayId!==team.id);
    for(const match of matches) {
      const home=getTeam(game,match.homeId),away=getTeam(game,match.awayId);
      const result=quickSeries({home,away,players:game.players,seed:rng.int(1,2147483646),bestOf:match.bestOf});
      applyMatchResult(game,result,c.name);recordTournamentResult(game,c,match,result);
    }
  }
  // International scrims keep rankings moving outside the user's tournaments.
  if(game.day%2===0) {
    const [home,away]=rng.shuffle(game.teams.filter(t=>t.id!==team.id)).slice(0,2);
    const result=quickSeries({home,away,players:game.players,seed:rng.int(1,2147483646),bestOf:1});applyMatchResult(game,result,'International scrim circuit');
  }
  if(game.day%7===0) {
    for(const p of game.players)p.value=Math.round(Math.max(3000,(overall(p)-43)**3*2.25)*(p.age<23?1.25:1)/500)*500;
    aiManagement(game,rng);
    for(const ai of game.teams.filter(t=>t.id!==team.id))ai.balance=Math.max(20000,ai.balance+ai.reputation*900-ai.roster.reduce((s,id)=>s+getPlayer(game,id).salary,0));
  }
  const season=new Date(Date.parse(game.startDate)+game.day*86400000).getUTCFullYear();
  if(season!==game.season) {
    game.season=season;game.milestones.push({day:game.day,title:`Season ${season} begins`});
    for(const t of game.teams){t.points=0;t.wins=0;t.losses=0;}
    for(const p of game.players)p.age++;
    news(game,`Welcome to the ${season} season`,'Seasonal standings have reset. Player development, finances, contracts and career statistics carry forward.','Season');
  }
  renewCalendar(game);
  if(team.balance<0&&game.day%7===0){team.reputation=clamp(team.reputation-2,1,99);news(game,'The board flags a cash-flow problem','A negative balance is damaging the organization’s reputation. Reduce payroll or secure a sponsor.','Finance');}
  game.randomSeed=rng.seed>>>0;
  return {blocked:false,fixture:nextFixture(game)};
}
export function startMatch(game,fixtureId=null) {
  if(game.pendingMatch)return game.pendingMatch;
  let found;
  for(const c of game.competitions) {const m=c.matches.find(m=>m.id===(fixtureId||nextFixture(game)?.id));if(m)found={c,m};}
  if(!found||found.m.status!=='scheduled')throw new Error('No scheduled fixture is ready. Register for a competition first.');
  const {c,m}=found;if(m.day>game.day)throw new Error('Advance to match day before entering the server.');
  const home=getTeam(game,m.homeId),away=getTeam(game,m.awayId);
  for(const id of userTeam(game).lineup)if(getPlayer(game,id).unavailableUntil>game.day)throw new Error(`${getPlayer(game,id).handle} is unavailable. Replace them in First Team before playing.`);
  const analyst=game.staff.find(s=>s.role==='Analyst')?.rating||0;
  const preparedTactics={...game.tactics,preparation:game.facilities.analysis*.004+analyst/10000};
  const rng=new Random(game.randomSeed);const result=simulateSeries({home,away,players:game.players,seed:rng.int(1,2147483646),bestOf:m.bestOf,tacticsHome:home.id===game.userTeamId?preparedTactics:undefined,tacticsAway:away.id===game.userTeamId?preparedTactics:undefined});
  Object.assign(result,{fixtureId:m.id,competitionId:c.id,competition:c.name,day:game.day,sponsorSnapshot:game.sponsors.filter(s=>s.expires>game.day).map(s=>({...s})),playback:{map:0,time:0,speed:2}});
  game.randomSeed=rng.seed>>>0;game.pendingMatch=result;return result;
}
export function finishMatch(game) {
  const result=game.pendingMatch;if(!result)throw new Error('There is no active match.');
  const c=game.competitions.find(c=>c.id===result.competitionId),m=c?.matches.find(m=>m.id===result.fixtureId);
  applyMatchResult(game,result,c?.name||'Exhibition');if(m)recordTournamentResult(game,c,m,result);
  game.replays.unshift(result);game.replays=game.replays.slice(0,2);game.pendingMatch=null;
  return result;
}
