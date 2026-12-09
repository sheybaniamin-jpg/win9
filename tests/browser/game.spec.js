import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

async function readSave(page,id='autosave') {
  return page.evaluate(id=>new Promise((resolve,reject)=>{
    const open=indexedDB.open('angel-cs2-manager',1);open.onerror=()=>reject(open.error);open.onsuccess=()=>{const db=open.result,tx=db.transaction('saves','readonly'),get=tx.objectStore('saves').get(id);get.onsuccess=()=>resolve(get.result?.data);get.onerror=()=>reject(get.error);tx.oncomplete=()=>db.close();};
  }),id);
}
async function boot(page){
  await page.goto('/');await expect(page.locator('[data-start-screen]')).toBeVisible();
  await action(page,'new-career');await page.locator('#new-career-form [name="manager"]').fill('Alex Carter');
  await page.locator('.career-mode-picker label:has(input[value="founder"])').click();
  await page.locator('#new-career-form button[type="submit"]').click();
  await expect(page.locator('.next-match-hero')).toBeVisible();await expect.poll(async()=>!!await readSave(page)).toBe(true);
}
async function go(page,route){await page.goto('/#/'+route);await expect(page.locator('#app')).toHaveAttribute('data-route',route);}
async function action(page,name,id){await page.locator(`[data-action="${name}"]${id?`[data-id="${id}"]`:''}`).first().click();}

test('every management destination renders connected data with no page exceptions',async({page})=>{
  const errors=[];page.on('pageerror',error=>errors.push(error.message));await boot(page);
  for(const route of ['team','academy','transfers','database','scouting','staff','training','facilities','finances','sponsors','competitions','calendar','rankings','statistics','news','history','organization','settings','match-center']){
    await go(page,route);await expect(page.locator('h1')).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
  await action(page,'search');await page.locator('#command-query').fill('n0va');await expect(page.locator('.command-result-list')).toContainText('n0va');await action(page,'player','p-0');await expect(page.locator('.profile-identity h2')).toHaveText('n0va');await page.keyboard.press('Escape');
  expect(errors).toEqual([]);
});

test('salary negotiation, lineup selection, training, sponsors and save slots are functional',async({page})=>{
  await boot(page);const original=await readSave(page);
  await go(page,'transfers');await page.locator('[data-filter="type"]').selectOption('free');
  const playerButton=page.locator('.data-table .player-cell').first(),id=await playerButton.getAttribute('data-id');
  await playerButton.click();await action(page,'negotiate',id);
  const salary=Number(await page.locator('#sign-form [name="salary"]').inputValue());
  await page.locator('#sign-form [name="salary"]').fill('250');await page.locator('#sign-form button[type="submit"]').click();await expect(page.locator('.toast.error').last()).toContainText('rejected');
  await page.locator('#sign-form [name="salary"]').fill(String(salary));await page.locator('#sign-form button[type="submit"]').click();
  await expect.poll(async()=>!!(await readSave(page)).teams[0].roster.includes(id)).toBe(true);
  let saved=await readSave(page);expect(saved.teams[0].balance).toBe(original.teams[0].balance-salary*2);
  await go(page,'team');await action(page,'lineup-menu',id);await page.locator('#lineup-form button[type="submit"]').click();
  await expect.poll(async()=>(await readSave(page)).teams[0].lineup.includes(id)).toBe(true);
  await go(page,'training');await page.locator('.training-card:has(input[value="aim"])').click();await page.locator('#training-form button[type="submit"]').click();
  await expect.poll(async()=>(await readSave(page)).training.focus).toBe('aim');
  await go(page,'sponsors');await action(page,'sign-sponsor','pulse');await expect.poll(async()=>(await readSave(page)).sponsors.length).toBe(2);
  await action(page,'save-menu');await action(page,'save-slot','slot-1');await expect.poll(async()=>!!await readSave(page,'slot-1')).toBe(true);
  await page.keyboard.press('Escape');await page.reload();await expect(page.locator('h1')).toBeVisible();saved=await readSave(page);expect(saved.teams[0].lineup).toContain(id);expect(saved.training.focus).toBe('aim');
});

test('3D match events, ten GLB operators, cameras, replay controls and result persistence',async({page})=>{
  test.setTimeout(150000);const errors=[];page.on('pageerror',error=>errors.push(error.message));await boot(page);await action(page,'match-prep');await action(page,'launch-match');
  await expect(page.locator('#match-canvas')).toHaveAttribute('data-status','ready',{timeout:60000});
  await expect(page.locator('#match-canvas')).toHaveAttribute('data-renderer','webgl');await expect(page.locator('#match-canvas')).toHaveAttribute('data-textures','18');await expect(page.locator('#match-canvas')).toHaveAttribute('data-texture-errors','0');await expect(page.locator('#match-canvas')).toHaveAttribute('data-operator','textured-uv-glb');await expect(page.locator('#match-canvas')).toHaveAttribute('data-camera','broadcast');await expect(page.locator('#match-canvas')).toHaveAttribute('data-players','10');
  await action(page,'spec-play');await expect(page.locator('[data-action="spec-play"]')).toHaveAttribute('aria-label','Resume playback');
  await page.locator('#match-timeline').fill('28');await page.locator('#match-timeline').dispatchEvent('input');await expect(page.locator('#playback-elapsed')).toHaveText('00:28');
  await expect(page.locator('#event-history')).not.toContainText('Waiting');
  for(const camera of ['free','follow','first-person','cinematic','tactical','broadcast']){await action(page,'spec-camera',camera);await expect(page.locator(`[data-action="spec-camera"][data-id="${camera}"]`)).toHaveClass('active');}
  await page.locator('#playback-speed').selectOption('8');await action(page,'spec-round','4');await expect(page.locator('#round-counter')).toContainText('ROUND 5');
  await action(page,'toggle-scoreboard');await expect(page.locator('#scoreboard-overlay')).toBeVisible();expect(await page.locator('[data-scoreboard-actor]').count()).toBe(10);await action(page,'toggle-scoreboard');
  await action(page,'finish-match');await action(page,'confirm-finish');await expect(page.locator('.report-hero')).toBeVisible();expect(await page.locator('.statistics-table tbody tr').count()).toBe(10);
  const completed=await readSave(page);expect(completed.pendingMatch).toBe(null);expect(completed.replays.length).toBe(1);expect(completed.careerResults.length).toBe(1);
  await page.reload();await expect(page.locator('.report-hero')).toBeVisible();await action(page,'replay');await expect(page.locator('#match-canvas')).toHaveAttribute('data-players','10',{timeout:60000});
  expect(errors).toEqual([]);
});

test('new organization creation keeps a loadable recovery checkpoint',async({page})=>{
  await boot(page);await action(page,'main-menu');await action(page,'new-career');
  await page.locator('#new-career-form [name="manager"]').fill('Alex Carter');await page.locator('.career-mode-picker label:has(input[value="founder"])').click();
  await page.locator('#new-career-form [name="name"]').fill('Limburg Angels');await page.locator('#new-career-form [name="tag"]').fill('LAG');await page.locator('#new-career-form button[type="submit"]').click();
  await expect(page.locator('.workspace-card strong')).toHaveText('Limburg Angels');await expect.poll(async()=>(await readSave(page)).teams[0].name).toBe('Limburg Angels');expect((await readSave(page,'recovery')).teams[0].name).toBe('Angel Esports');
  await action(page,'save-menu');await expect(page.locator('.save-slot')).toHaveCount(5);await action(page,'load-slot','recovery');await action(page,'confirm-load');await expect(page.locator('.workspace-card strong')).toHaveText('Angel Esports');
});

test('settings persist and Persian navigation is a genuine RTL preview',async({page})=>{
  await boot(page);await go(page,'settings');await page.locator('[data-setting="graphics"]').selectOption('low');await expect(page.locator('[data-setting="resolution"]')).toHaveValue('0.75');await page.locator('[data-setting="language"]').selectOption('fa');await expect(page.locator('html')).toHaveAttribute('dir','rtl');
  await page.reload();await expect(page.locator('html')).toHaveAttribute('dir','rtl');await expect(page.locator('a[href="#/team"]').first()).toContainText('تیم اصلی');await expect(page.locator('[data-setting="graphics"]')).toHaveValue('low');
});

test('narrow layout keeps the dashboard and market usable without page overflow',async({page})=>{
  await page.setViewportSize({width:390,height:844});await boot(page);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await go(page,'transfers');expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.locator('#player-query').fill('flux');await expect(page.locator('.data-table')).toBeVisible();
});

test('when WebGL is unavailable actual simulation still has tactical playback',async({page})=>{
  await page.addInitScript(()=>{const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){if(type==='webgl'||type==='webgl2'||type==='experimental-webgl')return null;return original.call(this,type,...args);};});
  await boot(page);await action(page,'match-prep');await action(page,'launch-match');await expect(page.locator('#match-canvas')).toHaveAttribute('data-renderer','tactical');await expect(page.locator('#renderer-notice')).toBeVisible();await action(page,'spec-play');await page.locator('#match-timeline').fill('20');await page.locator('#match-timeline').dispatchEvent('input');await expect(page.locator('#playback-elapsed')).toHaveText('00:20');
});

test('identity, renewals, tactical instructions and JSON backups round-trip through the UI',async({page})=>{
  const errors=[];page.on('pageerror',error=>errors.push(error.message));await boot(page);
  await go(page,'organization');
  await page.locator('#organization-form [name="name"]').fill('Angel Protocol');
  await page.locator('#organization-form [name="tag"]').fill('APRO');
  await page.locator('#organization-form [name="motto"]').fill('Every round matters.');
  await page.locator('#organization-form [name="color"]').fill('#905fea');
  await page.locator('#organization-form button[type="submit"]').click();
  await expect.poll(async()=>(await readSave(page)).teams[0].name).toBe('Angel Protocol');

  await go(page,'team');await action(page,'player','p-0');await action(page,'contract','p-0');
  const salary=Number(await page.locator('#renew-form [name="salary"]').inputValue())+100;
  await page.locator('#renew-form [name="salary"]').fill(String(salary));
  await page.locator('#renew-form [name="years"]').selectOption('2');
  await page.locator('#renew-form button[type="submit"]').click();
  await expect.poll(async()=>(await readSave(page)).players[0].contractUntil).toBe(730);
  expect((await readSave(page)).players[0].salary).toBe(salary);

  await action(page,'team-tab','tactics');
  await page.locator('.tactic-option:has(input[value="fake"])').click();
  await page.locator('#tactics-form [name="defense"]').selectOption('retake');
  await page.locator('#tactics-form [name="economy"]').selectOption('conserve');
  await page.locator('#tactics-form [name="aggression"]').fill('72');
  await page.locator('#tactics-form button[type="submit"]').click();
  await expect.poll(async()=>(await readSave(page)).tactics.attack).toBe('fake');
  expect((await readSave(page)).tactics).toEqual({attack:'fake',defense:'retake',economy:'conserve',aggression:72});

  await go(page,'settings');const downloadPromise=page.waitForEvent('download');await action(page,'export-save');
  const download=await downloadPromise,backup=await readFile(await download.path());
  expect(JSON.parse(backup).teams[0].name).toBe('Angel Protocol');

  await go(page,'organization');await page.locator('#organization-form [name="name"]').fill('Temporary Identity');
  await page.locator('#organization-form button[type="submit"]').click();
  await expect.poll(async()=>(await readSave(page)).teams[0].name).toBe('Temporary Identity');
  await go(page,'settings');
  const chooserPromise=page.waitForEvent('filechooser');await action(page,'import-save');
  await (await chooserPromise).setFiles({name:'career.json',mimeType:'application/json',buffer:backup});
  await expect(page.locator('.workspace-card strong')).toHaveText('Angel Protocol');
  await expect.poll(async()=>(await readSave(page)).players[0].salary).toBe(salary);
  expect((await readSave(page,'recovery')).teams[0].name).toBe('Temporary Identity');

  await go(page,'settings');const invalidChooser=page.waitForEvent('filechooser');await action(page,'import-save');
  await (await invalidChooser).setFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{"version":999}')});
  await expect(page.locator('.toast.error').last()).toContainText('Cannot import career');
  expect((await readSave(page)).teams[0].name).toBe('Angel Protocol');expect(errors).toEqual([]);
});


test('first launch has no demo save; a real-club career begins with zero played matches',async({page})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/');
  await expect(page.locator('[data-start-screen]')).toBeVisible();expect(await readSave(page)).toBeUndefined();
  await action(page,'new-career');await expect(page.locator('[name="mode"][value="club"]')).toBeChecked();
  await page.locator('[name="manager"]').fill('Day One Manager');
  await page.locator('[name="teamId"]').selectOption('real-natus-vincere');await expect(page.locator('#setup-club-preview')).toContainText('Aleksib');
  await page.locator('[name="teamId"]').selectOption('real-vitality');await expect(page.locator('#setup-club-preview')).toContainText('ZywOo');
  await page.locator('#new-career-form button[type="submit"]').click();await expect(page.locator('h1')).toHaveText('Your first day, Manager.');
  await expect.poll(async()=>(await readSave(page))?.teams[0].name).toBe('Team Vitality');
  const g=await readSave(page);expect(g.day).toBe(0);expect(g.startDate).toBe('2026-12-09');expect(g.careerResults).toEqual([]);expect(g.results).toEqual([]);expect(g.replays).toEqual([]);expect(g.teams[0].form).toEqual([]);expect(g.players.every(p=>p.stats.rounds===0)).toBe(true);
  expect(g.teams[0].lineup.map(id=>g.players.find(p=>p.id===id).handle)).toEqual(['apEX','ZywOo','flameZ','mezii','ropz']);
  await go(page,'database');await expect(page.locator('[data-filter="origin"]')).toHaveValue('real');
  await page.locator('#player-query').fill('ZywOo');await expect(page.locator('.data-table')).toContainText('REAL PRO');
  await action(page,'player','pro-zywoo');await expect(page.locator('.profile-provenance')).toContainText('Skinory');await expect(page.locator('.profile-identity')).toContainText('Mathieu Herbaut');await page.keyboard.press('Escape');
  await page.locator('[data-filter="origin"]').selectOption('generated');await page.locator('#player-query').fill('');await expect(page.locator('.data-table')).toContainText('GENERATED');
  await action(page,'database-info');await expect(page.locator('.modal')).toContainText('not a live service');await page.keyboard.press('Escape');
  await page.goto('/');await expect(page.locator('[data-action="continue-saved"]')).toBeVisible();await action(page,'continue-saved');await expect(page.locator('.workspace-card strong')).toHaveText('Team Vitality');expect(errors).toEqual([]);
});
