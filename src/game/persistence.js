import { ATTRIBUTES, ROLES, REGIONS } from './constants.js';
const DB_NAME='angel-cs2-manager';
let dbPromise;
function database() {
  if(!dbPromise) dbPromise=new Promise((resolve,reject)=>{
    const request=indexedDB.open(DB_NAME,1);
    request.onupgradeneeded=()=>request.result.createObjectStore('saves',{keyPath:'id'});
    request.onsuccess=()=>{const db=request.result;db.onversionchange=()=>{db.close();dbPromise=null;};resolve(db);};
    request.onerror=()=>{dbPromise=null;reject(request.error);};
    request.onblocked=()=>{dbPromise=null;reject(new Error('Close other ANGEL tabs to update the save database.'));};
  });
  return dbPromise;
}
async function transaction(mode,operation) {
  const db=await database();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('saves',mode);let result;
    const request=operation(tx.objectStore('saves'));
    request.onsuccess=()=>{result=request.result;};
    tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||new Error('Save transaction aborted.'));
  });
}
export function validateCareer(data) {
  const finite=v=>Number.isFinite(v);
  const text=(v,max=100)=>typeof v==='string'&&v.length>0&&v.length<=max&&!/[<>\u0000-\u001f]/.test(v);
  const identifier=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(v);
  if(!data||data.version!==1||!Array.isArray(data.players)||!Array.isArray(data.teams)||!Array.isArray(data.competitions)||!data.teams.some(t=>t.id===data.userTeamId)) throw new Error('This is not a supported ANGEL career file.');
  const arrays=['ledger','news','staff','staffMarket','sponsors','shortlist','scouting','results','replays','milestones'];
  if(!Number.isInteger(data.day)||data.day<0||!finite(data.randomSeed)||!finite(data.sequence)||!text(data.manager,60)||!finite(Date.parse(data.startDate))||arrays.some(key=>!Array.isArray(data[key]))||!data.tactics||!data.training||!data.facilities||!data.reports||!data.rivalries) throw new Error('The career file is incomplete.');
  if(data.careerResults===undefined)data.careerResults=data.results.filter(r=>[r.homeId,r.awayId].includes(data.userTeamId));
  if(!Array.isArray(data.careerResults))throw new Error('Invalid career history.');
  const ids=new Set(data.players.map(p=>p.id)),teams=new Set(data.teams.map(t=>t.id));
  if(ids.size!==data.players.length||teams.size!==data.teams.length)throw new Error('Duplicate identities in the career file.');
  const playerById=new Map(data.players.map(p=>[p.id,p]));
  for(const team of data.teams) {
    if(!Array.isArray(team.lineup)||team.lineup.length!==5||new Set(team.lineup).size!==5||team.lineup.some(id=>!ids.has(id))) throw new Error('A saved lineup is invalid.');
    if(!finite(team.balance)||!finite(team.elo)||!identifier(team.id)||!text(team.name,60)||!/^#[\da-f]{6}$/i.test(team.color)||!/^([A-Z0-9]){2,4}$/.test(team.tag)||!REGIONS.includes(team.region)||!Array.isArray(team.roster)||!Array.isArray(team.academy)||!Array.isArray(team.form)) throw new Error('Invalid organization data.');
    if(team.lineup.some(id=>playerById.get(id).teamId!==team.id||!team.roster.includes(id))||[...team.roster,...team.academy].some(id=>!ids.has(id)||playerById.get(id).teamId!==team.id))throw new Error('Saved roster ownership is inconsistent.');
  }
  for(const p of data.players) {
    if(!p.attributes||Object.keys(ATTRIBUTES).some(key=>!finite(p.attributes[key])||p.attributes[key]<0||p.attributes[key]>100)||!finite(p.potential)||p.potential<0||p.potential>100) throw new Error('Invalid player attributes.');
    if(!identifier(p.id)||!text(p.name)||!text(p.handle,40)||!ROLES.includes(p.role)||!Number.isInteger(p.age)||p.age<14||!finite(p.salary)||p.salary<0||!finite(p.contractUntil)||!p.stats||!p.mapKnowledge||!Array.isArray(p.history)||p.teamId!==null&&!teams.has(p.teamId))throw new Error('Invalid player profile.');
    for(const key of ['kills','deaths','assists','damage','headshots','firstKills','firstDeaths','clutches','multikills','utilityDamage','flashAssists','kastRounds','rounds','matches','wins'])if(!finite(p.stats[key])||p.stats[key]<0)throw new Error('Invalid player statistics.');
  }
  for(const c of data.competitions)if(!identifier(c.id)||!text(c.name)||!Array.isArray(c.teamIds)||c.teamIds.some(id=>!teams.has(id))||!Array.isArray(c.matches)||!['single','double','league','swiss','groups','qualifier'].includes(c.format)||!finite(c.startDay))throw new Error('Invalid competition data.');
  for(const replay of [...data.replays,...(data.pendingMatch?[data.pendingMatch]:[])]) {
    if(!identifier(replay.id)||!text(replay.competition)||!Array.isArray(replay.maps)||replay.maps.length<1||replay.maps.length>5||!teams.has(replay.homeId)||!teams.has(replay.awayId))throw new Error('Invalid replay data.');
    for(const map of replay.maps)if(!Array.isArray(map.roster)||map.roster.length!==10||map.roster.some(p=>!ids.has(p.id)||!text(p.handle,40))||!Array.isArray(map.rounds)||map.rounds.some(r=>!finite(r.duration)||!Array.isArray(r.frames)||!r.frames.length||!Array.isArray(r.events)||!Array.isArray(r.equipment)))throw new Error('Incomplete replay frames.');
  }
  return data;
}
export async function saveCareer(data,id='autosave',name=null) {
  validateCareer(data);
  const own=data.teams.find(t=>t.id===data.userTeamId);
  return transaction('readwrite',store=>store.put({id,name:name||own.name,updatedAt:Date.now(),summary:{organization:own.name,day:data.day,season:data.season,balance:own.balance},data}));
}
export async function loadCareer(id='autosave') {
  const entry=await transaction('readonly',store=>store.get(id));
  return entry?validateCareer(entry.data):null;
}
export async function listSaves() {return (await transaction('readonly',store=>store.getAll())).map(({data,...summary})=>summary).sort((a,b)=>b.updatedAt-a.updatedAt);}
export async function deleteSave(id) {return transaction('readwrite',store=>store.delete(id));}
export function exportCareer(game) {
  const blob=new Blob([JSON.stringify(game)],{type:'application/json'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`angel-career-day-${game.day}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
