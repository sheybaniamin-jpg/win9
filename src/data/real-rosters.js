// Roster data adapted from Skinory, CC BY-SA 4.0. See DATABASE.md.
// Observed 2026-12-09; this is an offline snapshot, NOT a live roster feed.
// Roles below are game assignments. Unverified biographies are deliberately absent.
export const REAL_DATABASE = Object.freeze({
  id:'real-rosters-2026-12-09', title:'Real-world Counter-Strike roster snapshot',
  observedAt:'2026-12-09', rankingsDate:'2026-12-07',
  source:'https://skinory.io/en/pro-teams-cs2', author:'Skinory',
  license:'CC BY-SA 4.0', licenseUrl:'https://creativecommons.org/licenses/by-sa/4.0/',
  note:'Names and starting affiliations are sourced. Attributes, roles, ages without verified birth dates, finances, contracts, ELO and all career outcomes are simulation estimates. Generated prospects are not real professionals.',
});
const rows=[
  ['mouz','MOUZ','MOUZ','Europe','#e64c64',1,1959,'torzsi|xertioN|Spinx|xelex|PR','xertioN','torzsi','sycrone'],
  ['furia','FURIA','FUR','Americas','#c6cbd2',2,1938,'yuurih|KSCERATO|FalleN|molodoy|YEKINDAR','FalleN','molodoy','sidde'],
  ['vitality','Team Vitality','VIT','Europe','#f2cb45',3,1863,'apEX|ZywOo|flameZ|mezii|ropz','apEX','ZywOo','XTQZZZ'],
  ['betboom','BetBoom Team','BB','CIS','#ec4768',4,1846,'s1ren|zorte|Magnojez|Boombl4|d1Ledez','Boombl4','zorte','Fierce'],
  ['spirit','Team Spirit','TS','CIS','#9bceb4',5,1845,'magixx|zont1x|donk|sh1ro|tN1R','magixx','sh1ro','hally'],
  ['aurora','Aurora Gaming','AUR','Europe','#62c5df',6,1790,'XANTARES|Wicadia|woxic|Jimpphat|kyxsan','kyxsan','woxic','ashhh'],
  ['natus-vincere','Natus Vincere','NAVI','Europe','#efda4e',7,1762,'b1t|Aleksib|iM|w0nderful|makazze','Aleksib','w0nderful','B1ad3'],
  ['falcons','Team Falcons','FAL','Europe','#69b399',8,1740,'NiKo|TeSeS|m0NESY|kyousuke|karrigan','karrigan','m0NESY','zonic'],
  ['the-mongolz','The MongolZ','MGLZ','Asia-Pacific','#dbbc82',9,1716,'bLitz|Techno4K|910|cobrazera|nin9','bLitz','910','maaRaa'],
  ['fut','FUT Esports','FUT','Europe','#d8596d',10,1678,'dem0n|Krabeni|dziugss|xfl0ud|SunPayus','Krabeni','SunPayus',null],
  ['g2','G2 Esports','G2','Europe','#d0d2d9',11,1643,'huNter-|HeavyGod|matys|NertZ|r1nkle','huNter-','r1nkle','sAw'],
  ['nemiga','Nemiga Gaming','NMG','CIS','#e36983',12,1626,'khaN|SYPH0|KaiR0N-|robo|Xant3r','robo','khaN',null],
  ['1win','1w Team','1W','CIS','#7da8ed',13,1600,'nafany|Ax1Le|ArtFr0st|fame|BELCHONOKK','nafany','ArtFr0st',null],
  ['ninjas-in-pyjamas','Ninjas in Pyjamas','NIP','Europe','#d5e67e',14,1574,'sjuush|xKacpersky|stavn|Krimbo|adamb','sjuush','stavn',null],
  ['parivision','PARIVISION','PARI','CIS','#79c5c6',15,1567,'Jame|xiELO|zweih|FL1T|HObbit','Jame','Jame',null],
  ['legacy','Legacy','LGCY','Americas','#d5bc78',16,1557,'latto|dumau|arT|try|ksloks','arT','try',null],
  // Astralis had only four listed active players when researched; do not invent a fifth.
  ['100-thieves','100 Thieves','100T','Europe','#d96075',18,1541,'rain|poiii|sirah|dev1ce|Gizmy','Gizmy','dev1ce',null],
  ['liquid','Team Liquid','TL','Americas','#9ab5dc',19,1528,'NAF|EliGE|malbsMd|Jorko|JT','JT','Jorko',null],
  ['big','BIG','BIG','Europe','#d2d2db',20,1503,'tabseN|JDC|gr1ks|blameF|faveN','tabseN','gr1ks',null],
  ['mibr','MIBR','MIBR','Americas','#91a8d0',21,1488,'insani|LNZ|venomzera|nqz|tomaszin','LNZ','nqz',null],
  ['fnatic','Fnatic','FNC','Europe','#e99655',22,1478,'fear|jambo|jackasmo|cairne|mazay','fear','jambo',null],
  ['b8','B8','B8','Europe','#b8b8cb',23,1453,'npl|esenthial|alex666|kensizor|s1zzi','npl','s1zzi',null],
  ['heroic','HEROIC','HERO','Europe','#d46c77',24,1453,'nilo|Chr1zN|susp|Martinez|Brollan','Chr1zN','Martinez',null],
  ['flyquest','FlyQuest','FLY','Asia-Pacific','#abd4a3',25,1452,'INS|Vexite|nettik|jks|aliStair','INS','aliStair',null],
  ['eternal-fire','Eternal Fire','EF','Europe','#93b1d7',26,1450,'jottAAA|regali|MisteM|Kvem|soulfly','MisteM','regali',null],
  ['hotu','HOTU','HOTU','CIS','#93b6da',27,1438,'mizu|kade0|frontales|n0rb3r7|dwushka','mizu','frontales',null],
  ['m80','M80','M80','Americas','#d1bf85',28,1404,'Swisher|slaxz-|s1n|Lake|JBa','s1n','slaxz-',null],
  ['sinners','SINNERS Esports','SIN','Europe','#bf8d9b',29,1401,'beastik|SHOCK|kisserek|stressarN|MoDo','beastik','MoDo',null],
  ['luminosity','Luminosity Gaming','LG','Europe','#82b9e8',30,1400,'afro|AZUWU|Rainwaker|lux|yxngstxr','lux','afro',null],
  ['faze','FaZe Clan','FAZE','Europe','#d66b73',31,1393,'frozen|jcobbb|Twistzz|JBOEN|Neityu','Twistzz','JBOEN',null],
  ['imperial','Imperial Esports','IMP','Americas','#89bd95',36,1357,'VINI|noway|chelo|decenty|saadzin','VINI','saadzin','tacitus'],
  ['virtus-pro','Virtus.pro','VP','CIS','#dfad76',33,1377,'tO0RO|b1st|mir|AquaRS|Patsi','mir','b1st',null],
];
// Only biographies actually read from the linked team profiles are included.
// No generated full names or guessed nationalities are presented as verified facts.
const bios={
  apEX:['Dan Madesclaire','FR','France'],ZywOo:['Mathieu Herbaut','FR','France'],flameZ:['Shahar Shushan','IL','Israel'],mezii:['William Merriman','GB','United Kingdom'],ropz:['Robin Kool','EE','Estonia'],
  NiKo:['Nikola Kovač','BA','Bosnia & Herzegovina'],TeSeS:['René Madsen','DK','Denmark'],m0NESY:['Ilya Osipov','RU','Russia'],kyousuke:['Maksim Lukin','RU','Russia'],karrigan:['Finn Andersen','DK','Denmark'],
  b1t:['Valerii Vakhovskyi','UA','Ukraine'],Aleksib:['Aleksi Virolainen','FI','Finland'],iM:['Mihai Ivan','RO','Romania'],w0nderful:['Ihor Zhdanov','UA','Ukraine'],makazze:['Drin Shaqiri','XK','Kosovo'],
  magixx:['Boris Vorobyev','RU','Russia'],zont1x:['Myroslav Plakhotia','UA','Ukraine'],donk:['Danil Kryshkovets','RU','Russia'],sh1ro:['Dmitriy Sokolov','RU','Russia'],tN1R:['Andrey Tatarinovich','BY','Belarus'],
  yuurih:['Yuri Boian','BR','Brazil'],KSCERATO:['Kaike Cerato','BR','Brazil'],FalleN:['Gabriel Toledo','BR','Brazil'],molodoy:['Danil Golubenko','KZ','Kazakhstan'],YEKINDAR:['Mareks Gaļinskis','LV','Latvia'],
  torzsi:['Ádám Torzsás','HU','Hungary'],xertioN:['Dorian Berman','IL','Israel'],Spinx:['Lotan Giladi','IL','Israel'],xelex:['Adrian Vincze','HU','Hungary'],PR:['Oldřich Nový','CZ','Czechia'],
  XANTARES:['İsmailcan Dörtkardeş','TR','Türkiye'],Wicadia:['Ali Haydar Yalçın','TR','Türkiye'],woxic:['Özgür Eker','TR','Türkiye'],Jimpphat:['Jimi Salo','FI','Finland'],kyxsan:['Damjan Stoilkovski','MK','North Macedonia'],
  'huNter-':['Nemanja Kovač','BA','Bosnia & Herzegovina'],HeavyGod:['Nikita Martynenko','IL','Israel'],matys:['Matúš Šimko','SK','Slovakia'],NertZ:['Guy Iluz','IL','Israel'],r1nkle:['Artem Moroz','UA','Ukraine'],
  s1ren:['Pavel Ogloblin','RU','Russia'],zorte:['Aleksandr Zagodyrenko','RU','Russia'],Magnojez:['Kirill Rodnov','RU','Russia'],Boombl4:['Kirill Mikhaylov','RU','Russia'],d1Ledez:['Daniil Kustov','RU','Russia'],
  bLitz:['Garidmagnai Byambasuren','MN','Mongolia'],Techno4K:['Sodbayar Munkhbold','MN','Mongolia'],'910':['Usukhbayar Banzragch','MN','Mongolia'],cobrazera:['Anarbileg Uuganbayar','MN','Mongolia'],nin9:['Yesuntumur Gantulga','MN','Mongolia'],
};
export const REAL_TEAMS=rows.sort((a,b)=>a[5]-b[5]).map(([slug,name,tag,region,color,rank,points,handles,igl,awp,coach])=>({
  id:`real-${slug}`,slug,name,tag,region,color,rank,points,coach,
  source:`https://skinory.io/en/pro-teams-cs2/${slug}`,
  players:handles.split('|').map((handle,index)=>({
    id:`pro-${handle.toLowerCase().replace(/[^a-z0-9]/g,'')}`,handle,
    name:bios[handle]?.[0]||handle,nationality:bios[handle]?.[1]||'UN',country:bios[handle]?.[2]||'Not verified',
    biographyVerified:!!bios[handle],
    // An in-game five-role assignment, not an assertion about all real-world positions.
    role:handle===igl?'In-Game Leader':handle===awp?'AWPer':['Entry Fragger','Support','Lurker','Entry Fragger','Support'][index],
  })),
}));
