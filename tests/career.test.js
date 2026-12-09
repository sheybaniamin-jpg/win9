import test from 'node:test';
import assert from 'node:assert/strict';
import { createCareer } from '../src/game/world.js';
import * as actions from '../src/game/actions.js';
import { overall } from '../src/game/stats.js';
import { userTeam, getPlayer, getTeam, nextFixture } from '../src/game/services.js';
import { validateCareer } from '../src/game/persistence.js';

const fresh=()=>createCareer({seed:440,mode:'founder'});
const quiet=()=>{const g=fresh();g.competitions=[];return g;};
test('world contains hundreds of unique players and dozens of valid organizations',()=>{
  const g=fresh();assert.equal(g.teams.length,33);assert.equal(g.players.length,342);assert.equal(new Set(g.players.map(p=>p.id)).size,g.players.length);
  assert.equal(userTeam(g).balance,428500);assert.equal(g.ledger.reduce((s,l)=>s+l.amount,0),428500);validateCareer(g);
  for(const team of g.teams){assert.equal(team.lineup.length,5);for(const id of team.lineup)assert.equal(getPlayer(g,id).teamId,team.id);}
  assert.equal(g.results.filter(r=>[r.homeId,r.awayId].includes(g.userTeamId)).length,0);
});
test('rejected contracts do not mutate money or rosters; accepted signings do',()=>{
  const g=fresh(),team=userTeam(g),p=g.players.find(p=>!p.teamId),balance=team.balance;
  assert.throws(()=>actions.signPlayer(g,p.id,p.salary-1,1),/rejected/);assert.equal(team.balance,balance);assert.equal(p.teamId,null);
  actions.signPlayer(g,p.id,p.salary,2);assert.equal(team.balance,balance-p.salary*2);assert.ok(team.roster.includes(p.id));assert.equal(p.contractUntil,g.day+730);assert.equal(team.lineup.length,5);
  const previous=team.lineup[0];actions.setLineup(g,p.id,previous);assert.ok(team.lineup.includes(p.id));assert.ok(!team.lineup.includes(previous));
  const severance=getPlayer(g,previous).salary*4,before=team.balance;actions.releasePlayer(g,previous);assert.equal(team.balance,before-severance);assert.equal(getPlayer(g,previous).teamId,null);validateCareer(g);
});
test('club transfers pay the selling club and select a genuine academy replacement',()=>{
  const g=fresh(),seller=g.teams[27],id=seller.lineup[0],p=getPlayer(g,id),before=seller.balance;
  userTeam(g).balance=2000000;const academy=new Set(seller.academy);actions.signPlayer(g,id,Math.ceil(p.salary*1.15),1);
  assert.equal(seller.balance,before+p.value);assert.equal(seller.lineup.length,5);assert.ok(seller.lineup.some(x=>academy.has(x)));assert.ok(!seller.lineup.includes(id));assert.equal(p.teamId,g.userTeamId);validateCareer(g);
});
test('starters cannot be released or demoted and invalid offers are rejected',()=>{
  const g=fresh(),id=userTeam(g).lineup[0];assert.throws(()=>actions.releasePlayer(g,id),/starting five/);assert.throws(()=>actions.promotePlayer(g,id),/Bench/);
  const free=g.players.find(p=>!p.teamId);assert.throws(()=>actions.signPlayer(g,free.id,NaN,1),/valid/);assert.throws(()=>actions.signPlayer(g,free.id,2000,12),/valid/);
});
test('academy promotions, renewals, staff hiring and severance all connect to payroll',()=>{
  const g=fresh(),team=userTeam(g),id=team.academy[0];actions.promotePlayer(g,id);assert.ok(team.roster.includes(id));assert.ok(!getPlayer(g,id).academy);
  const p=getPlayer(g,id),cash=team.balance;actions.renewContract(g,id,p.salary+100,3);assert.equal(team.balance,cash-p.salary);assert.equal(p.contractUntil,1095);
  const staff=g.staffMarket.find(p=>p.role==='Scout'),payroll=actions.weeklyPayroll(g);actions.hireStaff(g,staff.id);assert.equal(actions.weeklyPayroll(g),payroll+staff.salary);assert.throws(()=>actions.hireStaff(g,g.staffMarket.find(p=>p.role==='Scout').id),/Release/);
  const before=team.balance;actions.fireStaff(g,staff.id);assert.equal(team.balance,before-staff.salary*4);assert.equal(actions.weeklyPayroll(g),payroll);
});
test('daily training improves selected attributes; potential limits and recovery matter',()=>{
  const g=quiet(),p=getPlayer(g,userTeam(g).lineup[0]),aim=p.attributes.aim;
  actions.setTraining(g,'aim','intensive');actions.advanceDay(g);assert.ok(p.attributes.aim>aim);
  const fatigue=p.fatigue;actions.setTraining(g,'recovery','light');actions.advanceDay(g);assert.ok(p.fatigue<fatigue);
  p.potential=overall(p);const capped=p.attributes.aim;actions.setTraining(g,'aim','balanced');actions.advanceDay(g);assert.equal(p.attributes.aim,capped);
});
test('facility investments are charged once, capped and improve development',()=>{
  const g=quiet(),team=userTeam(g),before=team.balance;actions.upgradeFacility(g,'training');assert.equal(g.facilities.training,3);assert.equal(team.balance,before-24000*4);
  g.facilities.training=5;assert.throws(()=>actions.upgradeFacility(g,'training'),/maximum/);
  team.balance=0;assert.throws(()=>actions.upgradeFacility(g,'academy'),/funds/);
});
test('scouting takes career days, charges a fee and reveals real regional prospects',()=>{
  const g=quiet(),before=userTeam(g).balance;actions.startScouting(g,'Europe');assert.equal(userTeam(g).balance,before-3000);assert.throws(()=>actions.startScouting(g,'Europe'),/already/);
  const end=g.scouting[0].ends;while(g.day<end)actions.advanceDay(g);
  assert.equal(g.scouting.length,0);assert.equal(Object.keys(g.reports).length,8);
  for(const [id,report]of Object.entries(g.reports)){assert.equal(getPlayer(g,id).region,'Europe');assert.equal(report.potential,getPlayer(g,id).potential);}
});
test('sponsor signing bonuses and weekly payments reach the real ledger',()=>{
  const g=quiet(),team=userTeam(g),before=team.balance;actions.signSponsor(g,'pulse');assert.equal(team.balance,before+6500);assert.throws(()=>actions.signSponsor(g,'pulse'),/already/);assert.throws(()=>actions.signSponsor(g,'orbital'),/reputation/);
  for(let i=0;i<7;i++)actions.advanceDay(g);
  assert.ok(g.ledger.some(l=>l.day===7&&l.description.includes('PULSE')&&l.amount===4100));
  assert.equal(g.ledger.reduce((s,l)=>s+l.amount,0),team.balance);
  assert.ok(g.news.some(n=>n.category==='Transfers'||n.category==='Staff'));
  validateCareer(g);
});
test('match-day blockers prevent skipped fixtures, invalid changes and double commits',()=>{
  const g=fresh();actions.advanceDay(g);const day=g.day;assert.ok(actions.advanceDay(g).blocked);assert.equal(g.day,day);
  const match=actions.startMatch(g);assert.equal(g.pendingMatch.id,match.id);assert.throws(()=>actions.advanceDay(g),/Finish/);
  const results=g.results.length;actions.finishMatch(g);assert.equal(g.results.length,results+1);assert.equal(g.pendingMatch,null);assert.equal(g.replays[0].id,match.id);assert.throws(()=>actions.finishMatch(g),/no active/);
  const fixture=g.competitions.flatMap(c=>c.matches).find(m=>m.id===match.fixtureId);assert.equal(fixture.status,'completed');validateCareer(g);
});
test('unavailable starters must be replaced; tournament entry rules are binding',()=>{
  const g=fresh(),p=getPlayer(g,userTeam(g).lineup[0]);p.unavailableUntil=4;actions.advanceDay(g);assert.throws(()=>actions.startMatch(g),/unavailable/);
  assert.throws(()=>actions.registerCompetition(g,'apex'),/reputation/);const before=userTeam(g).balance;actions.registerCompetition(g,'rift');assert.equal(userTeam(g).balance,before-2500);assert.throws(()=>actions.registerCompetition(g,'rift'),/already/);
});
test('real calendar years roll seasons over without discarding career statistics',()=>{
  const g=quiet(),p=g.players[0],age=p.age,kills=p.stats.kills;
  g.day=(Date.UTC(2027,0,1)-Date.parse(g.startDate))/86400000-1;actions.advanceDay(g);
  assert.equal(g.season,2027);assert.equal(p.age,age+1);assert.equal(p.stats.kills,kills);assert.equal(userTeam(g).points,0);assert.ok(g.milestones.length);
});
test('new competitive circuits open for long-term career progression',()=>{
  const g=fresh();for(const c of g.competitions){c.status='completed';for(const m of c.matches)m.status='completed';c.endDay=0;}g.day=41;actions.advanceDay(g);
  assert.ok(g.competitions.some(c=>c.id.includes('-cycle42')&&c.status==='registration'));assert.ok(g.news.some(n=>n.title==='The next competitive circuit opens'));
});
test('training never reduces an attribute already above a prospect’s growth ceiling',()=>{
  const g=quiet(),p=getPlayer(g,userTeam(g).lineup[0]);
  p.attributes.aim=97;p.potential=overall(p)+1;
  actions.setTraining(g,'aim','balanced');actions.advanceDay(g);assert.equal(p.attributes.aim,97);
});
test('a sponsor signed after a series was simulated cannot claim its win bonus',()=>{
  const g=fresh();
  // Deliberately create a clearly winning side; never rely on an incidental seed outcome.
  for(const p of g.players.filter(p=>p.teamId===g.userTeamId))for(const key in p.attributes)p.attributes[key]=98;
  actions.advanceDay(g);const match=actions.startMatch(g);
  assert.equal(match.winnerId,g.userTeamId);assert.deepEqual(match.sponsorSnapshot.map(s=>s.id),['nexora']);
  actions.signSponsor(g,'pulse');const before=userTeam(g).balance;actions.finishMatch(g);
  assert.equal(userTeam(g).balance-before,750);
  assert.ok(!g.ledger.some(l=>l.description==='PULSE — match win bonus'));
});
