import { Random, average, clamp } from './random.js';
import { MAP, distance, findPath, nearestNode, lineOfSight, coverAt, heightAt } from './map.js';
import { WEAPONS } from './constants.js';
import { emptyStats, playerRating, addStats } from './stats.js';

const DEFAULT_TACTIC = { attack: 'default', defense: 'balanced', economy: 'balanced', aggression: 55 };
const roundMoney = n => Math.round(clamp(n, 0, 16000));
const alive = a => a.hp > 0;

export function purchase(player, gear, side, teamCash, round, tactic = DEFAULT_TACTIC) {
  let cash = gear.money;
  const buy = { weapon: gear.weapon || (side === 'T' ? 'Glock-18' : 'USP-S'), armor: gear.armor || 0, kit: false, utility: [] };
  const spend = (amount) => { if (cash >= amount) { cash -= amount; return true; } return false; };
  const full = teamCash >= 3600 || tactic.economy === 'force';
  const saving = tactic.economy === 'conserve' && teamCash < 3900 && round > 1;
  const existing=WEAPONS[gear.weapon];
  const upgrade=!existing || existing.category==='Pistol'&&cash>=1800 || existing.cost<2100&&full&&cash>=3700;
  if (!saving && upgrade) {
    if (player.role === 'AWPer' && cash >= 5750 && spend(4750)) buy.weapon = 'AWP';
    else if (full && spend(side === 'T' ? 2700 : 2900)) buy.weapon = side === 'T' ? 'AK-47' : 'M4A1-S';
    else if (cash >= 2800 && spend(side === 'T' ? 1800 : 2050)) buy.weapon = side === 'T' ? 'Galil AR' : 'FAMAS';
    else if (player.role==='AWPer' && cash>=2400 && spend(1700)) buy.weapon='SSG 08';
    else if (tactic.economy==='force' && player.role==='Support' && cash>=2400 && spend(1700)) buy.weapon='Negev';
    else if (tactic.economy==='force' && player.role==='Lurker' && cash>=1700 && spend(1050)) buy.weapon='Nova';
    else if ((tactic.economy === 'force' || cash >= 2100) && spend(side === 'T' ? 1050 : 1250)) buy.weapon = side === 'T' ? 'MAC-10' : 'MP9';
    else if (cash > 1500 && spend(700)) buy.weapon = 'Desert Eagle';
    else if ((round === 1 && player.role === 'Entry Fragger') && spend(300)) buy.weapon = 'P250';
  }
  if (!saving && buy.armor < 50 && spend(cash >= 1400 ? 1000 : 650)) buy.armor = 100;
  if (side === 'CT' && cash >= 900 && player.role !== 'AWPer' && spend(400)) buy.kit = true;
  if (!saving) {
    for (const [type,cost] of [['smoke',300], ['flash',200], ['he',300], ['molotov',400]]) {
      if (cash >= cost + (full ? 100 : 450) && spend(cost)) buy.utility.push(type);
    }
  }
  return { ...buy, money: roundMoney(cash), spent: gear.money - cash };
}

function routeTo(actor, goal, via = []) {
  let previous = nearestNode(actor), path = [];
  for (const node of [...via, goal]) { path.push(...findPath(previous, node).slice(1)); previous = node; }
  actor.route = path.length ? path : [goal]; actor.goal = goal;
}
function move(actor, dt, aggressive) {
  if (!actor.route?.length) return;
  const target = MAP.nodes[actor.route[0]];
  const dest = { x: target.x + actor.offsetX, z: target.z + actor.offsetZ };
  const dist = distance(actor,dest);
  const speed = (2.7 + actor.player.attributes.movement / 100) * (aggressive ? 1.1 : .9);
  const step = Math.min(dist, speed * dt);
  if (dist > .05) {
    actor.angle = Math.atan2(dest.x-actor.x, dest.z-actor.z);
    actor.x += (dest.x-actor.x) / dist * step; actor.z += (dest.z-actor.z) / dist * step;
  }
  if (dist <= step + .1) actor.route.shift();
}
// Authoritative capsule spacing: operators must not occupy the same point.
// The separation is recorded in replay frames, never invented by the renderer.
function separateActors(actors) {
  for(let pass=0;pass<2;pass++)for(let i=0;i<actors.length;i++)for(let j=i+1;j<actors.length;j++){
    const a=actors[i],b=actors[j];if(!alive(a)||!alive(b))continue;
    const dx=b.x-a.x,dz=b.z-a.z,dist=Math.hypot(dx,dz),minimum=.92;
    if(dist>=minimum)continue;
    const nx=dist>.001?dx/dist:Math.cos(i*2.4),nz=dist>.001?dz/dist:Math.sin(i*2.4),push=(minimum-dist)*.51;
    for(const [actor,sign]of [[a,-1],[b,1]]){
      const next={x:clamp(actor.x+nx*push*sign,-30.7,30.7),z:clamp(actor.z+nz*push*sign,-30.7,30.7)};
      if(lineOfSight(actor,next)){actor.x=next.x;actor.z=next.z;}
    }
  }
}
function planAttack(actor, index, tactic, site, rng) {
  const goal = `${site.toLowerCase()}_site`;
  let via;
  if (tactic.attack === 'rush-a') via = ['t_right', 'a_main', 'a_entry'];
  else if (tactic.attack === 'split') via = index < 2 ? ['t_left','b_main','b_entry'] : ['t_mid','mid','catwalk','b_entry'];
  else if (tactic.attack === 'fake') via = index === 0 ? ['t_right','a_main','a_entry','connector','mid','catwalk','b_entry'] : ['t_left','b_main','b_entry'];
  else if (site === 'A') via = actor.player.role === 'Lurker' ? ['t_mid','mid','connector','a_entry'] : ['t_right','a_main','a_entry'];
  else via = actor.player.role === 'Lurker' ? ['t_mid','mid','catwalk','b_entry'] : ['t_left','b_main','b_entry'];
  routeTo(actor, goal, via);
  actor.holdUntil = tactic.attack === 'slow' ? 11 + rng.int(0,5) : tactic.attack === 'fake' && index > 0 ? 11 : 0;
}

export function simulateMap({ home, away, players, seed = 42, tacticsHome, tacticsAway, mapNumber = 1, detail = true }) {
  const rng = new Random(seed);
  const teams = [home,away];
  const tactics = [{...DEFAULT_TACTIC,...tacticsHome}, {...DEFAULT_TACTIC,...tacticsAway}];
  const roster = teams.flatMap((team, teamIndex) => team.lineup.map(id => {
    const p = players.find(player => player.id === id);
    if (!p) throw new Error(`Missing lineup player: ${id}`);
    return { ...p, attributes: {...p.attributes}, teamIndex };
  }));
  if (roster.length !== 10 || new Set(roster.map(p => p.id)).size !== 10) throw new Error('A match requires two valid five-player lineups.');
  const coordination = teams.map((team,i)=>{
    const squad=roster.filter(p=>p.teamIndex===i);
    const igl=squad.find(p=>p.role==='In-Game Leader');
    return .94+(average(squad.map(p=>(p.attributes.teamwork+p.attributes.communication)/2))+(igl?.attributes.leadership||45))/2200+(team.coach||50)/5000+(tactics[i].preparation||0);
  });
  const stats = Object.fromEntries(roster.map(p => [p.id,emptyStats(p.id)]));
  const bank = Object.fromEntries(roster.map(p => [p.id,{ money:800, weapon:null, armor:0 }]));
  const teamStats = teams.map(t => ({ id:t.id, attackWins:0, defenseWins:0, attackRounds:0, defenseRounds:0, pistolWins:0, clutches:0, spent:0, saved:0, plants:0, defuses:0 }));
  const score = [0,0], lossStreak = [0,0], rounds = [];
  const startingT = rng.int(0,1);
  let absoluteTime = 0;
  for (let roundIndex = 0; roundIndex < 90; roundIndex++) {
    const number = roundIndex + 1;
    const overtime = roundIndex >= 24;
    const sideFlip = roundIndex < 24 ? Math.floor(roundIndex/12) % 2 : Math.floor((roundIndex-24)/3) % 2;
    const tTeam = (startingT + sideFlip) % 2;
    const ctTeam = 1-tTeam;
    const isReset = roundIndex === 12 || overtime && (roundIndex-24)%3 === 0;
    if (isReset) {
      for (const p of roster) bank[p.id] = {money:overtime ? 10000 : 800, weapon:null, armor:0};
      lossStreak.fill(0);
    }
    const round = { number, tTeam, start:absoluteTime, scoreBefore:[...score], duration:0, events:[], frames:[], equipment:[], winner:-1, reason:'', site:null, overtime };
    const emit = (type, t, data = {}) => { round.events.push({ type, t:Math.round(t*100)/100, ...data }); };
    emit('round_start',0,{number,tTeam});
    if (isReset) emit('side_switch',0,{tTeam,overtime});
    const medians = teams.map((t,i) => average(roster.filter(p=>p.teamIndex===i).map(p=>bank[p.id].money)));
    const attackTactic = tactics[tTeam];
    const site = attackTactic.attack === 'rush-a' ? 'A' : ['split','fake'].includes(attackTactic.attack) ? 'B' : rng.pick(['A','B']);
    const smokes = [], utilityQueue = [], attackers = [], defenders = [];
    const actors = roster.map((player,index) => {
      const side = player.teamIndex === tTeam ? 'T' : 'CT';
      const gear = purchase(player,bank[player.id],side,medians[player.teamIndex],number,tactics[player.teamIndex]);
      teamStats[player.teamIndex].spent += gear.spent;
      const spawn = MAP.nodes[side === 'T' ? 't_spawn' : 'ct_spawn'];
      const localIndex = index%5;
      const actor = { index, player, team:player.teamIndex, side, ...gear, holdUntil:0, hp:100, x:spawn.x + (localIndex-2)*.65, z:spawn.z, angle:side==='T'?Math.PI:0, offsetX:(localIndex%3-1)*.75, offsetZ:(Math.floor(localIndex/3)-.5)*.85, lastDamage:{}, kills:0, assists:0, traded:false, flashed:0, flashBy:null, grenaded:false, lastShot:-5, saving:false, damagedAt:-10 };
      round.equipment.push({ id:player.id, weapon:gear.weapon, money:gear.money, armor:gear.armor, kit:gear.kit, utility:[...gear.utility], side, spent:gear.spent });
      if (side === 'T') { planAttack(actor,localIndex,attackTactic,site,rng); attackers.push(actor); }
      else {
        let goal = ['a_site','b_site','ct_mid','a_back','b_back'][localIndex];
        if (tactics[ctTeam].defense === 'aggressive' && localIndex===2) goal='mid';
        if (tactics[ctTeam].defense === 'retake') goal = localIndex%2 ? 'b_back' : 'a_back';
        routeTo(actor,goal); defenders.push(actor);
      }
      return actor;
    });
    emit('purchase',0,{ buy:medians.map(c=>c>3700?'FULL BUY':c>1800?'HALF BUY':'ECO / PISTOLS') });
    emit('tactical_call',1,{team:tTeam,text:`${attackTactic.attack === 'default' ? 'Take map control. Read the defense.' : attackTactic.attack === 'fake' ? 'Show presence A. Finish B.' : attackTactic.attack === 'split' ? 'Secure mid. Split B together.' : attackTactic.attack === 'slow' ? 'Stay quiet. Wait for a gap.' : 'Fast A. Trade every entry.'}`});
    let carrier = attackers.find(a=>a.player.role==='Support') || attackers[4];
    let bomb = { state:'carried', x:carrier.x,z:carrier.z, plantedAt:null, planter:null, plantProgress:0, defuser:null, defuseProgress:0 };
    let winner = -1, reason = '', firstKill = true, clutchCandidate = [null,null], rotationsCalled = false;
    let lastTactical = 0;
    const deaths = [];
    const frame = t => { if (detail) round.frames.push({ t, p:actors.map(a=>[+a.x.toFixed(2),+a.z.toFixed(2),Math.max(0,a.hp),+a.angle.toFixed(2),Math.max(0,a.armor)]), bomb:[bomb.state,+bomb.x.toFixed(2),+bomb.z.toFixed(2),bomb.plantedAt,bomb.planter,bomb.plantProgress,bomb.defuser,bomb.defuseProgress] }); };
    const damage = (attacker,victim,amount,t,headshot=false,utility=false,utilityWeapon='HE grenade') => {
      if (!alive(victim)) return;
      const actual = Math.min(victim.hp,Math.round(amount));
      victim.hp -= actual; victim.damagedAt = t; victim.armor = Math.max(0,victim.armor-actual*.2);
      victim.lastDamage[attacker.player.id] = {damage:(victim.lastDamage[attacker.player.id]?.damage||0)+actual,t};
      stats[attacker.player.id].damage += actual;
      if (utility) stats[attacker.player.id].utilityDamage += actual;
      if (victim.hp<=0) {
        stats[attacker.player.id].kills++; attacker.kills++;
        stats[victim.player.id].deaths++;
        if (headshot) stats[attacker.player.id].headshots++;
        if (firstKill) { stats[attacker.player.id].firstKills++; stats[victim.player.id].firstDeaths++; firstKill=false; }
        attacker.money = roundMoney(attacker.money + (utility?300:WEAPONS[attacker.weapon].reward));
        const credited=new Set();
        for (const [id,d] of Object.entries(victim.lastDamage)) {
          if (id !== attacker.player.id && d.damage >= 20 && t-d.t<8) {
            const assistant = actors.find(a=>a.player.id===id);
            stats[id].assists++; assistant.assists++;credited.add(assistant.index);
          }
        }
        if (victim.flashBy && t<victim.flashed && victim.flashBy !== attacker.player.id) {const helper=actors.find(a=>a.player.id===victim.flashBy);stats[victim.flashBy].flashAssists++;if(!credited.has(helper.index)){stats[victim.flashBy].assists++;helper.assists++;credited.add(helper.index);}}
        for (const death of deaths) if (death.killer===victim.player.id && t-death.t<=5) actors[death.index].traded=true;
        deaths.push({index:victim.index,killer:attacker.player.id,t});
        emit('kill',t,{actor:attacker.index,target:victim.index,weapon:utility?utilityWeapon:attacker.weapon,headshot,team:attacker.team,assists:[...credited]});
        if (carrier===victim && bomb.state==='carried') { bomb={...bomb,state:'dropped',x:victim.x,z:victim.z,plantProgress:0}; carrier=null; emit('bomb_drop',t,{x:bomb.x,z:bomb.z}); }
      }
    };
    frame(0);
    for (let t=1; t<=158; t++) {
      const livingT = attackers.filter(alive), livingCT = defenders.filter(alive);
      for (const team of [0,1]) {
        const friends=actors.filter(a=>a.team===team&&alive(a)), enemies=actors.filter(a=>a.team!==team&&alive(a));
        if (friends.length===1 && enemies.length>=2 && !clutchCandidate[team]) clutchCandidate[team]=friends[0].player.id;
      }
      for (let s=smokes.length-1;s>=0;s--) if (smokes[s].until<=t) smokes.splice(s,1);
      for(let i=utilityQueue.length-1;i>=0;i--){
        const grenade=utilityQueue[i];if(grenade.detonates>t)continue;utilityQueue.splice(i,1);
        const {actor:a,type,target}=grenade,foes=actors.filter(e=>e.team!==a.team&&alive(e));
        emit('grenade_detonate',t,{actor:a.index,kind:type,x:target.x,z:target.z});
        if(type==='smoke')smokes.push({...target,until:t+9});
        if(type==='flash')for(const enemy of foes)if(distance(enemy,target)<11){enemy.flashed=t+3;enemy.flashBy=a.player.id;}
        if(type==='he'||type==='molotov')for(const enemy of foes)if(distance(enemy,target)<7)damage(a,enemy,(type==='he'?45:24)*(1-distance(enemy,target)/10)*a.player.attributes.utility/100,t,false,true,type==='he'?'HE grenade':'Incendiary');
      }
      if (bomb.state==='planted' && !rotationsCalled) {
        rotationsCalled=true; emit('tactical_call',t,{team:ctTeam,text:`Bomb ${round.site}. Rotate and retake together.`});
        for (const ct of livingCT) routeTo(ct,round.site.toLowerCase()+'_site');
      }
      // Information-dependent rotations: defenders only react to seen opponents.
      const contact = livingT.find(a=>livingCT.some(ct=>distance(ct,a)<24&&lineOfSight(ct,a,smokes)));
      const spotted=!!contact,reportedSite=contact&&distance(contact,MAP.sites.A)<distance(contact,MAP.sites.B)?'A':'B';
      if (spotted && t>18 && t-lastTactical>12 && bomb.state!=='planted') {
        const igl = defenders.find(a=>a.player.role==='In-Game Leader');
        if (rng.chance(((igl?.player.attributes.leadership||50)+(igl?.player.attributes.sense||50))/280)) {
          for (const ct of livingCT) if (ct.goal==='ct_mid' || ct.goal?.endsWith('back')) routeTo(ct,reportedSite.toLowerCase()+'_entry');
          emit('tactical_call',t,{team:ctTeam,text:`Contact reported. Reinforce ${reportedSite} and hold the crossfire.`}); lastTactical=t;
        }
      }
      if (bomb.state==='dropped') {
        const picker = [...livingT].sort((a,b)=>distance(a,bomb)-distance(b,bomb))[0];
        if (picker) {
          if (distance(picker,bomb)<2.5) { carrier=picker; bomb.state='carried'; routeTo(picker,site.toLowerCase()+'_site'); emit('bomb_pickup',t,{actor:picker.index}); }
          else if (picker.goal!==nearestNode(bomb)) routeTo(picker,nearestNode(bomb));
        }
      }
      const initiative=actors.map(a=>({a,key:rng.next()+a.player.attributes.reaction/160})).sort((a,b)=>b.key-a.key);
      for (const {a} of initiative) {
        if (!alive(a)) continue;
        const tactic = tactics[a.team];
        const foes=actors.filter(e=>e.team!==a.team&&alive(e));
        const visible=foes.filter(e=>distance(a,e)<WEAPONS[a.weapon].range*1.3 && lineOfSight(a,e,smokes)).sort((x,y)=>distance(a,x)-distance(a,y));
        const enemy=visible[0];
        if (a.side==='CT' && bomb.state==='planted' && livingCT.length===1 && livingT.length>=3 && WEAPONS[a.weapon].cost>=2700 && t-bomb.plantedAt>20 && !a.saving) {
          a.saving=true; routeTo(a,'ct_spawn'); emit('save',t,{actor:a.index,text:'Saving the rifle for the next round.'});
        }
        if (!a.grenaded && a.utility.length && t>6 && (enemy || distance(a,MAP.sites[site])<16)) {
          const type=a.utility.includes('smoke')?'smoke':a.utility[0]; a.utility.splice(a.utility.indexOf(type),1);
          const target=enemy?{x:enemy.x,z:enemy.z}:MAP.nodes[site.toLowerCase()+'_entry'];
          emit('grenade',t,{actor:a.index,kind:type,from:[a.x,a.z],to:[target.x,target.z],flight:1});
          utilityQueue.push({actor:a,type,target:{...target},detonates:t+1});
          a.grenaded = a.utility.length===0 || rng.chance(.35);
        }
        const busy = (bomb.planter===a.index&&bomb.plantProgress>0) || bomb.defuser===a.index&&bomb.defuseProgress>0;
        if (!busy && (!enemy || a.saving) && t>a.holdUntil+2) move(a,1,tactic.aggression>60);
        if (enemy && !a.saving && t-a.lastShot>= (a.weapon==='AWP'?2:1) && !busy && alive(enemy)) {
          a.angle=Math.atan2(enemy.x-a.x,enemy.z-a.z); a.lastShot=t;
          const weapon=WEAPONS[a.weapon], skill=a.player.attributes;
          const rangeFactor=clamp(1-distance(a,enemy)/(weapon.range*2.5),.25,1);
          const isolated=actors.filter(friend=>friend.team===a.team&&alive(friend)).length===1;
          const composure=.65+skill.consistency/500+a.player.form/1200+a.player.morale/2200+(a.player.confidence||70)/3000+(a.player.experience||40)/5000-a.player.fatigue/900+(isolated?(skill.clutch-65)/450:0);
          const knowledge=.94+(a.player.mapKnowledge?.observatory||60)/1200;
          const elevation=heightAt(a.x,a.z)>heightAt(enemy.x,enemy.z)+.5?1.025:1;
          const positioning=.9+(100-enemy.player.attributes.positioning)/1000;
          const recoilControl=1-weapon.recoil*(1-skill.aim/100)*.25;
          const aim=weapon.accuracy*recoilControl*(.35+skill.aim/145)*rangeFactor*composure*coordination[a.team]*knowledge*elevation*positioning*coverAt(enemy)*(t<a.flashed ? .25 : 1);
          const hit=rng.chance(aim);
          const hs=hit && rng.chance(skill.headshots/260);
          let amount=hit?weapon.damage*(hs?3.1:1)*(enemy.armor>0?.77:1)*(.85+rng.next()*.3):0;
          if (a.weapon==='AWP') amount=hit?112:0;
          emit('shot',t,{actor:a.index,target:enemy.index,from:[a.x,a.z],to:[enemy.x,enemy.z],hit,headshot:hs});
          if (hit) damage(a,enemy,amount,t,hs);
        }
      }
      separateActors(actors);
      if (carrier && alive(carrier) && bomb.state==='carried') {
        bomb.x=carrier.x; bomb.z=carrier.z;
        const nearSite = ['A','B'].find(s=>distance(carrier,MAP.sites[s])<4.8);
        const threatened=defenders.some(ct=>alive(ct)&&distance(ct,carrier)<7&&lineOfSight(ct,carrier,smokes));
        if (nearSite && !threatened) {
          if (!bomb.plantProgress) { bomb.planter=carrier.index; emit('plant_start',t,{actor:carrier.index,site:nearSite,x:carrier.x,z:carrier.z,duration:3}); }
          bomb.plantProgress++;
          if (bomb.plantProgress>=3) {
            bomb.state='planted'; bomb.plantedAt=t; round.site=nearSite;
            teamStats[tTeam].plants++; carrier.money=roundMoney(carrier.money+300);
            emit('bomb_planted',t,{actor:carrier.index,site:nearSite,x:bomb.x,z:bomb.z});
            for (const a of attackers.filter(alive)) { a.route=[]; a.goal=nearSite.toLowerCase()+'_site'; }
          }
        } else {if(bomb.plantProgress)emit('plant_cancelled',t,{actor:bomb.planter});bomb.plantProgress=0; bomb.planter=null; }
      }
      const survivingT=attackers.filter(alive), survivingCT=defenders.filter(alive);
      if (bomb.state==='planted') {
        const defuser=survivingCT.filter(ct=>!ct.saving&&distance(ct,bomb)<3).sort((a,b)=>Number(b.kit)-Number(a.kit))[0];
        const threats=defuser && survivingT.some(a=>distance(a,defuser)<14 && lineOfSight(a,defuser,smokes));
        if (defuser && !threats) {
          if (bomb.defuser!==defuser.index) { bomb.defuseProgress=0; bomb.defuser=defuser.index; emit('defuse_start',t,{actor:defuser.index,duration:defuser.kit?5:10}); }
          bomb.defuseProgress++;
          if (bomb.defuseProgress>=(defuser.kit?5:10)) { winner=ctTeam;reason='Bomb defused';bomb.state='defused';teamStats[ctTeam].defuses++;defuser.money=roundMoney(defuser.money+300);emit('bomb_defused',t,{actor:defuser.index}); }
        } else {if(bomb.defuseProgress)emit('defuse_cancelled',t,{actor:bomb.defuser});bomb.defuser=null;bomb.defuseProgress=0; }
        if (winner===-1 && t-bomb.plantedAt>=40) {winner=tTeam;reason='Bomb detonated';bomb.state='exploded';emit('bomb_exploded',t,{x:bomb.x,z:bomb.z});}
      }
      if (winner===-1 && !survivingCT.length) {winner=tTeam;reason='CT team eliminated';}
      if (winner===-1 && !survivingT.length && bomb.state!=='planted') {winner=ctTeam;reason='T team eliminated';}
      if (winner===-1 && t>=115 && bomb.state!=='planted') {winner=ctTeam;reason='Time expired';}
      frame(t);
      if (winner!==-1 || t===158) {
        if (winner===-1) {winner=ctTeam;reason='Time expired';}
        score[winner]++; lossStreak[winner]=0;lossStreak[1-winner]++;
        if (winner===tTeam) teamStats[winner].attackWins++; else teamStats[winner].defenseWins++;
        teamStats[tTeam].attackRounds++;teamStats[ctTeam].defenseRounds++;
        if (roundIndex===0||roundIndex===12) teamStats[winner].pistolWins++;
        const candidate=clutchCandidate[winner];
        if (candidate && actors.find(a=>a.player.id===candidate).hp>0) {stats[candidate].clutches++;teamStats[winner].clutches++;}
        for (const a of actors) {
          const s=stats[a.player.id];s.rounds++;
          if (a.kills || a.assists || alive(a) || a.traded) s.kastRounds++;
          if (a.kills>=2) s.multikills++;
          const reward=a.team===winner?(bomb.state==='exploded'?3500:3250):Math.min(3400,1400+(lossStreak[a.team]-1)*500);
          const plantBonus=a.side==='T' && bomb.plantedAt!==null && a.team!==winner?800:0;
          bank[a.player.id]={ money:roundMoney(a.money+reward+plantBonus), weapon:alive(a)?a.weapon:null, armor:alive(a)?Math.round(a.armor):0 };
          if (alive(a)) teamStats[a.team].saved+=WEAPONS[a.weapon].cost;
        }
        round.duration=t+4; round.winner=winner;round.reason=reason;round.scoreAfter=[...score];
        emit('round_end',t+1,{winner,score:[...score],reason,clutch:candidate||null});
        frame(t+4); break;
      }
    }
    rounds.push(round);absoluteTime+=round.duration;
    if (!overtime && score.some(s=>s>=13)) break;
    if (overtime) { const target=16+Math.floor((roundIndex-24)/6)*3;if (score.some(s=>s>=target)) break; }
  }
  const winner=score[0]>score[1]?0:1;
  for (const p of roster) {stats[p.id].matches=1;stats[p.id].wins=p.teamIndex===winner?1:0;}
  const mvp=Object.values(stats).sort((a,b)=>playerRating(b)-playerRating(a))[0].id;
  return { id:`map-${seed}-${mapNumber}`, mapId:MAP.id,mapName:MAP.name,mapNumber,seed,homeId:home.id,awayId:away.id,roster:roster.map(p=>({id:p.id,name:p.name,handle:p.handle,nationality:p.nationality,role:p.role,teamIndex:p.teamIndex})),score,winner,winnerId:teams[winner].id,rounds,stats,teamStats,mvp,duration:absoluteTime };
}

export function simulateSeries({ home,away,players,seed=42,bestOf=3,tacticsHome,tacticsAway,detail=true }) {
  if (![1,3,5].includes(bestOf)) throw new Error('Supported match formats: BO1, BO3 and BO5.');
  const needed=Math.ceil(bestOf/2),score=[0,0],maps=[],stats={};
  for(let i=0;i<bestOf;i++) {
    const map=simulateMap({home,away,players,seed:seed+i*104729,tacticsHome,tacticsAway,mapNumber:i+1,detail});
    maps.push(map);score[map.winner]++;
    for(const [id,s] of Object.entries(map.stats)) addStats(stats[id]??(stats[id]=emptyStats(id)),s);
    if(score.some(s=>s>=needed)) break;
  }
  const winner=score[0]>score[1]?0:1;
  for(const s of Object.values(stats)) {s.matches=1;s.wins=maps[0].roster.find(p=>p.id===s.id).teamIndex===winner?1:0;}
  return {id:`match-${seed}`,seed,homeId:home.id,awayId:away.id,bestOf,score,winner,winnerId:winner===0?home.id:away.id,maps,stats,mvp:Object.values(stats).sort((a,b)=>playerRating(b)-playerRating(a))[0].id,duration:maps.reduce((sum,m)=>sum+m.duration,0)};
}

// The world can resolve hundreds of fixtures without retaining frames. This is
// the same round/economy/AI engine, not a second decorative results generator.
export function quickSeries(options) {
  const result=simulateSeries({...options,detail:false});
  return {id:result.id,homeId:result.homeId,awayId:result.awayId,bestOf:result.bestOf,score:result.score,winnerId:result.winnerId,stats:result.stats,mapScores:result.maps.map(m=>m.score),mvp:result.mvp};
}
