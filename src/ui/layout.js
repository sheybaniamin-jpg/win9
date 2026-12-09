import { icon, crest, e, fullDate, initials, money } from './helpers.js';
import { userTeam, nextFixture } from '../game/services.js';
import { t } from './i18n.js';
export const NAV=[
  ['CLUB MANAGEMENT',[['dashboard','layout-dashboard','Dashboard'],['team','users','First team'],['transfers','arrow-left-right','Transfers'],['training','crosshair','Training'],['scouting','radar','Scouting']]],
  ['COMPETITION',[['match-center','swords','Match center'],['competitions','trophy','Competitions'],['rankings','chart-no-axes-column-increasing','Rankings']]],
  ['ORGANIZATION',[['organization','building-2','Organization'],['academy','graduation-cap','Academy'],['staff','contact-round','Staff'],['facilities','warehouse','Facilities'],['finances','wallet','Finances'],['sponsors','handshake','Sponsors']]],
  ['WORLD',[['calendar','calendar-days','Calendar'],['database','database','Player database'],['statistics','chart-pie','Statistics'],['news','newspaper','Newsroom'],['history','history','History']]],
];
export const routeTitle = route => NAV.flatMap(([,items])=>items).find(i=>i[0]===route)?.[2]||({'settings':'Settings','spectator':'3D Spectator','report':'Match report'}[route])||'Dashboard';
export function shell(game,route,content) {
  const own=userTeam(game),next=nextFixture(game),live=!!game.pendingMatch,due=next&&next.day<=game.day;
  return `<div class="app-shell">
    <aside class="sidebar" aria-label="Main navigation">
      <button class="brand" data-action="main-menu" title="Open main menu">${crest({name:'Angel',crest:0,color:'#b699f2'},38)}<span>ANGEL<small>CS2 MANAGER</small></span><span class="brand-version">26</span></button>
      <a class="workspace-card" href="#/organization">${crest(own,32)}<span><strong>${e(own.name)}</strong><small>${t('Workspace')} · Season ${game.season}</small></span>${icon('chevrons-up-down')}</a>
      <nav class="nav-scroll">${NAV.map(([group,items])=>`<div class="nav-group"><div class="nav-label">${t(group)}</div>${items.map(([id,ico,label])=>`<a class="nav-item ${route===id||(id==='match-center'&&['spectator','report'].includes(route))?'active':''}" href="#/${id}" ${route===id?'aria-current="page"':''}>${icon(ico)}<span>${t(label)}</span>${id==='match-center'&&(live||due)?`<span class="nav-live">${live?'LIVE':'1'}</span>`:id==='transfers'?`<span class="nav-count">${game.players.filter(p=>!p.teamId).length}</span>`:id==='news'&&game.news.some(n=>!n.read)?'<span class="nav-dot"></span>':''}</a>`).join('')}</div>`).join('')}</nav>
      <div class="sidebar-footer"><button class="nav-item" data-action="save-menu">${icon('cloud-upload')}<span>${t('Save career')}</span><kbd>⌘ S</kbd></button><a class="nav-item ${route==='settings'?'active':''}" href="#/settings">${icon('settings-2')}<span>${t('Settings')}</span></a><div class="save-status"><span class="status-dot"></span><span id="save-status-text">All progress saved locally</span>${icon('shield-check')}</div></div>
    </aside>
    <div class="workspace">
      <header class="topbar"><div class="breadcrumbs"><button class="icon-button sidebar-toggle" data-action="toggle-sidebar" aria-label="Toggle navigation">${icon('panel-left-close')}</button><span>${t('Workspace')}</span>${icon('chevron-right')}<strong>${t(routeTitle(route))}</strong></div><div class="topbar-right">${!['dashboard','spectator'].includes(route)?`<button class="btn primary header-continue" data-action="continue" title="${fullDate(game)}">${live?'Resume match':due?'Match day':t('Continue')}${icon('arrow-right')}</button>`:''}<button class="search-trigger" data-action="search" aria-label="Search players and navigation">${icon('search')}<span>Quick search</span><kbd>⌘ K</kbd></button><span class="top-divider"></span><button class="notification-button icon-button" data-action="notifications" aria-label="Read organization news">${icon('bell')}${game.news.some(n=>!n.read)?'<b></b>':''}</button><button class="manager-button" data-action="main-menu"><span class="manager-avatar">${initials(game.manager)}</span><span><strong>${e(game.manager)}</strong><small>Team manager</small></span>${icon('chevron-down')}</button></div></header>
      <main id="page-content" class="page-content ${route==='spectator'?'spectator-page':''}" tabindex="-1">${content}</main>
      <footer class="workspace-footer"><span><span class="tiny-dot"></span> YOUR LEGACY STARTS WITH THE NEXT ROUND.</span><span>ANGEL CS2 MANAGER <b>EARLY ACCESS 0.1</b></span></footer>
    </div>
  </div>`;
}
export function timeControl(game) {
  const fixture=nextFixture(game);
  return `<div class="time-controls"><span class="game-date">${icon('calendar-days')}<span>${fullDate(game)}</span><small>S${game.season}</small></span><button class="btn primary continue-button" data-action="continue">${game.pendingMatch?'Return to match':fixture&&fixture.day<=game.day?'Match day':t('Continue')}${icon('arrow-right')}</button></div>`;
}
