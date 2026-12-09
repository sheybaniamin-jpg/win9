import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import '@fontsource/inter/latin-800.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import './styles.css';
import { createCareer } from './game/world.js';
import * as actions from './game/actions.js';
import { createCompetition } from './game/tournaments.js';
import { userTeam, getTeam, getPlayer, nextFixture, ledger } from './game/services.js';
import { ROLES, GRAPHICS } from './game/constants.js';
import { validateCareer, saveCareer, loadCareer, listSaves, deleteSave, exportCareer } from './game/persistence.js';
import { loadSettings, storeSettings, setLocale } from './ui/i18n.js';
import { shell } from './ui/layout.js';
import { dashboard } from './ui/dashboard.js';
import { teamPage, marketPage, academyPage, scoutingPage, playerDialog } from './ui/roster.js';
import { organizationPage, trainingPage, facilitiesPage, staffPage, sponsorsPage, financesPage } from './ui/organization.js';
import { competitionsPage, rankingsPage, calendarPage, matchCenterPage, statisticsPage, reportPage, newsPage, historyPage, competitionDialog } from './ui/competition.js';
import { spectatorPage, updateSpectatorHUD, spectatorHelp } from './ui/spectator.js';
import { settingsPage } from './ui/settings.js';
import * as dialogs from './ui/dialogs.js';
import { startScreen, careerSetup, clubPreview, databaseInfo } from './ui/start.js';
import { drawTacticalMap } from './ui/tactical-map.js';
import { Spectator } from './spectator/viewer.js';
import { hydrateIcons } from './ui/icons.js';
import { e, icon, crest, money, date, button } from './ui/helpers.js';

const app=document.getElementById('app'),modalRoot=document.getElementById('modal-root');
let game,viewer,busy=false,dirty=false,saveQueue=Promise.resolve(),lastFocus=null,settings=loadSettings();
const ui={start:false,saves:[],teamTab:'squad',playerFilter:{},playerPage:0,competitionFilter:'all',rankingTab:'teams',calendarOffset:0,reportId:null,replayId:null,modal:null};
setLocale(settings.language);document.documentElement.classList.toggle('reduced-motion',settings.reduceMotion);
const route=()=>location.hash.replace(/^#\/?/,'').split('?')[0]||'dashboard';
function navigate(to){ui.start=false;closeModal();if(route()===to)render();else location.hash=`/${to}`;}
function toast(message,type='success') {
  const el=document.createElement('div');el.className=`toast ${type}`;el.setAttribute('role',type==='error'?'alert':'status');el.innerHTML=`${icon(type==='error'?'circle-alert':'circle-check')}<span>${e(message)}</span><button aria-label="Dismiss notification">×</button>`;el.querySelector('button').onclick=()=>el.remove();document.getElementById('toast-root').append(el);hydrateIcons(el);setTimeout(()=>el.remove(),5500);
}
async function persistNow() {
  if(!game)return;
  const career=game;dirty=true;
  const status=document.getElementById('save-status-text');if(status)status.textContent='Saving career…';
  saveQueue=saveQueue.catch(()=>{}).then(()=>saveCareer(career));
  const thisSave=saveQueue;
  try{await thisSave;if(saveQueue===thisSave)dirty=false;const text=document.getElementById('save-status-text');if(text)text.textContent='All progress saved locally';}
  catch(error){const text=document.getElementById('save-status-text');if(text)text.textContent='Save failed · export a backup';toast('Local save failed. Export a career backup in Settings. '+error.message,'error');throw error;}
}
function openModal(content,{wide=false,compact=false,type=null,id=null}={}) {
  ui.modal={type,id,wide,compact};lastFocus=document.activeElement;modalRoot.innerHTML=`<div class="modal-backdrop"><section class="modal ${wide?'modal-wide':''} ${compact?'modal-compact':''}" role="dialog" aria-modal="true" aria-label="${e(type||'Career dialog')}"><button class="modal-close icon-button" data-action="close-modal" aria-label="Close dialog">${icon('x')}</button>${content}</section></div>`;
  app.inert=true;document.body.classList.add('modal-open');hydrateIcons(modalRoot);
  requestAnimationFrame(()=>{const target=modalRoot.querySelector('[autofocus]')||modalRoot.querySelector('input:not([type="hidden"]),select,button:not(.modal-close)')||modalRoot.querySelector('.modal-close');target?.focus();});
}
function closeModal(){modalRoot.innerHTML='';app.inert=false;document.body.classList.remove('modal-open');ui.modal=null;if(lastFocus?.isConnected)lastFocus.focus();}
function render({preserveFocus=false}={}) {
  if(!game||ui.start){app.innerHTML=startScreen(game,ui.saves);app.dataset.route='start';hydrateIcons(app);return;}
  const active=preserveFocus?document.activeElement:null,focusId=active?.id,selection=active?.selectionStart,scroll=window.scrollY;
  if(viewer){viewer.dispose();viewer=null;}
  const pages={dashboard:()=>dashboard(game),team:()=>teamPage(game,ui),transfers:()=>marketPage(game,ui),database:()=>marketPage(game,ui,true),academy:()=>academyPage(game),scouting:()=>scoutingPage(game),organization:()=>organizationPage(game),training:()=>trainingPage(game),facilities:()=>facilitiesPage(game),staff:()=>staffPage(game,ui),sponsors:()=>sponsorsPage(game),finances:()=>financesPage(game,ui),competitions:()=>competitionsPage(game,ui),rankings:()=>rankingsPage(game,ui),calendar:()=>calendarPage(game,ui),'match-center':()=>matchCenterPage(game),statistics:()=>statisticsPage(game),report:()=>reportPage(game,ui),news:()=>newsPage(game,ui),history:()=>historyPage(game),settings:()=>settingsPage(settings)};
  let currentRoute=route(),content;
  if(currentRoute==='spectator') {
    const result=ui.replayId?game.replays.find(r=>r.id===ui.replayId):game.pendingMatch;
    if(!result){navigate('match-center');return;}
    content=spectatorPage(game,result,!!ui.replayId);
  }else content=(pages[currentRoute]||pages.dashboard)();
  app.innerHTML=shell(game,currentRoute,content);app.dataset.route=currentRoute;hydrateIcons(app);
  document.querySelectorAll('[data-map-canvas]').forEach(c=>drawTacticalMap(c,game));
  if(currentRoute==='spectator') {
    const result=ui.replayId?game.replays.find(r=>r.id===ui.replayId):game.pendingMatch;
    const root=document.getElementById('page-content');
    viewer=new Spectator({canvas:document.getElementById('match-canvas'),result,settings,replay:!!ui.replayId,onUpdate:snapshot=>updateSpectatorHUD(root,result,snapshot,settings),onEnd:()=>toast(ui.replayId?'Replay complete.':'The series is over. Finish to commit the result and view your report.'),onMapChange:()=>hydrateIcons(root)});
  }
  if(preserveFocus&&focusId){const target=document.getElementById(focusId);target?.focus();if(selection!==null&&target?.setSelectionRange)try{target.setSelectionRange(selection,selection);}catch{}}
  window.scrollTo(0,scroll);
}
async function decision(fn,message,{close=true,refresh=true}={}) {
  try{const value=fn();if(close)closeModal();if(refresh)render();await persistNow();if(message)toast(typeof message==='function'?message(value):message);return value;}
  catch(error){toast(error.message,'error');return null;}
}
async function withBusy(message,fn) {
  if(busy)return;busy=true;
  const overlay=document.createElement('div');overlay.className='busy-overlay';overlay.innerHTML=`<div class="busy-indicator"><div class="busy-spinner"></div><strong>${e(message)}</strong><span>The competitive world is moving.</span></div>`;document.body.append(overlay);
  try{await new Promise(resolve=>setTimeout(resolve,45));return await fn();}
  catch(error){toast(error.message,'error');}
  finally{overlay.remove();busy=false;}
}
async function launchMatch(quick=false,fixtureId=null) {
  closeModal();await withBusy(quick?'Simulating the series…':'Preparing the server…',async()=>{
    const fixture=nextFixture(game);if(!fixture)throw new Error('No upcoming fixture. Enter a tournament first.');
    if(fixtureId&&fixture.id!==fixtureId)throw new Error('Play your earlier fixture first.');
    while(game.day<fixture.day){const result=actions.advanceDay(game);if(result.blocked)throw new Error('Another fixture must be played first.');await new Promise(resolve=>setTimeout(resolve,0));}
    const match=actions.startMatch(game,fixture.id);await persistNow();
    if(quick){actions.finishMatch(game);ui.reportId=match.id;await persistNow();navigate('report');}
    else{ui.replayId=null;navigate('spectator');}
  });
}
async function continueCareer() {
  if(game.pendingMatch){ui.replayId=null;navigate('spectator');return;}
  const fixture=nextFixture(game);if(fixture&&fixture.day<=game.day){openModal(dialogs.prepDialog(game),{type:'Match preparation',wide:true});return;}
  await withBusy('Advancing your career…',async()=>{
    const result=actions.advanceDay(game);render();await persistNow();
    if(result.fixture?.day<=game.day)openModal(dialogs.prepDialog(game),{type:'Match preparation',wide:true});
    else toast(`${date(game)} · Training, finances and the competitive world updated.`);
  });
}
async function openSaves(){try{openModal(dialogs.saveDialog(game,await listSaves()),{type:'Save and load careers',wide:true});}catch(error){toast('Save database unavailable: '+error.message,'error');}}
function downloadFile(content,name,type){const blob=new Blob([content],{type}),url=URL.createObjectURL(blob),anchor=document.createElement('a');anchor.href=url;anchor.download=name;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}

const handlers={
  'close-modal':()=>closeModal(),
  'main-menu':()=>openModal(dialogs.menuDialog(game),{type:'Main menu',compact:true}),
  'new-career':()=>openModal(careerSetup(),{type:'New career',wide:true}),
  'continue-saved':()=>{ui.start=false;navigate(game?.pendingMatch?'spectator':'dashboard');},
  'database-info':()=>openModal(databaseInfo(),{type:'Database sources',wide:true}),
  'save-menu':()=>openSaves(),
  'credits':()=>openModal(dialogs.creditsDialog(),{type:'Credits and licenses'}),
  'view-settings':()=>navigate('settings'),
  'view-transfers':()=>navigate('transfers'),
  'view-competitions':()=>navigate('competitions'),
  'toggle-sidebar':()=>document.querySelector('.app-shell').classList.toggle('sidebar-collapsed'),
  'search':()=>game&&!ui.start&&openModal(dialogs.searchDialog(game),{type:'Quick search'}),
  'notifications':()=>navigate('news'),
  'command-navigate':id=>navigate(id),
  'player':id=>openModal(playerDialog(game,id),{type:'Player profile',id,wide:true}),
  'shortlist':async id=>{game.shortlist=game.shortlist.includes(id)?game.shortlist.filter(x=>x!==id):[...game.shortlist,id];const modal=ui.modal;render({preserveFocus:true});if(modal?.type==='Player profile')openModal(playerDialog(game,id),{type:'Player profile',id,wide:true});await persistNow();toast(game.shortlist.includes(id)?'Player added to your shortlist.':'Player removed from your shortlist.');},
  'negotiate':id=>openModal(dialogs.negotiateDialog(game,id),{type:'Contract negotiations'}),
  'contract':id=>openModal(dialogs.negotiateDialog(game,id,true),{type:'Contract renewal'}),
  'promote':id=>decision(()=>actions.promotePlayer(game,id),'Development pathway updated.'),
  'release-confirm':id=>{const p=getPlayer(game,id);if(userTeam(game).lineup.includes(id)){toast('Move this player out of the starting five before releasing them.','error');return;}openModal(dialogs.confirmDialog('Part ways with '+e(p.handle)+'?',`Four-week severance: ${money(p.salary*4)}. The player will become a free agent. This decision cannot be undone.`,'release-player',id,'Release player'),{type:'Release player'});},
  'release-player':id=>decision(()=>actions.releasePlayer(game,id),'Player released. Severance has been paid.'),
  'lineup-menu':id=>openModal(dialogs.lineupDialog(game,id),{type:'Select starting lineup'}),
  'team-tab':id=>{ui.teamTab=id;render();},
  'team-tactics':()=>{ui.teamTab='tactics';navigate('team');},
  'player-page':id=>{ui.playerPage=Math.max(0,Number(id));render();},
  'scout':id=>decision(()=>actions.startScouting(game,id),'Scouting assignment started. Advance career days to receive the report.'),
  'hire-staff':id=>decision(()=>actions.hireStaff(game,id),'Specialist hired. Their expertise is now active.'),
  'fire-staff-confirm':id=>{const p=game.staff.find(p=>p.id===id);openModal(dialogs.confirmDialog('Release '+e(p.name)+'?',`Severance is four weeks of salary: ${money(p.salary*4)}. Their specialist bonus will stop immediately.`,'fire-staff',id,'Release staff'),{type:'Release staff'});},
  'fire-staff':id=>decision(()=>actions.fireStaff(game,id),'Staff agreement ended.'),
  'upgrade-facility':id=>{const f={training:['Performance center',24000],academy:['Academy hub',16000],analysis:['Analysis suite',20000],recovery:['Recovery studio',14000]}[id],cost=f[1]*game.facilities[id]**2;openModal(dialogs.confirmDialog(`Upgrade ${f[0]}?`,`A permanent upgrade to level ${game.facilities[id]+1} costs ${money(cost)} and increases daily upkeep by €28.`,'confirm-upgrade',id,'Invest '+money(cost)),{type:'Facility investment'});},
  'confirm-upgrade':id=>decision(()=>actions.upgradeFacility(game,id),'Facility upgraded. Its bonus applies immediately.'),
  'sign-sponsor':id=>decision(()=>actions.signSponsor(game,id),'Partnership signed. Your signing bonus has arrived.'),
  'register':id=>decision(()=>actions.registerCompetition(game,id),'Tournament registration confirmed.'),
  'competition':id=>openModal(competitionDialog(game,id),{type:'Tournament details',wide:true}),
  'competition-filter':id=>{ui.competitionFilter=id;render();},
  'ranking-tab':id=>{ui.rankingTab=id;render();},
  'calendar-month':id=>{ui.calendarOffset+=Number(id);render();},
  'calendar-today':()=>{ui.calendarOffset=0;ui.calendarDay=game.day;render();},
  'calendar-day':id=>{ui.calendarDay=Number(id);render();},
  'continue':()=>continueCareer(),
  'match-prep':()=>openModal(dialogs.prepDialog(game),{type:'Match preparation',wide:true}),
  'quick-match':()=>game.pendingMatch?toast('Finish the match already in progress first.','error'):openModal(dialogs.prepDialog(game,true),{type:'Quick match preparation',wide:true}),
  'launch-match':id=>launchMatch(false,id),
  'launch-quick':id=>launchMatch(true,id),
  'resume-match':()=>{ui.replayId=null;navigate('spectator');},
  'scrim-menu':()=>game.pendingMatch?toast('Finish your current match first.','error'):openModal(dialogs.scrimDialog(game),{type:'Practice match'}),
  'finish-match':()=>openModal(dialogs.confirmDialog('Commit this series result?','The series has already been fully simulated. This skips any remaining playback, applies the result to your career and opens the post-match report. The full replay stays available.','confirm-finish',game.pendingMatch?.id,'Finish & view report'),{type:'Finish series'}),
  'confirm-finish':async()=>{const result=await decision(()=>actions.finishMatch(game),null,{refresh:false});if(result){ui.reportId=result.id;navigate('report');toast('Result recorded. Your post-match report is ready.');}},
  'report':id=>{ui.reportId=id;navigate('report');},
  'replay':id=>{ui.replayId=id;navigate('spectator');},
  'article':async id=>{const item=game.news.find(n=>n.id===id);if(!item)return;item.read=true;openModal(`<article class="dialog-padded article-dialog"><span class="eyebrow">${e(item.category.toUpperCase())} · ${date(game,item.day)}</span><h2>${e(item.title)}</h2><span class="article-byline">ANGEL ESPORTS WIRE · YOUR CAREER WORLD</span><p>${e(item.body)}</p><div class="info-callout compact">${icon('radio-tower')}This story was generated by an actual event in your saved competitive world.</div></article>`,{type:'News story'});await persistNow();},
  'read-news':()=>decision(()=>{for(const item of game.news)item.read=true;},'All stories marked as read.'),
  'news-filter':id=>{ui.newsFilter=id;render();},
  'save-slot':async id=>{await saveCareer(game,id,userTeam(game).name);await openSaves();toast('Career saved to '+id.replace('-',' ')+'.');},
  'load-slot':id=>openModal(dialogs.confirmDialog('Load this career?','Your current career will be preserved in the rolling recovery slot before the selected save replaces the autosave.','confirm-load',id,'Load career'),{type:'Load career'}),
  'confirm-load':async id=>{await withBusy('Loading your career…',async()=>{const loaded=await loadCareer(id);if(!loaded)throw new Error('That save no longer exists.');if(game)await saveCareer(game,'recovery','Recovery — '+userTeam(game).name);game=loaded;ui.replayId=null;closeModal();navigate('dashboard');await persistNow();toast('Career loaded. Welcome back.');});},
  'delete-save-confirm':id=>openModal(dialogs.confirmDialog('Delete this save slot?','This permanently deletes the selected manual save. Your active career and autosave are not affected.','delete-save',id,'Delete save'),{type:'Delete save'}),
  'delete-save':async id=>{await deleteSave(id);await openSaves();toast('Save slot deleted.');},
  'export-save':()=>{exportCareer(game);toast('Career backup exported. Keep it somewhere safe.');},
  'import-save':()=>{const input=document.createElement('input');input.type='file';input.accept='.json,application/json';input.onchange=async()=>{try{const file=input.files[0];if(!file)return;if(file.size>40*1024*1024)throw new Error('Career files must be smaller than 40 MB.');const data=validateCareer(JSON.parse(await file.text()));if(game)await saveCareer(game,'recovery','Recovery — '+userTeam(game).name);game=data;closeModal();ui.replayId=null;navigate('dashboard');await persistNow();toast('Career backup imported.');}catch(error){toast('Cannot import career: '+error.message,'error');}};input.click();},
  'export-ledger':()=>{const quote=value=>'"'+String(value).replace(/"/g,'""')+'"';const rows=[['Date','Category','Description','Amount EUR','Balance EUR'],...game.ledger.map(l=>[date(game,l.day,{year:'numeric'}),l.category,/^[=+@-]/.test(l.description)?"'"+l.description:l.description,l.amount,l.balance])];downloadFile(rows.map(r=>r.map(quote).join(',')).join('\r\n'),'angel-financial-ledger.csv','text/csv;charset=utf-8');toast('Financial ledger exported.');},
  'spec-play':()=>viewer?.toggle(),
  'spec-camera':id=>viewer?.setCamera(id),
  'spec-actor':id=>viewer?.selectActor(id),
  'spec-round':id=>viewer?.selectRound(id),
  'spec-previous':()=>{if(viewer){const index=viewer.map.rounds.findLastIndex(r=>r.start<viewer.time-2);viewer.selectRound(Math.max(0,index));}},
  'spec-next':()=>{if(viewer){const index=viewer.map.rounds.findIndex(r=>r.start>viewer.time+.5);viewer.selectRound(index<0?viewer.map.rounds.length-1:index);}},
  'spec-map':id=>viewer?.selectMap(id),
  'spec-seek':id=>viewer?.seek(id),
  'spec-restart':()=>viewer?.seek(0),
  'toggle-scoreboard':()=>{const el=document.getElementById('scoreboard-overlay');if(el)el.hidden=!el.hidden;},
  'spectator-help':()=>openModal(spectatorHelp(),{type:'Spectator controls'}),
  'fullscreen':async()=>{const el=document.querySelector('.spectator-viewer');if(document.fullscreenElement)await document.exitFullscreen();else await el?.requestFullscreen();},
};
document.addEventListener('click',async event=>{
  if(event.target.classList.contains('modal-backdrop')){closeModal();return;}
  const target=event.target.closest('[data-action]');if(!target||target.disabled||busy)return;
  const fn=handlers[target.dataset.action];if(!fn)return;
  try{await fn(target.dataset.id,target,event);}catch(error){console.error(error);toast(error.message,'error');}
});
document.addEventListener('submit',async event=>{
  event.preventDefault();if(busy)return;
  const form=event.target,formId=form.getAttribute('id'),data=Object.fromEntries(new FormData(form));
  const forms={
    'organization-form':()=>actions.editOrganization(game,data),
    'training-form':()=>actions.setTraining(game,data.focus,data.intensity),
    'tactics-form':()=>actions.setTactics(game,data),
    'sign-form':()=>actions.signPlayer(game,data.id,data.salary,data.years),
    'renew-form':()=>actions.renewContract(game,data.id,data.salary,data.years),
    'lineup-form':()=>actions.setLineup(game,data.incoming,data.outgoing),
    'player-role-form':()=>{if(game.pendingMatch)throw new Error('Finish the active match first.');const p=getPlayer(game,data.id);if(p?.teamId!==game.userTeamId||!ROLES.includes(data.role))throw new Error('Invalid role assignment.');p.role=data.role;},
  };
  if(forms[formId]){await decision(forms[formId],({'sign-form':'Contract accepted. Your new player joins the first-team bench.','training-form':'Training program updated. Continue to the next day to develop your players.','tactics-form':'Playbook saved. Your instructions will shape the next series.'}[formId])||'Your decision has been saved.');return;}
  if(formId==='new-career-form') {
    await withBusy('Building your competitive world…',async()=>{
      if(data.mode==='founder'&&String(data.name).trim().length<3)throw new Error('Give your organization a name of at least three characters.');
      if(game)await saveCareer(game,'recovery','Recovery — '+userTeam(game).name);
      game=createCareer({...data,crest:Number(data.crest),tag:data.tag?.toUpperCase(),seed:Date.now()>>>0});ui.replayId=null;closeModal();navigate('dashboard');await persistNow();toast('Welcome to '+userTeam(game).name+'. Your career starts now.');
    });return;
  }
  if(formId==='scrim-form') {
    await withBusy('Reserving your practice server…',async()=>{
      if(game.pendingMatch)throw new Error('There is already a match in progress.');if(userTeam(game).balance<750)throw new Error('You need €750 to book the server.');
      const opponent=getTeam(game,data.opponent);if(!opponent||opponent.id===game.userTeamId)throw new Error('Choose a valid opponent.');
      ledger(game,-750,'Operations','Practice server & match preparation');
      const c=createCompetition({id:`practice-${game.sequence++}`,name:'Practice server',subtitle:'PLAY. LEARN. IMPROVE.',tier:4,category:'Exhibition',region:userTeam(game).region,prize:0,format:'single',bestOf:1,startDay:game.day,requiredRep:0,entryFee:0,color:'#9e89c1',maxTeams:2},[game.userTeamId,opponent.id]);
      game.competitions.push(c);actions.startMatch(game,c.matches[0].id);closeModal();ui.replayId=null;await persistNow();navigate('spectator');
    });
  }
});
document.addEventListener('input',event=>{
  const target=event.target;
  if(target.matches('[data-filter="query"]')){ui.playerFilter.query=target.value;ui.playerPage=0;render({preserveFocus:true});}
  if(target.id==='command-query'){document.getElementById('command-results').innerHTML=dialogs.searchResults(game,target.value);hydrateIcons(modalRoot);}
  if(target.id==='match-timeline')viewer?.seek(target.value);
  if(target.name==='aggression'){const value=target.closest('label').querySelector('.muted');if(value)value.textContent=target.value+'%';}
});
document.addEventListener('change',event=>{
  const target=event.target;
  if(target.dataset.filter&&target.dataset.filter!=='query'){ui.playerFilter[target.dataset.filter]=target.value;ui.playerPage=0;render({preserveFocus:true});}
  if(target.hasAttribute('data-staff-filter')){ui.staffRole=target.value;render();}
  if(target.hasAttribute('data-finance-filter')){ui.financeCategory=target.value;render();}
  if(target.id==='playback-speed')viewer?.setSpeed(target.value);
  if(target.name==='mode'&&target.closest('#new-career-form')){
    const form=target.form,founder=target.value==='founder';
    form.querySelector('[data-setup-club]').hidden=founder;form.querySelector('[data-setup-founder]').hidden=!founder;
    for(const el of form.querySelectorAll('[name="name"],[name="tag"]'))el.required=founder;
    for(const label of form.querySelectorAll('.career-mode-picker label'))label.classList.toggle('selected',label.querySelector('input').checked);
  }
  if(target.name==='teamId'&&target.closest('#new-career-form')){document.getElementById('setup-club-preview').innerHTML=clubPreview(target.value);hydrateIcons(modalRoot);}
  if(target.dataset.setting){const key=target.dataset.setting;settings[key]=target.type==='checkbox'?target.checked:['resolution','volume'].includes(key)?Number(target.value):target.value;if(key==='graphics'&&GRAPHICS[settings.graphics])Object.assign(settings,GRAPHICS[settings.graphics]);else if(['resolution','shadows','textures','effects','modelDetail'].includes(key))settings.graphics='custom';storeSettings(settings);document.documentElement.classList.toggle('reduced-motion',settings.reduceMotion);if(['graphics','language'].includes(key))render();}
});
document.addEventListener('keydown',event=>{
  const editable=event.target.matches('input,textarea,select,[contenteditable="true"]');
  if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='s'){event.preventDefault();openSaves();return;}
  if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='k'){event.preventDefault();handlers.search();return;}
  if(event.key==='Escape'&&ui.modal){event.preventDefault();closeModal();return;}
  if(ui.modal&&event.key==='Tab') {const focusable=[...modalRoot.querySelectorAll('button,input,select,textarea,a[href]')].filter(el=>!el.disabled&&el.offsetParent!==null);if(!focusable.length)return;const first=focusable[0],last=focusable.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}return;}
  if(editable||ui.modal||!viewer)return;
  if([' ','ArrowLeft','ArrowRight','Tab'].includes(event.key))event.preventDefault();
  if(event.key==='6')viewer.setCamera('broadcast');
  if(event.key===' ')viewer.toggle();if(event.key==='ArrowLeft')viewer.seek(viewer.time-10);if(event.key==='ArrowRight')viewer.seek(viewer.time+10);if(event.key==='Tab')handlers['toggle-scoreboard']();
  const index=Number(event.key)-1;if(index>=0&&index<5)viewer.setCamera(['tactical','free','follow','first-person','cinematic'][index]);
});
window.addEventListener('hashchange',()=>{if(game){if(viewer)persistNow().catch(()=>{});closeModal();render();window.scrollTo(0,0);}});
window.addEventListener('pagehide',()=>{if(game)saveCareer(game).catch(()=>{});});
window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue='';}});
setInterval(()=>{if(game?.pendingMatch&&document.visibilityState==='visible')persistNow().catch(()=>{});},20000);
async function boot(){
  try{
    game=await loadCareer();ui.saves=await listSaves();
    ui.start=!game||!location.hash||location.hash==='#/';render();
  }catch(error){
    console.error(error);game=null;ui.start=true;render();
    toast('Could not read local saves. Your stored data has not been replaced. Try importing a JSON backup. '+error.message,'error');
  }
}
boot();
