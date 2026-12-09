import { ATTRIBUTES, ROLES, REGIONS, COUNTRIES } from './constants.js';
import { Random, clamp, hash } from './random.js';
import { overall, emptyStats } from './stats.js';
import { createCompetition } from './tournaments.js';
import { quickSeries } from './match-engine.js';
import { applyMatchResult, news, ledger } from './services.js';

const FIRST=['Elias','Noah','Luca','Adrian','Felix','Leon','Arman','Niko','Oliver','Alex','Kai','Milan','Emil','Jonas','Theo','Max','Hugo','Lucas','Anton','Daniel','Reza','Dario','Yuki','Amir','Rafael','Gabriel','Mateo','Henrik','Oskar','Sam','Finn','Victor'];
const LAST=['Berg','Lind','Hartmann','Novak','Meyer','Laurent','Nielsen','Varga','Moreau','Costa','Andersson','Park','Sato','Weber','Jensen','Silva','Kovač','Hansen','Keller','Volkov','Rahimi','Larsen','Reed','Rossi','Khan','Lee','Santos','Eriksen','Wolf','Tanaka','Farah','Sørensen'];
const HANDLES=['aero','flux','zen','prism','orbit','crux','haze','frost','riven','axiom','pixel','drift','pulse','wisp','sol','lumen','void','blitz','cipher','shiro','iris','storm','zero','flare','lyra','torque','cobalt','fable','vanta','osmo','neon','echo'];
const TEAMS=[['Astral Union','AST','#f5b86b'],['Vortex','VTX','#82c6e9'],['Nightfall','NGT','#d498df'],['Polar Five','PLR','#90bedb'],['Crimson Tide','CRT','#ed788d'],['Onyx Collective','ONX','#aeb8ca'],['Solstice','SOL','#e3d089'],['Parallax','PRX','#95d4c2'],['Ironclad','IRN','#cd9c83'],['Zenith','ZEN','#b4c6ec'],['Ember Core','EMB','#f09e77'],['Ghost Protocol','GHO','#abc3b7'],['Arctic Wolves','ARC','#c6e0e8'],['Nova Unit','NVU','#bb9aee'],['Monolith','MNL','#aaafbf'],['Revenant','REV','#dc93a5'],['Orbit Gaming','ORB','#88a8e5'],['Sable','SBL','#c0a785'],['Kinetic','KNT','#b5d27b'],['Obsidian','OBS','#ba9dd0'],['Horizon','HRZ','#eca77d'],['Vertex Five','VRX','#98b7ed'],['Neon District','NDT','#83d8c4'],['Mirai','MIR','#eaa9b7'],['Sandstorm','SND','#e1c18a'],['Copperhead','CPR','#d39872'],['White Noise','WNO','#c9d1e2'],['Eclipse','ECL','#bba3e4'],['Redshift','RDS','#df8c8c'],['Tundra Unit','TUN','#88bfc3'],['Seraph','SRP','#b9c5e7'],['Altair','ALT','#b8cf97']];

export function generatePlayer(rng,id,region,level=73,age=null) {
  const country=rng.pick(COUNTRIES[region]);
  const role=ROLES[rng.int(0,4)],attributes={};
  for(const key of Object.keys(ATTRIBUTES)) attributes[key]=clamp(level+rng.int(-10,9),35,96);
  if(role==='AWPer'){attributes.aim+=3;attributes.reaction+=3;}
  if(role==='In-Game Leader'){attributes.leadership+=7;attributes.sense+=4;}
  if(role==='Support'){attributes.utility+=6;attributes.teamwork+=5;}
  if(role==='Entry Fragger'){attributes.aim+=4;attributes.movement+=4;}
  if(role==='Lurker'){attributes.positioning+=6;attributes.clutch+=3;}
  for(const key in attributes)attributes[key]=clamp(attributes[key],35,98);
  const p={id,name:`${rng.pick(FIRST)} ${rng.pick(LAST)}`,handle:`${rng.pick(HANDLES)}${id.replace(/\D/g,'').slice(-2)}`,nationality:country[0],country:country[1],region,age:age??rng.int(18,29),role,attributes,teamId:null,academy:false,potential:0,salary:0,contractUntil:365+rng.int(0,365),value:0,form:rng.int(66,92),morale:rng.int(72,94),fatigue:rng.int(8,24),experience:rng.int(20,85),confidence:rng.int(65,90),mapKnowledge:{observatory:rng.int(60,90)},preferredMaps:['Observatory'],history:[],stats:emptyStats(id),portrait:rng.int(0,100000),known:false};
  const rating=overall(p);p.potential=clamp(rating+rng.int(3,p.age<22?19:9),rating,98);
  p.salary=Math.round(Math.max(350,(rating-48)**2*2.9)/50)*50;
  p.value=Math.round(Math.max(3000,(rating-43)**3*2.25)*(p.age<23?1.25:1)/500)*500;
  return p;
}

export function createCareer(options={}) {
  const text=(value,fallback,max)=>String(value||fallback).replace(/[<>\u0000-\u001f]/g,'').trim().slice(0,max)||fallback;
  const seed=options.seed??20260317,rng=new Random(seed);
  const game={version:1,id:`career-${seed}`,sequence:1,seed,randomSeed:seed,day:0,season:2026,startDate:'2026-03-17',manager:text(options.manager,'Alex Carter',35),userTeamId:'angel',teams:[],players:[],competitions:[],results:[],careerResults:[],replays:[],pendingMatch:null,ledger:[],news:[],shortlist:[],scouting:[],reports:{},rivalries:{},training:{focus:'tactics',intensity:'balanced'},facilities:{training:2,academy:1,analysis:1,recovery:1},sponsors:[{id:'nexora',name:'NEXORA',weekly:6200,winBonus:750,expires:90}],staff:[],staffMarket:[],tactics:{attack:'default',defense:'balanced',economy:'balanced',aggression:55},milestones:[],totalDays:0};
  const own={id:'angel',name:text(options.name,'Angel Esports',35),tag:text(options.tag,'ANG',4).toUpperCase().replace(/[^A-Z0-9]/g,'')||'ANG',color:/^#[\da-f]{6}$/i.test(options.color)?options.color:'#a582ed',crest:options.crest||0,region:options.region||'Europe',motto:text(options.motto,'Built for the next round.',90),founded:2026,elo:1518,reputation:43,tier:2,balance:0,lineup:[],roster:[],academy:[],form:[],wins:0,losses:0,points:80,coach:78};
  game.teams.push(own);
  const starters=[['Elias Lind','n0va','SE',80,'Entry Fragger'],['Luca Meyer','vex','DE',79,'AWPer'],['Niko Jensen','kaizen','DK',77,'In-Game Leader'],['Adrian Berg','spektre','NO',76,'Lurker'],['Leon Weber','echo','DE',75,'Support']];
  starters.forEach(([name,handle,nationality,rating,role],i)=>{
    const p=generatePlayer(rng,`p-${i}`,own.region,rating,[22,21,25,23,19][i]);
    Object.assign(p,{name,handle,nationality,role,teamId:own.id,known:true,potential:[91,92,86,89,93][i],portrait:20+i*719,form:[88,84,81,85,83][i],morale:88,fatigue:14});
    p.country=Object.values(COUNTRIES).flat().find(c=>c[0]===nationality)?.[1]||p.country;
    game.players.push(p);own.lineup.push(p.id);own.roster.push(p.id);
  });
  for(let i=0;i<3;i++){
    const p=generatePlayer(rng,`p-${i+5}`,own.region,61+rng.int(0,6),rng.int(16,19));p.teamId=own.id;p.academy=true;p.known=true;p.potential=87+rng.int(0,9);game.players.push(p);own.academy.push(p.id);
  }
  TEAMS.forEach(([name,tag,color],i)=>{
    const region=REGIONS[Math.floor(i/7)%REGIONS.length];
    const level=clamp(90-Math.floor(i*.95),58,90);
    const team={id:`team-${i}`,name,tag,color,crest:(i+1)%6,region,elo:1960-i*24+rng.int(-15,15),reputation:clamp(94-i*2,18,98),tier:i<8?1:i<22?2:3,balance:rng.int(350,1800)*1000,lineup:[],roster:[],academy:[],form:[],wins:0,losses:0,points:Math.max(0,450-i*13),coach:clamp(level+rng.int(-8,7),45,96)};
    for(let j=0;j<8;j++){
      const id=`p-${8+i*8+j}`,p=generatePlayer(rng,id,region,j<5?level:level-15,j<5?null:rng.int(16,19));p.role=ROLES[j%5];p.teamId=team.id;p.academy=j>=5;
      game.players.push(p);if(j<5){team.lineup.push(id);team.roster.push(id);}else team.academy.push(id);
    }
    game.teams.push(team);
  });
  for(let i=0;i<78;i++)game.players.push(generatePlayer(rng,`free-${i}`,rng.pick(REGIONS),rng.int(55,85),rng.int(17,29)));
  game.staff.push({id:'staff-coach',name:'Marcus Lindholm',role:'Coach',rating:81,salary:1350});
  for(let i=0;i<24;i++)game.staffMarket.push({id:`staff-${i}`,name:`${rng.pick(FIRST)} ${rng.pick(LAST)}`,role:['Coach','Analyst','Scout','Performance coach'][i%4],rating:rng.int(61,93),salary:rng.int(12,48)*50});
  ledger(game,options.difficulty==='builder'?1000000:500000,'Investment','Founding capital');
  ledger(game,-52000,'Transfers','Founding roster — signing fees');ledger(game,-19500,'Operations','Organization launch & equipment');
  const config=[
    {id:'northstar',name:'Northstar Invitational',subtitle:'THE NEXT GENERATION OF COUNTER-STRIKE',tier:2,category:'International',region:'Europe',prize:250000,format:'groups',bestOf:3,startDay:1,requiredRep:30,entryFee:0,color:'#ab89e8',seed:90},
    {id:'apex',name:'Apex World Series',subtitle:'COMPETE AT THE HIGHEST LEVEL',tier:1,category:'Major-level',region:'International',prize:1000000,format:'swiss',bestOf:3,startDay:24,requiredRep:70,entryFee:12000,color:'#e2b67b',seed:92},
    {id:'rift',name:'Rift Regional Open',subtitle:'EVERY LEGEND STARTS SOMEWHERE',tier:3,category:'Regional',region:own.region,prize:60000,format:'double',bestOf:1,startDay:14,requiredRep:20,entryFee:2500,color:'#8fc9b7',seed:93},
    {id:'circuit',name:'Continental Circuit',subtitle:'THE ROAD TO INTERNATIONAL PLAY',tier:2,category:'National',region:own.region,prize:120000,format:'league',bestOf:1,startDay:19,requiredRep:40,entryFee:5000,color:'#8faee6',seed:94},
    {id:'proving',name:'Proving Grounds',subtitle:'OPEN QUALIFICATION SERIES',tier:4,category:'Local',region:own.region,prize:18000,format:'qualifier',bestOf:1,startDay:9,requiredRep:0,entryFee:0,color:'#c3cbb1',seed:95},
    {id:'summit',name:'Summit Masters',subtitle:'ONLY ONE CAN REACH THE SUMMIT',tier:1,category:'International',region:'International',prize:500000,format:'single',bestOf:3,startDay:5,requiredRep:60,entryFee:8000,color:'#c9a2c6',seed:96},
  ];
  game.competitions.push(createCompetition(config[0],[own.id,'team-17','team-20','team-23','team-12','team-15','team-18','team-21']));
  for(let i=1;i<config.length;i++)game.competitions.push(createCompetition(config[i],rng.shuffle(game.teams.filter(t=>t.id!==own.id&&t.reputation>=config[i].requiredRep)).slice(0,7).map(t=>t.id),true));
  // Two real, round-simulated pre-season scrims make the starter career useful
  // immediately. Only compact historical records are retained for these games.
  for(let i=0;i<2;i++){
    const opponent=game.teams.find(t=>t.id===`team-${24+i*3}`);
    const result=quickSeries({home:own,away:opponent,players:game.players,seed:seed+i,bestOf:1,tacticsHome:game.tactics});
    game.day=-3+i;applyMatchResult(game,result,'Pre-season scrim');
  }
  game.day=0;game.news=[];
  news(game,'A new era for '+own.name,`${game.manager} takes the helm. A five-player roster, three academy prospects and a place at the Northstar Invitational: your first chapter starts now.`,'Organization',own.id);
  news(game,'Northstar groups confirmed',`${own.name} join ${game.teams.find(t=>t.id==='team-17').name} in Group A. Opening fixtures begin tomorrow. Two teams from each group progress to the playoffs.`,'Tournaments');
  news(game,'NEXORA backs the project','The peripherals partner joins on a 90-day agreement, contributing €6,200 per week and a €750 bonus for every match win.','Finance',own.id);
  // Sponsors did not pay fictional bonuses for pre-career exhibitions.
  const bonus=game.ledger.filter(t=>t.description.includes('match win bonus')).reduce((s,t)=>s+t.amount,0);
  own.balance-=bonus;game.ledger=game.ledger.filter(t=>!t.description.includes('match win bonus'));
  game.randomSeed=rng.seed>>>0;
  return game;
}
