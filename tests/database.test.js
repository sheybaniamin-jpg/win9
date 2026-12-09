import test from 'node:test';
import assert from 'node:assert/strict';
import { createCareer } from '../src/game/world.js';
import { REAL_TEAMS, REAL_DATABASE } from '../src/data/real-rosters.js';
import { validateCareer } from '../src/game/persistence.js';
import { userTeam, getPlayer } from '../src/game/services.js';
import { safeSource } from '../src/ui/helpers.js';

test('real snapshot has 32 sourced, complete, unique rosters and 160 professional identities',()=>{
  assert.equal(REAL_TEAMS.length,32);const players=REAL_TEAMS.flatMap(t=>t.players);
  assert.equal(players.length,160);assert.equal(new Set(players.map(p=>p.id)).size,160);assert.equal(new Set(players.map(p=>p.handle.toLowerCase())).size,160);
  assert.equal(REAL_DATABASE.observedAt,'2026-12-09');assert.equal(REAL_DATABASE.license,'CC BY-SA 4.0');
  for(const team of REAL_TEAMS){assert.equal(team.players.length,5);assert.ok(team.source.startsWith('https://skinory.io/en/pro-teams-cs2/'));}
  assert.deepEqual(REAL_TEAMS.find(t=>t.id==='real-vitality').players.map(p=>p.handle),['apEX','ZywOo','flameZ','mezii','ropz']);
});
test('default career manages a real club but contains no fabricated historical results',()=>{
  const g=createCareer({seed:57});validateCareer(g);
  assert.equal(g.mode,'club');assert.equal(userTeam(g).name,'Team Vitality');assert.equal(g.teams.length,32);
  assert.equal(g.startDate,REAL_DATABASE.observedAt);assert.equal(g.day,0);assert.equal(g.season,2026);
  for(const list of [g.results,g.careerResults,g.replays,g.milestones])assert.deepEqual(list,[]);
  for(const team of g.teams){assert.equal(team.wins,0);assert.equal(team.losses,0);assert.deepEqual(team.form,[]);}
  for(const p of g.players){assert.equal(p.stats.matches,0);assert.equal(p.stats.rounds,0);assert.equal(p.stats.kills,0);}
  assert.ok(g.players.filter(p=>p.isReal).every(p=>p.source&&p.sourceTeam&&p.sourceDate===g.database.observedAt));
  assert.ok(g.players.filter(p=>!p.teamId).every(p=>!p.isReal&&p.origin==='generated'));
});
test('every researched club can be selected without duplicate or borrowed starting players',()=>{
  for(const club of REAL_TEAMS){
    const g=createCareer({mode:'club',teamId:club.id,seed:9});validateCareer(g);assert.equal(g.userTeamId,club.id);
    assert.deepEqual(userTeam(g).lineup.map(id=>getPlayer(g,id).handle),club.players.map(p=>p.handle));
    assert.equal(new Set(g.players.map(p=>p.id)).size,g.players.length);
    assert.ok(userTeam(g).academy.every(id=>getPlayer(g,id).origin==='generated'));
  }
  assert.throws(()=>createCareer({mode:'club',teamId:'not-a-club'}),/Choose a club/);
});
test('founder mode retains the real competitive world and explicitly generated own roster',()=>{
  const g=createCareer({mode:'founder',name:'New Beginnings',tag:'NEW',seed:8});validateCareer(g);
  assert.equal(g.teams.length,33);assert.equal(g.players.length,342);assert.equal(g.players.filter(p=>p.isReal).length,160);
  assert.ok(userTeam(g).lineup.every(id=>!getPlayer(g,id).isReal));assert.equal(userTeam(g).balance,428500);assert.deepEqual(g.careerResults,[]);
});
test('unverified biographies and dates are not represented as verified source facts',()=>{
  const g=createCareer();
  for(const p of g.players.filter(p=>p.isReal)){
    assert.equal(p.ageVerified,false);
    if(!p.biographyVerified){assert.equal(p.name,p.handle);assert.equal(p.nationality,'UN');assert.equal(p.country,'Not verified');}
  }
  const zywoo=g.players.find(p=>p.handle==='ZywOo');assert.equal(zywoo.name,'Mathieu Herbaut');assert.equal(zywoo.biographyVerified,true);
});
test('imported profile sources cannot inject javascript or arbitrary external destinations',()=>{
  for(const url of ['javascript:alert(1)','data:text/html,hello','https://evil.example/','https://skinory.io.evil.example/x'])assert.equal(safeSource(url),'https://skinory.io/en/pro-teams-cs2');
  assert.equal(safeSource('https://skinory.io/en/pro-teams-cs2/vitality'),'https://skinory.io/en/pro-teams-cs2/vitality');
});
