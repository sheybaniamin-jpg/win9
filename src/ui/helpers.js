import { ROLES, ROLE_SHORT } from '../game/constants.js';
import { overall, playerRating } from '../game/stats.js';
import { getTeam } from '../game/services.js';
export const e = value => String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const icon = (name,cls='') => `<i data-lucide="${name}" class="${cls}" aria-hidden="true"></i>`;
export const money = (n,compact=false) => new Intl.NumberFormat('en-GB',{style:'currency',currency:'EUR',maximumFractionDigits:0,...(compact?{notation:'compact',maximumFractionDigits:1}:{})}).format(n||0);
export const serverMoney = n => new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n||0);
export const num = n => Math.round(n||0).toLocaleString('en');
export const date = (game,day=game.day,options={}) => new Date(Date.parse(game.startDate)+day*86400000).toLocaleDateString('en-GB',{day:'numeric',month:'short',...options,timeZone:'UTC'});
export const fullDate = (game,day=game.day) => date(game,day,{weekday:'short',year:'numeric'});
export const relativeDay = (game,day) => day===game.day?'Today':day===game.day+1?'Tomorrow':day===game.day-1?'Yesterday':day>game.day?`In ${day-game.day} days`:`${game.day-day} days ago`;
export const playerAge = p => p.isReal&&!p.ageVerified?'Unverified':`${p.age} years` ;
export const identityBadge = p => `<span class="identity-kind ${p.isReal?'':'generated'}">${p.isReal?'REAL PRO':'GENERATED'}</span>`;
export function safeSource(value){try{const u=new URL(value);return u.protocol==='https:'&&['skinory.io','vitality.gg'].includes(u.hostname)?e(u.href):'https://skinory.io/en/pro-teams-cs2';}catch{return 'https://skinory.io/en/pro-teams-cs2';}}
export const initials = name => String(name).split(' ').map(s=>s[0]).slice(0,2).join('');
export const flag = (code) => `<span class="flag" title="${e(code)}">${String(code||'UN').toUpperCase().replace(/./g,c=>String.fromCodePoint(127397+c.charCodeAt(0)))}</span>`;
export const badge = (text,type='') => `<span class="badge ${type}">${e(text)}</span>`;
export const link = (route,text,cls='text-link') => `<a href="#/${route}" class="${cls}">${text}${icon('arrow-up-right')}</a>`;
export function button(text,action,cls='secondary',attrs='') {return `<button class="btn ${cls}" data-action="${action}" ${attrs}>${text}</button>`;}
export function crest(team,size=42,extra='') {
  const paths=[
    '<path d="m24 5 7 15 15-8-7 17-11 3-4 12-4-12-11-3-7-17 15 8z"/><path d="m24 17 5 13-5-3-5 3z" fill="var(--crest-bg,#17171f)"/>',
    '<path d="m24 3 18 10-4 23-14 10L10 36 6 13zm0 10L13 20l5 15 6-6 6 6 5-15z"/>',
    '<path d="m6 6 18 10L42 6 32 36l-8 10-8-10zm18 18-5-3 5 12 5-12z"/>',
    '<path d="m24 3 5 14 15 1-12 10 4 16-12-9-12 9 4-16L4 18l15-1z"/><path d="m24 15 3 9-3 7-3-7z" fill="var(--crest-bg,#17171f)"/>',
    '<path d="m7 9 17-6 17 6v15L24 46 7 24zm8 7 9 16 9-16-9 7z"/>',
    '<path d="m24 3 20 12v21L24 46 4 36V15zm0 9-11 8 11 17 11-17-11 5z"/>',
  ];
  const color=/^#[\da-f]{6}$/i.test(team?.color)?team.color:'#a582ed';
  return `<span class="team-crest ${extra}" style="--team-color:${color};width:${size}px;height:${size}px"><svg viewBox="0 0 48 48" fill="currentColor" role="img" aria-label="${e(team?.name||'Angel')} original symbol (not an official logo)">${paths[(team?.crest||0)%paths.length]}</svg></span>`;
}
export function portrait(p) {
  if(p.isReal)return `<svg class="portrait" viewBox="0 0 160 170" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Anonymous silhouette, not a likeness of ${e(p.handle)}"><path fill="#a386d9" opacity=".09" d="M6 170 45 4h74l36 166Z"/><path fill="#4a4357" d="M14 170v-31q0-20 39-30l9-6v-9Q47 86 47 59q0-31 33-31t33 31q0 27-15 35v9l9 6q39 10 39 30v31Z"/><path fill="#25222e" d="m53 109 27 18 27-18 6 61H47Z"/><text x="80" y="155" text-anchor="middle" fill="#a296b6" font-family="sans-serif" font-size="6" letter-spacing="2">NO PHOTO · REAL IDENTITY</text></svg>`;
  const seed=p.portrait||1;
  const skins=['#bf9179','#daa990','#b17c62','#95684f','#d1a78b','#a27255'];
  const skin=skins[seed%skins.length],hair=['#201d21','#3c2d27','#71523c','#292323','#514133'][Math.floor(seed/3)%5];
  const haircuts=[`M56 55 Q49 23 78 22 Q113 19 108 61 L101 48 94 37 63 44Z`,`M52 58 51 36 64 24 91 24 109 36 109 61 101 41 60 46Z`,`M54 58 Q43 29 68 26 Q84 13 105 31 L110 61 100 48 96 36 62 41Z`];
  return `<svg class="portrait" viewBox="0 0 160 170" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Original illustration of ${e(p.handle)}">
    <defs><linearGradient id="j${e(p.id)}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#353341"/><stop offset="1" stop-color="#15151e"/></linearGradient><linearGradient id="f${e(p.id)}"><stop stop-color="${skin}"/><stop offset="1" stop-color="${skin}" stop-opacity=".7"/></linearGradient></defs>
    <path fill="#a386d9" opacity=".07" d="M6 170 45 4h74l36 166Z"/>
    <path fill="url(#j${e(p.id)})" d="m2 170 9-47q5-18 45-23h48q40 5 45 23l9 47Z"/>
    <path fill="${skin}" d="m66 85-3 18 17 13 18-13-4-18Z"/>
    <path fill="#191922" d="m62 98 18 17 19-17 6 5-25 23-25-23Z"/>
    <path fill="url(#f${e(p.id)})" d="M55 47q0-23 25-23t26 24l-3 33-11 17-13 6-13-9-10-15Z"/>
    <path fill="${skin}" d="m54 57-5 1 2 17 6 3m48-21 6 1-2 17-6 3"/>
    <path fill="${hair}" d="${haircuts[seed%3].replace(/^M/,'M')}"/>
    <path d="m63 61 9-1m16 0 9 1" stroke="#3a2c2a" stroke-width="2.2" stroke-linecap="round"/>
    <path d="m64 65 7 0m19 0 7 0" stroke="#29262a" stroke-width="1.4"/>
    <path d="m80 66-3 13 6 1m-11 8q8 3 16-1" stroke="#6f4b40" stroke-width="1.5" fill="none" stroke-linecap="round"/>
    <path fill="${hair}" opacity="${seed%2?.25:0}" d="m58 75 7 12 14 8 15-8 9-12-4 17-19 13-17-11Z"/>
    <path d="m24 118 18 52m94-52-18 52" stroke="#9b7bcc" stroke-width="2.5" opacity=".6"/>
    <path fill="#bca4ee" opacity=".8" d="m114 124 3 7 7-4-4 8-5 1-2 6-2-6-5-1-4-8 8 4z"/>
    <path fill="#9d8db8" opacity=".4" d="M53 139h44v2H53zm6 7h32v2H59z"/>
  </svg>`;
}
export function playerCell(p,game,small=false) {return `<button class="player-cell ${small?'small':''}" data-action="player" data-id="${e(p.id)}"><span class="mini-avatar">${initials(p.name)}</span><span><strong>${e(p.handle)} ${identityBadge(p)}</strong><small>${flag(p.nationality)} ${small?e(p.name):e(ROLE_SHORT[p.role]||p.role)}</small></span></button>`;}
export const rating = n => `<span class="rating ${n>=85?'elite':n>=75?'good':n>=65?'normal':'low'}">${Math.round(n)}</span>`;
export const formDots = (form,limit=5) => `<span class="form-dots">${form.slice(-limit).map(x=>`<span class="${x==='W'?'win':'loss'}">${x}</span>`).join('')}${Array.from({length:Math.max(0,limit-form.length)},()=>'<span class="unknown">–</span>').join('')}</span>`;
export function heading(eyebrow,title,subtitle,actions='') {return `<div class="page-heading"><div>${eyebrow?`<div class="eyebrow">${eyebrow}</div>`:''}<h1>${title}</h1><p>${subtitle}</p></div><div class="heading-actions">${actions}</div></div>`;}
export function panel(title,content,action='',cls='') {return `<section class="panel ${cls}"><div class="panel-heading"><h2>${title}</h2>${action}</div>${content}</section>`;}
export function empty(title,description,action='') {return `<div class="empty-state">${icon('scan-face')}<h3>${title}</h3><p>${description}</p>${action}</div>`;}
export function sparkline(values,color='#aa87ed',height=42,area=false) {
  if(!values.length)values=[0,0];
  const w=400,h=height,min=Math.min(...values)*.95,max=Math.max(...values)*1.05,range=max-min||1;
  const pts=values.map((v,i)=>`${i/(values.length-1||1)*w},${h-8-(v-min)/range*(h-16)}`);
  return `<svg class="sparkline" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-label="Financial trend" role="img">${area?`<path d="M0 ${h} L${pts.join(' L')} L${w} ${h}Z" fill="${color}" opacity=".1"/>`:''}<polyline points="${pts.join(' ')}" fill="none" stroke="${color}" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>`;
}
export const progress = (value,color='') => `<span class="progress ${color}"><span style="width:${clampPercent(value)}%"></span></span>`;
const clampPercent = v => Math.max(0,Math.min(100,Number(v)||0));
export function statCard(label,value,sub,ico='activity',cls='') {return `<div class="stat-card ${cls}"><div class="stat-label">${label}${icon(ico)}</div><div class="stat-value">${value}</div><div class="stat-sub">${sub}</div></div>`;}
export function roleOptions(selected='') {return ROLES.map(r=>`<option ${r===selected?'selected':''} value="${e(r)}">${e(r)}</option>`).join('');}
export function playerTable(players,game,actions=true) {
  return `<div class="table-scroll"><table class="data-table"><thead><tr><th>Player</th><th>Age</th><th>Role</th><th>OVR</th><th>Potential</th><th>Organization</th><th>Value</th>${actions?'<th></th>':''}</tr></thead><tbody>${players.map(p=>`<tr><td>${playerCell(p,game,true)}</td><td>${p.isReal&&!p.ageVerified?'—':p.age}</td><td><span class="muted">${e(ROLE_SHORT[p.role]||p.role)}</span></td><td>${rating(overall(p))}</td><td><span class="potential">${p.known||game.reports[p.id]?p.potential:`${Math.max(overall(p),p.potential-10)}–${Math.min(99,p.potential+5)}`}</span></td><td><span class="table-team">${p.teamId?crest(getTeam(game,p.teamId),22):icon('user-round')}${e(getTeam(game,p.teamId)?.name||'Free agent')}</span></td><td>${money(p.value,true)}</td>${actions?`<td>${button(icon(game.shortlist.includes(p.id)?'bookmark-check':'bookmark'),'shortlist','icon-button',`data-id="${e(p.id)}" aria-label="${game.shortlist.includes(p.id)?'Remove from':'Add to'} shortlist"`)}</td>`:''}</tr>`).join('')}</tbody></table></div>`;
}
export const metric = (value,label) => `<div class="metric"><strong>${value}</strong><span>${label}</span></div>`;
export function ratingText(p) {return p.stats.rounds?playerRating(p.stats).toFixed(2):'—';}
