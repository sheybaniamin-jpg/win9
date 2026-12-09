import test from 'node:test';
import assert from 'node:assert/strict';
import { createCareer } from '../src/game/world.js';
import { simulateMap, simulateSeries, quickSeries, purchase } from '../src/game/match-engine.js';
import { playerRating } from '../src/game/stats.js';
import { MAP, findPath, lineOfSight, heightAt } from '../src/game/map.js';
import { sampleMap } from '../src/spectator/playback.js';

const world=createCareer({seed:711});
const options={home:world.teams[0],away:world.teams[17],players:world.players,seed:163,bestOf:1};
const map=simulateMap(options);
test('round simulation is deterministic and never mutates its input',()=>{
  const before=JSON.stringify(options);
  assert.deepEqual(simulateMap(options),map);
  assert.equal(JSON.stringify(options),before);
});
test('ten unique players, legal round scores, side switches and conserved kills',()=>{
  assert.equal(map.roster.length,10);assert.equal(new Set(map.roster.map(p=>p.id)).size,10);
  const wins=[0,0];for(const round of map.rounds){wins[round.winner]++;assert.deepEqual(round.scoreAfter,wins);}
  assert.deepEqual(wins,map.score);assert.notEqual(wins[0],wins[1]);assert.ok(Math.max(...wins)>=13);
  if(map.rounds.length>12)assert.notEqual(map.rounds[0].tTeam,map.rounds[12].tTeam);
  const kills=map.rounds.flatMap(r=>r.events).filter(e=>e.type==='kill');
  assert.equal(kills.length,Object.values(map.stats).reduce((s,p)=>s+p.kills,0));
  assert.equal(kills.length,Object.values(map.stats).reduce((s,p)=>s+p.deaths,0));
  for(const event of kills){assert.notEqual(map.roster[event.actor].teamIndex,map.roster[event.target].teamIndex);assert.equal(new Set(event.assists).size,event.assists.length);}
  for(const s of Object.values(map.stats)){assert.ok(s.kastRounds<=s.rounds);assert.ok(s.headshots<=s.kills);assert.ok(Number.isFinite(playerRating(s)));assert.equal(s.rounds,map.rounds.length);}
});
test('economies stay within caps, reset at half time and upgrade surviving pistols',()=>{
  for(const round of map.rounds)for(const gear of round.equipment){assert.ok(gear.money>=0&&gear.money<=16000);assert.ok(gear.spent>=0);assert.ok(gear.armor>=0&&gear.armor<=100);}
  for(const gear of map.rounds[0].equipment)assert.ok(gear.money+gear.spent<=800);
  if(map.rounds[12])for(const gear of map.rounds[12].equipment)assert.equal(gear.money+gear.spent,800);
  const p=world.players[0];
  const full=purchase(p,{money:6000,weapon:'USP-S',armor:100},'CT',6000,3,{economy:'balanced'});
  assert.equal(full.weapon,'M4A1-S');assert.ok(full.money>=0);
  const eco=purchase(p,{money:1600,weapon:null,armor:0},'T',1400,3,{economy:'conserve'});
  assert.equal(eco.weapon,'Glock-18');assert.equal(eco.money,1600);
});
test('BO1 / BO3 / BO5 stop when the required map wins are reached',()=>{
  for(const bestOf of [1,3,5]){
    const result=simulateSeries({...options,bestOf});const needed=Math.ceil(bestOf/2);
    assert.equal(Math.max(...result.score),needed);assert.equal(result.maps.length,result.score[0]+result.score[1]);
    assert.ok(result.maps.length<=bestOf);assert.equal(result.winnerId,result.winner===0?options.home.id:options.away.id);
    for(const s of Object.values(result.stats))assert.equal(s.matches,1);
  }
  assert.throws(()=>simulateSeries({...options,bestOf:2}),/Supported/);
});
test('compact AI matches use the same match engine and result',()=>{
  const full=simulateSeries({...options,bestOf:3}),quick=quickSeries({...options,bestOf:3});
  assert.deepEqual(full.score,quick.score);assert.deepEqual(full.stats,quick.stats);assert.deepEqual(full.maps.map(m=>m.score),quick.mapScores);assert.equal(quick.maps,undefined);
});
test('replay frames agree with actual deaths and support deterministic seeking',()=>{
  const round=map.rounds.find(r=>r.events.some(e=>e.type==='kill'));
  const kill=round.events.find(e=>e.type==='kill');
  const after=sampleMap(map,round.start+kill.t+.01);
  assert.equal(after.positions[kill.target].hp,0);
  const earlier=sampleMap(map,0);assert.ok(earlier.positions.every(p=>p.hp===100));
  assert.deepEqual(sampleMap(map,round.start+kill.t+.01),after);
  assert.deepEqual(sampleMap(map,map.duration).score,map.score);
});
test('navigation, sight blockers, cover and A-site elevation are shared map data',()=>{
  const path=findPath('t_spawn','a_site');assert.equal(path[0],'t_spawn');assert.equal(path.at(-1),'a_site');
  for(let i=1;i<path.length;i++)assert.ok(MAP.edges.some(edge=>edge.includes(path[i-1])&&edge.includes(path[i])));
  assert.equal(lineOfSight({x:-14,z:11},{x:-4,z:11}),false);
  assert.equal(lineOfSight({x:0,z:20},{x:0,z:12}),true);
  assert.equal(lineOfSight({x:0,z:20},{x:0,z:12},[{x:0,z:16}]),false);
  assert.ok(heightAt(17,-14)>heightAt(0,0));
});
test('pistol, primary weapon, smoke, bomb and tactical events really occur',()=>{
  const events=map.rounds.flatMap(r=>r.events);
  for(const type of ['purchase','tactical_call','shot','kill','grenade','plant_start','bomb_planted','round_end'])assert.ok(events.some(e=>e.type===type),`missing ${type}`);
  assert.ok(map.rounds.slice(2).some(r=>r.equipment.some(g=>['AK-47','M4A1-S','AWP','Galil AR','FAMAS'].includes(g.weapon))));
  assert.ok(map.rounds.some(r=>r.frames.some(f=>f.bomb[0]==='planted')));
});
test('invalid five-player lineups are rejected instead of silently fabricated',()=>{
  assert.throws(()=>simulateMap({...options,home:{...options.home,lineup:options.home.lineup.slice(0,4)}}),/five-player/);
});
test('grenade effects begin at the recorded arrival time, not at launch',()=>{
  let arrivals=0;
  for(const round of map.rounds)for(const launch of round.events.filter(e=>e.type==='grenade')){
    const arrival=round.events.find(e=>e.type==='grenade_detonate'&&e.actor===launch.actor&&e.kind===launch.kind&&e.t>=launch.t);
    if(arrival){arrivals++;assert.equal(arrival.t,launch.t+launch.flight);assert.equal(arrival.x,launch.to[0]);assert.equal(arrival.z,launch.to[1]);}
    else assert.ok(launch.t+launch.flight>round.duration-4,'a grenade should arrive unless the round already ended');
  }
  assert.ok(arrivals>0);
});


test('CT defenders actually leave spawn: defensive hold timers are initialized',()=>{
  const map=simulateMap({home:world.teams[0],away:world.teams[1],players:world.players,seed:31,tacticsHome:{attack:'slow'},tacticsAway:{attack:'slow'}});
  const round=map.rounds[0],start=round.frames[0],early=round.frames.find(f=>f.t===5);
  const defenders=round.equipment.map((gear,i)=>gear.side==='CT'?i:-1).filter(i=>i>=0);
  for(const i of defenders)assert.ok(Math.hypot(early.p[i][0]-start.p[i][0],early.p[i][1]-start.p[i][1])>2,`defender ${i} stayed frozen at spawn`);
});
test('recorded movement separates living operators instead of stacking their models',()=>{
  const map=simulateMap({home:world.teams[0],away:world.teams[1],players:world.players,seed:31});
  for(const round of map.rounds.slice(0,3))for(const frame of round.frames.filter(f=>f.t>2))for(let i=0;i<10;i++)for(let j=i+1;j<10;j++){
    const a=frame.p[i],b=frame.p[j];if(a[2]>0&&b[2]>0)assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])>.45,`overlapping operators ${i}, ${j} at ${frame.t}`);
  }
});
