import { ATTRIBUTES, ROLES, REGIONS, COUNTRIES } from './constants.js';
import { Random, clamp, hash } from './random.js';
import { overall, emptyStats } from './stats.js';
import { createCompetition } from './tournaments.js';
import { news, ledger } from './services.js';
import { REAL_TEAMS, REAL_DATABASE } from '../data/real-rosters.js';

const FIRST=['Elias','Noah','Luca','Adrian','Felix','Leon','Arman','Niko','Oliver','Alex','Kai','Milan','Emil','Jonas','Theo','Max','Hugo','Lucas','Anton','Daniel','Reza','Dario','Yuki','Amir','Rafael','Gabriel','Mateo','Henrik','Oskar','Sam','Finn','Victor'];
const LAST=['Berg','Lind','Hartmann','Novak','Meyer','Laurent','Nielsen','Varga','Moreau','Costa','Andersson','Park','Sato','Weber','Jensen','Silva','Kovač','Hansen','Keller','Volkov','Rahimi','Larsen','Reed','Rossi','Khan','Lee','Santos','Eriksen','Wolf','Tanaka','Farah','Sørensen'];
const HANDLES=['aero','flux','zen','prism','orbit','crux','haze','frost','riven','axiom','pixel','drift','pulse','wisp','sol','lumen','void','blitz','cipher','shiro','iris','storm','zero','flare','lyra','torque','cobalt','fable','vanta','osmo','neon','echo'];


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
  const p={id,isReal:false,origin:'generated',name:`${rng.pick(FIRST)} ${rng.pick(LAST)}`,handle:`${rng.pick(HANDLES)}${id.replace(/\D/g,'').slice(-2)}`,nationality:country[0],country:country[1],region,age:age??rng.int(18,29),role,attributes,teamId:null,academy:false,potential:0,salary:0,contractUntil:365+rng.int(0,365),value:0,form:rng.int(66,92),morale:rng.int(72,94),fatigue:rng.int(8,24),experience:rng.int(20,85),confidence:rng.int(65,90),mapKnowledge:{observatory:rng.int(60,90)},preferredMaps:['Observatory'],history:[],stats:emptyStats(id),portrait:rng.int(0,100000),known:false};
  const rating=overall(p);p.potential=clamp(rating+rng.int(3,p.age<22?19:9),rating,98);
  p.salary=Math.round(Math.max(350,(rating-48)**2*2.9)/50)*50;
  p.value=Math.round(Math.max(3000,(rating-43)**3*2.25)*(p.age<23?1.25:1)/500)*500;
  return p;
}

export function createCareer(options={}) {
  const text=(value,fallback,max)=>String(value||fallback).replace(/[<>\u0000-\u001f]/g,'').trim().slice(0,max)||fallback;
  const seed=options.seed??20261209,rng=new Random(seed);
  const founder=options.mode==='founder'||(!options.mode&&!!options.name);
  const selected=founder?null:REAL_TEAMS.find(t=>t.id===(options.teamId||'real-vitality'));
  if(!founder&&!selected)throw new Error('Choose a club from the researched database.');
  const game={version:1,id:`career-${seed}`,sequence:1,seed,randomSeed:seed,day:0,season:2026,startDate:'2026-12-09',manager:text(options.manager,'Alex Carter',35),mode:founder?'founder':'club',database:{...REAL_DATABASE},userTeamId:selected?.id||'angel',teams:[],players:[],competitions:[],results:[],careerResults:[],replays:[],pendingMatch:null,ledger:[],news:[],shortlist:[],scouting:[],reports:{},rivalries:{},training:{focus:'tactics',intensity:'balanced'},facilities:{training:2,academy:1,analysis:1,recovery:1},sponsors:[{id:'nexora',name:'NEXORA',weekly:6200,winBonus:750,expires:90}],staff:[],staffMarket:[],tactics:{attack:'default',defense:'balanced',economy:'balanced',aggression:55},milestones:[],totalDays:0};
  function makeTeam(data,index) {
    const level=clamp(91-(data.rank-1)*.65,67,91);
    const team={id:data.id,name:data.name,tag:data.tag,color:data.color,crest:(index+1)%6,region:data.region,
      isReal:true,source:data.source,sourceRank:data.rank,sourcePoints:data.points,
      elo:Math.round(1300+(data.points-1300)*.83),reputation:clamp(97-data.rank*1.7,34,96),tier:data.rank<=10?1:data.rank<=24?2:3,
      balance:rng.int(700,2000)*1000,lineup:[],roster:[],academy:[],form:[],wins:0,losses:0,points:0,coach:clamp(level+2,60,95),
      motto:'Your next chapter starts here.',founded:null};
    data.players.forEach((identity,j)=>{
      const p=generatePlayer(rng,identity.id,data.region,level+(identity.handle==='ZywOo'||identity.handle==='donk'||identity.handle==='m0NESY'?4:0));
      Object.assign(p,identity,{isReal:true,origin:'researched',source:data.source,sourceTeam:data.name,sourceDate:REAL_DATABASE.observedAt,
        teamId:team.id,known:team.id===game.userTeamId,ageVerified:false,portrait:hash(identity.id),fatigue:0,form:75,morale:85});
      game.players.push(p);team.lineup.push(p.id);team.roster.push(p.id);
    });
    for(let j=0;j<3;j++){
      const p=generatePlayer(rng,`youth-${index}-${j}`,data.region,level-23,rng.int(16,19));
      p.teamId=team.id;p.academy=true;p.known=team.id===game.userTeamId;game.players.push(p);team.academy.push(p.id);
    }
    return team;
  }
  let own;
  if(founder){
    own={id:'angel',name:text(options.name,'Angel Esports',35),tag:text(options.tag,'ANG',4).toUpperCase().replace(/[^A-Z0-9]/g,'')||'ANG',color:/^#[\da-f]{6}$/i.test(options.color)?options.color:'#a582ed',crest:Number(options.crest)||0,region:REGIONS.includes(options.region)?options.region:'Europe',motto:text(options.motto,'Built for the next round.',90),founded:2026,isReal:false,elo:1518,reputation:43,tier:2,balance:0,lineup:[],roster:[],academy:[],form:[],wins:0,losses:0,points:0,coach:78};
    const starters=[['Elias Lind','n0va','SE',80,'Entry Fragger'],['Luca Meyer','vex','DE',79,'AWPer'],['Niko Jensen','kaizen','DK',77,'In-Game Leader'],['Adrian Berg','spektre','NO',76,'Lurker'],['Leon Weber','echo','DE',75,'Support']];
    starters.forEach(([name,handle,nationality,rating,role],i)=>{
      const p=generatePlayer(rng,`p-${i}`,own.region,rating,[22,21,25,23,19][i]);
      Object.assign(p,{name,handle,nationality,role,teamId:own.id,known:true,potential:[91,92,86,89,93][i],portrait:20+i*719,form:75,morale:85,fatigue:0});
      p.country=Object.values(COUNTRIES).flat().find(c=>c[0]===nationality)?.[1]||p.country;
      game.players.push(p);own.lineup.push(p.id);own.roster.push(p.id);
    });
    for(let i=0;i<3;i++){
      const p=generatePlayer(rng,`p-${i+5}`,own.region,61+rng.int(0,6),rng.int(16,19));p.teamId=own.id;p.academy=true;p.known=true;p.potential=87+rng.int(0,9);game.players.push(p);own.academy.push(p.id);
    }
    game.teams.push(own);
  }
  const ordered=selected?[selected,...REAL_TEAMS.filter(t=>t.id!==selected.id)]:REAL_TEAMS;
  ordered.forEach((data,i)=>game.teams.push(makeTeam(data,i)));
  own=game.teams[0];own.balance=0;
  for(let i=0;i<78;i++)game.players.push(generatePlayer(rng,`free-${i}`,rng.pick(REGIONS),rng.int(55,85),rng.int(17,29)));
  game.staff.push({id:'staff-coach',name:selected?.coach||'Marcus Lindholm',isReal:!!selected?.coach,role:'Coach',rating:81,salary:1350});
  for(let i=0;i<24;i++)game.staffMarket.push({id:`staff-${i}`,name:`${rng.pick(FIRST)} ${rng.pick(LAST)}`,role:['Coach','Analyst','Scout','Performance coach'][i%4],rating:rng.int(61,93),salary:rng.int(12,48)*50});
  ledger(game,founder?(options.difficulty==='builder'?1000000:500000):1500000,'Investment',founder?'Founding capital':'Career operating budget — simulated, not real club finances');
  if(founder){ledger(game,-52000,'Transfers','Founding roster — signing fees');ledger(game,-19500,'Operations','Organization launch & equipment');}
  const config=[
    {id:'northstar',name:'Northstar Invitational',subtitle:'THE NEXT GENERATION OF COUNTER-STRIKE',tier:2,category:'International',region:'Europe',prize:250000,format:'groups',bestOf:3,startDay:1,requiredRep:30,entryFee:0,color:'#ab89e8',seed:90},
    {id:'apex',name:'Apex World Series',subtitle:'COMPETE AT THE HIGHEST LEVEL',tier:1,category:'Major-level',region:'International',prize:1000000,format:'swiss',bestOf:3,startDay:24,requiredRep:70,entryFee:12000,color:'#e2b67b',seed:92},
    {id:'rift',name:'Rift Regional Open',subtitle:'EVERY LEGEND STARTS SOMEWHERE',tier:3,category:'Regional',region:own.region,prize:60000,format:'double',bestOf:1,startDay:14,requiredRep:20,entryFee:2500,color:'#8fc9b7',seed:93},
    {id:'circuit',name:'Continental Circuit',subtitle:'THE ROAD TO INTERNATIONAL PLAY',tier:2,category:'National',region:own.region,prize:120000,format:'league',bestOf:1,startDay:19,requiredRep:40,entryFee:5000,color:'#8faee6',seed:94},
    {id:'proving',name:'Proving Grounds',subtitle:'OPEN QUALIFICATION SERIES',tier:4,category:'Local',region:own.region,prize:18000,format:'qualifier',bestOf:1,startDay:9,requiredRep:0,entryFee:0,color:'#c3cbb1',seed:95},
    {id:'summit',name:'Summit Masters',subtitle:'ONLY ONE CAN REACH THE SUMMIT',tier:1,category:'International',region:'International',prize:500000,format:'single',bestOf:3,startDay:5,requiredRep:60,entryFee:8000,color:'#c9a2c6',seed:96},
  ];
  const opponents=game.teams.filter(t=>t.id!==own.id).sort((a,b)=>Math.abs(a.elo-own.elo)-Math.abs(b.elo-own.elo)).slice(0,7);
  game.competitions.push(createCompetition(config[0],[own.id,...opponents.map(t=>t.id)]));
  for(let i=1;i<config.length;i++)game.competitions.push(createCompetition(config[i],rng.shuffle(game.teams.filter(t=>t.id!==own.id&&t.reputation>=config[i].requiredRep)).slice(0,7).map(t=>t.id),true));
  // A fresh career is genuinely unplayed. No hidden scrims, results, fatigue,
  // wins, player statistics or sponsor win bonuses are seeded before day zero.
  news(game,'Your first day at '+own.name,`${game.manager} takes the helm today. Review your five-player lineup, set your playbook, then play your first fixture. Your career record is empty until you compete.`,'Organization',own.id);
  news(game,'Northstar groups confirmed',`${own.name} join ${opponents[0].name} in Group A. Opening fixtures begin tomorrow. Two teams from each group progress to the playoffs.`,'Tournaments');
  news(game,'Know your database',`Real professional identities and starting affiliations: Skinory roster snapshot, observed ${REAL_DATABASE.observedAt}. Ratings, finances, contracts, staff offers and all academy/free-agent prospects are simulated. All competitions and news in this career are fictional game events.`,'Database',own.id);
  game.randomSeed=rng.seed>>>0;
  return game;
}
