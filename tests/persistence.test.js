import 'fake-indexeddb/auto';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCareer } from '../src/game/world.js';
import { saveCareer, loadCareer, listSaves, deleteSave, validateCareer } from '../src/game/persistence.js';
import { advanceDay, startMatch } from '../src/game/actions.js';

test('IndexedDB stores independent named slots and summaries transactionally',async()=>{
  const game=createCareer({seed:313,mode:'founder'});await saveCareer(game,'slot-1','First story');
  game.teams[0].name='Second story';await saveCareer(game,'slot-2','Second story');
  const first=await loadCareer('slot-1');assert.equal(first.teams[0].name,'Angel Esports');assert.equal((await loadCareer('slot-2')).teams[0].name,'Second story');
  const saves=await listSaves();assert.equal(saves.length,2);assert.ok(saves.every(s=>s.data===undefined));assert.equal(saves.find(s=>s.id==='slot-1').summary.balance,428500);
  await deleteSave('slot-2');assert.equal(await loadCareer('slot-2'),null);
});
test('autosave preserves a pending match, exact replay frames and timeline progress',async()=>{
  const game=createCareer({seed:672});advanceDay(game);const match=startMatch(game);match.playback={map:0,time:21.5,speed:4};
  await saveCareer(game);const loaded=await loadCareer();assert.deepEqual(loaded.pendingMatch,match);assert.equal(loaded.pendingMatch.playback.time,21.5);assert.deepEqual(loaded.ledger,game.ledger);
});
test('invalid versions, lineups, numeric fields and foreign saves fail validation',()=>{
  assert.throws(()=>validateCareer({}),/supported/);const game=createCareer({seed:110});game.teams[0].lineup[1]=game.teams[0].lineup[0];assert.throws(()=>validateCareer(game),/lineup/);
  const other=createCareer({seed:111});other.teams[0].balance=NaN;assert.throws(()=>validateCareer(other),/organization/);
});
test('imports reject missing attributes, duplicate IDs, cross-owned rosters and unsafe names',()=>{
  const original=createCareer({seed:311});
  const missing=structuredClone(original);delete missing.players[0].attributes.aim;assert.throws(()=>validateCareer(missing),/attributes/);
  const duplicate=structuredClone(original);duplicate.players[1].id=duplicate.players[0].id;assert.throws(()=>validateCareer(duplicate),/Duplicate/);
  const foreign=structuredClone(original);foreign.teams[0].lineup[0]=foreign.teams[1].lineup[0];assert.throws(()=>validateCareer(foreign),/ownership/);
  const unsafe=structuredClone(original);unsafe.players[0].handle='<img onerror=alert(1)>';assert.throws(()=>validateCareer(unsafe),/profile/);
  const legacy=structuredClone(original);delete legacy.careerResults;assert.equal(validateCareer(legacy).careerResults.length,0);
});
