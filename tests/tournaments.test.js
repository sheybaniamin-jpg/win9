import test from 'node:test';
import assert from 'node:assert/strict';
import { createCareer } from '../src/game/world.js';
import { createCompetition, recordTournamentResult, table, FORMATS } from '../src/game/tournaments.js';
import { userTeam } from '../src/game/services.js';
const base=createCareer({seed:991});
for(const format of Object.keys(FORMATS)) {
  test(`${FORMATS[format]} schedules actual fixtures, progresses and awards prizes once`,()=>{
    const game=structuredClone(base),ids=game.teams.slice(0,8).map(t=>t.id);
    const c=createCompetition({id:'test-'+format,name:'Test Cup',format,bestOf:1,tier:3,prize:100000,startDay:0},ids);game.competitions=[c];
    let count=0;
    while(c.status!=='completed'&&count<150){const m=c.matches.find(m=>m.status==='scheduled');assert.ok(m,'no fixture while event is active');game.day=m.day;const result={id:'test-result-'+count,score:[1,0],winnerId:m.homeId};recordTournamentResult(game,c,m,result);count++;}
    assert.ok(count<150);assert.equal(c.status,'completed');assert.ok(ids.includes(c.championId));assert.equal(c.prizesPaid,true);
    assert.ok(c.matches.every(m=>m.status==='completed'));assert.equal(table(c).reduce((s,t)=>s+t.played,0),c.matches.length*2);
    if(format==='single'||format==='qualifier')assert.equal(c.matches.length,7);
    if(format==='league')assert.equal(c.matches.length,28);
    if(format==='groups')assert.equal(c.matches.length,15);
    if(format==='swiss')assert.equal(c.matches.length,19);
    if(format==='double')for(const id of ids.filter(id=>id!==c.championId))assert.ok(c.standings[id].losses>=2);
    const last=c.matches.at(-1),balance=userTeam(game).balance,points=game.teams.reduce((s,t)=>s+t.points,0);
    recordTournamentResult(game,c,last,{id:'duplicate',score:last.score,winnerId:last.winnerId});
    assert.equal(userTeam(game).balance,balance);assert.equal(game.teams.reduce((s,t)=>s+t.points,0),points);
  });
}
