import { userTeam, getTeam } from '../game/services.js';
import { WEAPONS } from '../game/constants.js';
import { icon, e, crest, button, badge, serverMoney } from './helpers.js';
import { clock } from '../spectator/playback.js';

function roundButtons(map) {return map.rounds.map((r,i)=>`<button data-action="spec-round" data-id="${i}" title="Jump to round ${r.number}"><small>R${r.number}</small><span></span></button>`).join('');}
export function spectatorPage(game,result,replay=false) {
  const home=getTeam(game,result.homeId),away=getTeam(game,result.awayId),mapIndex=replay?0:(result.playback?.map||0),map=result.maps[mapIndex];
  return `<div class="spectator-heading"><div><span class="eyebrow">${replay?'MATCH REPLAY':'CAREER MATCH · AUTHORITATIVE REPLAY'}</span><h1>Inside the server.</h1></div><div class="button-row">${button(icon('circle-help'),'spectator-help','icon-button',`aria-label="Spectator controls help"`)}${replay?button('Back to report '+icon('arrow-up-right'),'report','secondary',`data-id="${result.id}"`):button('Finish & view report '+icon('arrow-up-right'),'finish-match','primary')}</div></div>
    <div class="spectator-match-header"><div class="spectator-team-name home">${crest(home,38)}<span><strong>${e(home.name)}</strong><small id="home-side">TERRORIST SIDE</small></span><b id="live-home-score">0</b></div><div class="spectator-match-meta"><span>${e(result.competition)}</span><div><span class="live-dot"></span><strong id="round-timer">01:55</strong><small id="round-counter">ROUND 1</small></div><small>BEST OF ${result.bestOf} · <span id="series-score">0 : 0</span> MAPS</small></div><div class="spectator-team-name away"><b id="live-away-score">0</b><span><strong>${e(away.name)}</strong><small id="away-side">COUNTER-TERRORIST SIDE</small></span>${crest(away,38)}</div></div>
    <section class="spectator-viewer panel"><div class="viewer-stage"><canvas id="match-canvas" aria-label="Interactive 3D spectator: ten original operators replaying actual simulated match events"></canvas><div class="viewer-vignette"></div><div class="viewer-top-left"><span class="map-nameplate">${icon('map-pin')}OBSERVATORY <small>ORIGINAL MAP</small></span><span class="renderer-notice" id="renderer-notice" hidden></span></div><div class="viewer-top-right"><button class="viewer-button" data-action="toggle-scoreboard">${icon('list-ordered')}Scoreboard <kbd>TAB</kbd></button><button class="viewer-button" data-action="fullscreen" aria-label="Toggle full screen">${icon('maximize')}</button></div><div class="bomb-status" id="bomb-status">${icon('bomb')}<span>BOMB CARRIED</span><b class="bomb-interaction-progress" hidden><i></i></b></div><div class="kill-feed" id="kill-feed"></div><div class="viewer-roster roster-home">${liveRoster(map,0)}</div><div class="viewer-roster roster-away">${liveRoster(map,1)}</div><div class="viewer-camera-label"><span class="live-dot"></span><span id="camera-label">BROADCAST CAMERA</span><small id="following-label">Click an operator to follow</small></div><div class="performance-monitor" id="performance-monitor" ${game.settings?.showFps?'':'hidden'}></div><div class="round-announcement" id="round-announcement" hidden></div><div class="scoreboard-overlay" id="scoreboard-overlay" hidden><div class="scoreboard-title"><h2>Live scoreboard</h2><button class="icon-button" data-action="toggle-scoreboard" aria-label="Close scoreboard">${icon('x')}</button></div>${[home,away].map((team,ti)=>`<h3>${e(team.name)}</h3><table class="live-scoreboard-table"><thead><tr><th>Player</th><th>K</th><th>D</th><th>A</th><th>HP</th><th>Armor</th><th>Weapon</th><th>Money</th></tr></thead><tbody>${map.roster.map((p,i)=>p.teamIndex===ti?`<tr data-scoreboard-actor="${i}"><td>${e(p.handle)}</td><td data-sb="k">0</td><td data-sb="d">0</td><td data-sb="a">0</td><td data-sb="hp">100</td><td data-sb="armor">100</td><td data-sb="weapon">Pistol</td><td data-sb="money">$800</td></tr>`:'').join('')}</tbody></table>`).join('')}<p class="footnote">Live events only. Full ADR, KAST, headshots, utility and ratings are in the post-match report.</p></div></div>
    <div class="playback-controls"><div class="playback-progress"><span id="playback-elapsed">00:00</span><input id="match-timeline" type="range" min="0" max="${map.duration}" step=".1" value="0" aria-label="Match replay timeline"/><span id="playback-duration">${clock(map.duration)}</span></div><div class="playback-toolbar"><div class="playback-main-controls"><button class="icon-button" data-action="spec-previous" aria-label="Previous round">${icon('skip-back')}</button><button class="play-pause-button" data-action="spec-play" aria-label="Pause playback"><span id="pause-icon">${icon('pause')}</span><span id="play-icon" hidden>${icon('play')}</span></button><button class="icon-button" data-action="spec-next" aria-label="Next round">${icon('skip-forward')}</button><select id="playback-speed" aria-label="Playback speed">${[.5,1,2,4,8,16].map(v=>`<option value="${v}" ${v===(result.playback?.speed||1)?'selected':''}>${v}× speed</option>`).join('')}</select><span class="playback-divider"></span><button class="icon-button" data-action="spec-restart" aria-label="Restart current map">${icon('rotate-ccw')}</button></div><div class="camera-mode-controls" aria-label="Camera modes">${[['broadcast','radio','Broadcast'],['tactical','scan','Tactical'],['free','move-3d','Free'],['follow','user-round','Follow'],['first-person','crosshair','POV'],['cinematic','clapperboard','Cinematic']].map(([id,ico,label])=>`<button class="${id==='broadcast'?'active':''}" data-action="spec-camera" data-id="${id}" title="${label} camera">${icon(ico)}<span>${label}</span></button>`).join('')}</div></div></div>
    <div class="round-navigator"><div class="round-navigator-header"><span>ROUND TIMELINE <small>SELECT TO REPLAY</small></span><div class="map-selector">${result.maps.map((m,i)=>`<button class="${i===mapIndex?'active':''}" data-action="spec-map" data-id="${i}">MAP ${i+1}</button>`).join('')}</div></div><div class="round-buttons" id="round-selection" data-map="${mapIndex}">${roundButtons(map)}</div></div></section><section class="panel event-history-panel"><div class="panel-heading"><h2>${icon('radio')} Server events</h2><span class="muted">Click an event to revisit the moment · Simulation time</span></div><div class="spectator-event-history" id="event-history"><span class="muted">Waiting for the opening call…</span></div></section>`;
}
function liveRoster(map,teamIndex) {
  return map.roster.map((p,i)=>p.teamIndex===teamIndex?`<button class="live-player" data-action="spec-actor" data-id="${i}" data-live-actor="${i}"><span class="live-player-index">${i+1}</span><span class="live-player-info"><strong>${e(p.handle)}<small data-live-kd>0 / 0</small></strong><span data-live-weapon>PISTOL</span><span class="live-health"><i style="width:100%"></i></span></span><span class="live-player-health" data-live-health>100</span><span class="live-player-money" data-live-money>$800</span></button>`:'').join('');
}
function eventText(event,map) {
  const actor=map.roster[event.actor]?.handle||'Team',target=map.roster[event.target]?.handle||'';
  switch(event.type) {
    case 'kill':return `${actor} eliminated ${target}${event.headshot?' · headshot':''}`;
    case 'tactical_call':return event.text;
    case 'bomb_planted':return `${actor} planted on ${event.site}`;
    case 'plant_cancelled':return `${actor} stopped planting`;
    case 'defuse_cancelled':return `${actor} interrupted the defuse`;
    case 'plant_start':return `${actor} is planting on ${event.site}`;
    case 'bomb_drop':return 'The bomb has been dropped';
    case 'bomb_pickup':return `${actor} recovered the bomb`;
    case 'defuse_start':return `${actor} began a ${event.duration}s defuse`;
    case 'bomb_defused':return `${actor} defused the bomb`;
    case 'bomb_exploded':return 'Bomb detonated';
    case 'round_end':return `Round ${event.round} complete · ${event.reason} · ${event.score.join(':')}`;
    case 'side_switch':return event.overtime?'Overtime · sides switch and economies reset':'Halftime · teams switch sides';
    case 'save':return `${actor} is saving equipment`;
    case 'grenade_detonate':return `${actor}’s ${event.kind} detonated`;
    case 'grenade':return `${actor} deployed ${event.kind}`;
    default:return '';
  }
}
export function updateSpectatorHUD(root,result,snapshot,settings) {
  if(!root?.isConnected)return;
  const map=result.maps[snapshot.mapIndex],round=snapshot.round;
  const set=(selector,text)=>{const el=root.querySelector(selector);if(el&&el.textContent!==String(text))el.textContent=text;};
  set('#live-home-score',snapshot.score[0]);set('#live-away-score',snapshot.score[1]);
  set('#home-side',round.tTeam===0?'TERRORIST SIDE':'COUNTER-TERRORIST SIDE');set('#away-side',round.tTeam===1?'TERRORIST SIDE':'COUNTER-TERRORIST SIDE');
  const planted=snapshot.bomb[0]==='planted',countdown=planted?40-(snapshot.local-snapshot.bomb[3]):115-snapshot.local;
  set('#round-timer',clock(countdown));set('#round-counter',`${round.overtime?'OT · ':''}ROUND ${round.number}`);
  const seriesScore=[0,0];for(let i=0;i<snapshot.mapIndex;i++)seriesScore[result.maps[i].winner]++;set('#series-score',seriesScore.join(' : '));
  const bomb=root.querySelector('#bomb-status');bomb.classList.toggle('planted',planted);const planting=snapshot.bomb[0]==='carried'&&(snapshot.bomb[5]||0)>0,defusing=planted&&(snapshot.bomb[7]||0)>0;
  const interaction=planting?Math.min(1,snapshot.bomb[5]/3):defusing?Math.min(1,snapshot.bomb[7]/(round.equipment[snapshot.bomb[6]]?.kit?5:10)):0;
  const statusText=planting?'PLANTING BOMB':defusing?'DEFUSING BOMB':planted?`BOMB PLANTED · ${clock(countdown)}`:({'carried':'BOMB CARRIED',dropped:'BOMB DROPPED',defused:'BOMB DEFUSED',exploded:'BOMB DETONATED'}[snapshot.bomb[0]]||'BOMB CARRIED');
  set('#bomb-status span',statusText);bomb.classList.toggle('defusing',defusing);const interactionBar=bomb.querySelector('b');interactionBar.hidden=!planting&&!defusing;interactionBar.querySelector('i').style.width=interaction*100+'%';
  set('#playback-elapsed',clock(snapshot.time));set('#playback-duration',clock(map.duration));
  const timeline=root.querySelector('#match-timeline');if(document.activeElement!==timeline){timeline.max=map.duration;timeline.value=snapshot.time;timeline.style.setProperty('--progress',`${snapshot.time/map.duration*100}%`);}
  root.querySelector('#pause-icon').hidden=!snapshot.playing;root.querySelector('#play-icon').hidden=snapshot.playing;root.querySelector('[data-action="spec-play"]').setAttribute('aria-label',snapshot.playing?'Pause playback':'Resume playback');
  root.querySelector('#playback-speed').value=snapshot.speed;
  const names={broadcast:'BROADCAST DIRECTOR',tactical:'TACTICAL CAMERA',free:'FREE CAMERA',follow:'FOLLOW CAMERA','first-person':'FIRST-PERSON SPECTATOR',cinematic:'CINEMATIC CAMERA'};
  set('#camera-label',names[snapshot.cameraMode]);set('#following-label',['broadcast','follow','first-person'].includes(snapshot.cameraMode)?`Following ${map.roster[snapshot.selected].handle}`:snapshot.cameraMode==='free'?'Drag to orbit · Right drag to pan · Scroll to zoom':'Click an operator to follow');
  root.querySelectorAll('[data-action="spec-camera"]').forEach(b=>b.classList.toggle('active',b.dataset.id===snapshot.cameraMode));
  const roundSelection=root.querySelector('#round-selection');
  if(Number(roundSelection.dataset.map)!==snapshot.mapIndex){roundSelection.innerHTML=roundButtons(map);roundSelection.dataset.map=snapshot.mapIndex;}
  root.querySelectorAll('[data-action="spec-map"]').forEach(b=>b.classList.toggle('active',Number(b.dataset.id)===snapshot.mapIndex));
  roundSelection.querySelectorAll('button').forEach((b,i)=>{b.classList.toggle('active',i===snapshot.roundIndex);b.classList.toggle('round-home',i<snapshot.roundIndex&&map.rounds[i].winner===0);b.classList.toggle('round-away',i<snapshot.roundIndex&&map.rounds[i].winner===1);});
  const kills=Array(10).fill(0),deaths=Array(10).fill(0),assists=Array(10).fill(0);
  for(const event of snapshot.events)if(event.type==='kill'){kills[event.actor]++;deaths[event.target]++;for(const i of event.assists||[])assists[i]++;}
  snapshot.positions.forEach((p,i)=>{
    const gear=round.equipment[i],row=root.querySelector(`[data-live-actor="${i}"]`);if(!row)return;
    row.classList.toggle('dead',p.hp<=0);row.classList.toggle('selected',snapshot.selected===i);row.querySelector('[data-live-health]').textContent=p.hp<=0?'×':p.hp;row.querySelector('[data-live-weapon]').textContent=gear.weapon;row.querySelector('[data-live-kd]').textContent=`${kills[i]} / ${deaths[i]}`;row.querySelector('.live-health i').style.width=p.hp+'%';
    const rewards=snapshot.events.filter(ev=>ev.round===round.number&&['kill','bomb_planted','bomb_defused'].includes(ev.type)&&ev.actor===i).reduce((sum,ev)=>sum+(ev.type==='kill'?(WEAPONS[ev.weapon]?.reward||300):300),0),cash=Math.min(16000,gear.money+rewards);row.querySelector('[data-live-money]').textContent=serverMoney(cash);
    const sb=root.querySelector(`[data-scoreboard-actor="${i}"]`);for(const [key,value]of Object.entries({k:kills[i],d:deaths[i],a:assists[i],hp:p.hp,armor:Math.round(p.armor),weapon:gear.weapon,money:serverMoney(cash)})){sb.querySelector(`[data-sb="${key}"]`).textContent=value;}
  });
  const feed=snapshot.killfeed.map(ev=>`<div class="kill-feed-item ${ev.team===0?'home-kill':'away-kill'}"><strong>${e(map.roster[ev.actor].handle)}</strong><span>${e(ev.weapon)} ${ev.headshot?'⌖':''}</span><b>${e(map.roster[ev.target].handle)}</b></div>`).join('');
  const feedEl=root.querySelector('#kill-feed');if(feedEl.innerHTML!==feed)feedEl.innerHTML=feed;
  const meaningful=snapshot.events.filter(ev=>!['shot','purchase','round_start'].includes(ev.type)).slice(-16).reverse();
  const eventKey=`${snapshot.mapIndex}:${meaningful[0]?.absolute}:${meaningful.length}`;
  const history=root.querySelector('#event-history');if(history.dataset.key!==eventKey){history.dataset.key=eventKey;history.innerHTML=meaningful.map(ev=>`<button data-action="spec-seek" data-id="${Math.max(0,ev.absolute-1)}"><time>${clock(ev.absolute)}</time><span class="event-kind kind-${ev.type}">${ev.type==='kill'?'ELIM':ev.type.startsWith('bomb')?'BOMB':ev.type==='round_end'?'ROUND':'CALL'}</span><span>${e(eventText(ev,map))}</span></button>`).join('')||'<span class="muted">Teams are entering the server…</span>';}
  const announce=root.querySelector('#round-announcement'),ended=snapshot.local>=round.duration-3;announce.hidden=!ended;if(ended)announce.innerHTML=`<small>ROUND ${round.number}</small><strong>${round.winner===0?'HOME':'AWAY'} TEAM WINS</strong><span>${e(round.reason)}</span>`;
  const performance=root.querySelector('#performance-monitor');performance.hidden=!settings.showFps;performance.textContent=`${snapshot.fps} FPS · ${snapshot.drawCalls} calls · ${snapshot.renderer}`;
}
export function spectatorHelp() {return `<div class="dialog-padded"><div class="dialog-title"><span class="eyebrow">TAKE CONTROL OF THE CAMERA</span><h2>A front-row seat to every round.</h2><p>Every operator position and action comes from the deterministic match engine.</p></div><div class="detail-list"><div><span>Pause / resume</span><kbd>SPACE</kbd></div><div><span>Seek backward / forward 10 seconds</span><kbd>← / →</kbd></div><div><span>Toggle live scoreboard</span><kbd>TAB</kbd></div><div><span>Tactical / Free / Follow / POV / Cinematic / Broadcast</span><kbd>1 / 2 / 3 / 4 / 5 / 6</kbd></div><div><span>Select an operator</span><strong>Click model or roster row</strong></div><div><span>Free-camera orbit / pan / zoom</span><strong>Drag / right-drag / scroll</strong></div></div><p class="panel-note">Use the timeline, individual round buttons and map tabs to revisit any moment. Finishing the match commits the result to your career. You can also leave and resume later.</p></div>`;}
