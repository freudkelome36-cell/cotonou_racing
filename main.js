import * as THREE from 'three';
import './style.css';

// COTONOU RACING V1.0 — prototype complet hors ligne : progression, garage et courses locales.
const $ = (id) => document.getElementById(id);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const defaultSave={coins:1200,owned:['speedster'],selected:'speedster',upgrades:{speedster:{engine:0,brakes:0,handling:0}},bestDistance:0,totalRaces:0,sound:true,vibration:true,quality:'medium'};
function loadSave(){try{return {...defaultSave,...JSON.parse(localStorage.getItem('cr_v1_save')||'{}')};}catch{return {...defaultSave};}}
let save=loadSave();
function persist(){localStorage.setItem('cr_v1_save',JSON.stringify(save));refreshUI();}
function refreshUI(){$('profileCoins').textContent='◈ '+save.coins.toLocaleString('fr-FR');$('homeCoins').textContent=save.coins.toLocaleString('fr-FR');$('garageCoins').textContent=save.coins.toLocaleString('fr-FR');$('bestDistance').textContent=save.bestDistance.toLocaleString('fr-FR');}
refreshUI();

const cars=[
{id:'speedster',name:'SPEEDSTER S1',type:'SPORT • PROPULSION',color:0xf2a126,hex:'#f2a126',price:0,base:{speed:178,accel:70,handling:76}},
{id:'coastal',name:'COASTAL GT',type:'GRAND TOURISME',color:0x2776b9,hex:'#2776b9',price:650,base:{speed:205,accel:78,handling:70}},
{id:'lagoon',name:'LAGOON X',type:'SUV • TOUT-TERRAIN',color:0x29966c,hex:'#29966c',price:1100,base:{speed:174,accel:76,handling:88}},
{id:'zongo',name:'ZONGO RALLY',type:'RALLYE • AGILE',color:0xc84232,hex:'#c84232',price:1800,base:{speed:194,accel:89,handling:91}},
{id:'voodoo',name:'VOODOO RS',type:'HYPERSPORT',color:0x9a69d6,hex:'#9a69d6',price:3200,base:{speed:232,accel:94,handling:85}},
{id:'lagune',name:'LAGUNE CLASSIC',type:'CLASSIQUE • STREET',color:0xe7e0c9,hex:'#e7e0c9',price:2400,base:{speed:188,accel:74,handling:82}}
];
const tracks=[
{id:'calavi',name:'ABOMEY-CALAVI',sub:'Périphérie • route rapide',length:1250,reward:180,unlocked:true,sky:0x91b9ca,ground:0xc5a77c,road:0x30383b,traffic:1.0},
{id:'cotonou',name:'COTONOU CENTRE',sub:'Boulevards • trafic dense',length:1600,reward:260,unlocked:true,sky:0x9bb8c2,ground:0xb99b72,road:0x33383c,traffic:1.35},
{id:'peches',name:'ROUTE DES PÊCHES',sub:'Littoral • longues lignes droites',length:1900,reward:350,unlocked:false,price:800,sky:0x83c3d2,ground:0xd6c49b,road:0x424344,traffic:.8},
{id:'ganvie',name:'LAC NOKOUÉ',sub:'Défi expert • route côtière',length:2200,reward:500,unlocked:false,price:1600,sky:0x8ab9c4,ground:0x9dbaad,road:0x343b3c,traffic:1.5}
];
let selectedTrack='calavi',difficulty='normal',activeCarId=save.selected;
if(Array.isArray(save.unlockedTracks)){tracks.forEach(t=>{t.unlocked=t.unlocked||save.unlockedTracks.includes(t.id);});}
let gameState='home',currentTrack=tracks[0],runDistance=0,runCoins=0,speed=0,steer=0,spawnClock=0,lastFrame=0,runTime=0;
const keys={};let touch={left:false,right:false,gas:false,brake:false};
let audioCtx=null,engineOsc=null,engineGain=null;
function toast(msg){const el=$('toast');el.textContent=msg;el.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('show'),2300);}
function statsFor(car){const u=save.upgrades[car.id]||{engine:0,brakes:0,handling:0};return {speed:car.base.speed+u.engine*9,accel:car.base.accel+u.engine*4,handling:Math.min(99,car.base.handling+u.handling*5),brakes:u.brakes};}
function ensureUpgrade(carId){if(!save.upgrades[carId])save.upgrades[carId]={engine:0,brakes:0,handling:0};return save.upgrades[carId];}

const canvas=$('game');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,save.quality==='low'?1:save.quality==='medium'?1.35:1.7));
renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=save.quality!=='low';renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
const scene=new THREE.Scene();scene.background=new THREE.Color(0x91b9ca);scene.fog=new THREE.Fog(0x91b9ca,75,270);
const camera=new THREE.PerspectiveCamera(62,innerWidth/innerHeight,.1,500);camera.position.set(0,5.5,11);
scene.add(new THREE.HemisphereLight(0xd9efff,0x66543a,2));
const sun=new THREE.DirectionalLight(0xffe0b2,2.8);sun.position.set(-35,55,25);sun.castShadow=true;sun.shadow.mapSize.set(768,768);sun.shadow.camera.left=-35;sun.shadow.camera.right=35;sun.shadow.camera.top=35;sun.shadow.camera.bottom=-35;scene.add(sun);
const material=(color,roughness=.8,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
const roadMat=material(0x30383b),white=material(0xe8e5d9),sandMat=material(0xc5a77c);
const road=new THREE.Mesh(new THREE.PlaneGeometry(15,500),roadMat);road.rotation.x=-Math.PI/2;road.position.z=-180;road.receiveShadow=true;scene.add(road);
const groundL=new THREE.Mesh(new THREE.PlaneGeometry(180,500),sandMat);groundL.rotation.x=-Math.PI/2;groundL.position.set(-97.5,-.08,-180);scene.add(groundL);const groundR=groundL.clone();groundR.position.x=97.5;scene.add(groundR);
for(const x of [-7.65,7.65]){const e=new THREE.Mesh(new THREE.BoxGeometry(.3,.12,500),white);e.position.set(x,.05,-180);scene.add(e);}
const laneMarkers=[];for(let z=15;z>-450;z-=13)for(const x of [-2.5,2.5]){const m=new THREE.Mesh(new THREE.BoxGeometry(.13,.025,5.2),white);m.position.set(x,.025,z);scene.add(m);laneMarkers.push(m);}
function createCar(color=0xf2a126,scale=1,style='sport'){
 const g=new THREE.Group();
 const suv=style==='suv',muscle=style==='muscle',rally=style==='rally';
 const paint=material(color,.27,.42),dark=material(0x101820,.55,.18),glassMat=material(0x18394a,.13,.55),rubber=material(0x090d11,.92),chrome=material(0xb9c6cb,.22,.82);
 const bodyLength=suv?4.05:muscle?4.1:3.8,bodyWidth=suv?2.05:1.9;
 const body=new THREE.Mesh(new THREE.BoxGeometry(bodyWidth,suv?.78:.62,bodyLength),paint);body.position.y=.72;body.castShadow=true;g.add(body);
 const hood=new THREE.Mesh(new THREE.BoxGeometry(bodyWidth*.92,.16,1.12),paint);hood.position.set(0,1.08,-1.12);g.add(hood);
 const cabin=new THREE.Mesh(new THREE.BoxGeometry(suv?1.62:1.48,suv?.86:.72,suv?1.9:1.68),glassMat);cabin.position.set(0,suv?1.43:1.32,.24);cabin.castShadow=true;g.add(cabin);
 // Toit, pare-brise et vitres latérales pour une silhouette automobile plus crédible.
 const roof=new THREE.Mesh(new THREE.BoxGeometry(suv?1.62:1.48,.12,suv?1.72:1.48),paint);roof.position.set(0,suv?1.88:1.68,.27);g.add(roof);
 for(const side of [-1,1]){
  const sideGlass=new THREE.Mesh(new THREE.BoxGeometry(.035,.48,1.15),glassMat);sideGlass.position.set(side*(suv?.82:.75),1.39,.22);g.add(sideGlass);
  const mirror=new THREE.Mesh(new THREE.BoxGeometry(.22,.14,.24),paint);mirror.position.set(side*1.02,1.16,-.48);g.add(mirror);
 }
 const frontGlass=new THREE.Mesh(new THREE.BoxGeometry(bodyWidth*.78,.48,.055),glassMat);frontGlass.position.set(0,1.43,-.61);frontGlass.rotation.x=-.18;g.add(frontGlass);
 const rearGlass=new THREE.Mesh(new THREE.BoxGeometry(bodyWidth*.76,.43,.055),glassMat);rearGlass.position.set(0,1.4,1.05);rearGlass.rotation.x=.18;g.add(rearGlass);
 // Pare-chocs, calandre, feux arrière (visibles depuis la caméra de poursuite).
 const bumperFront=new THREE.Mesh(new THREE.BoxGeometry(bodyWidth,.2,.18),dark);bumperFront.position.set(0,.46,-bodyLength/2);g.add(bumperFront);
 const bumperRear=bumperFront.clone();bumperRear.position.z=bodyLength/2;g.add(bumperRear);
 const grille=new THREE.Mesh(new THREE.BoxGeometry(.82,.2,.045),dark);grille.position.set(0,.69,-bodyLength/2-.02);g.add(grille);
 for(const x of [-.67,.67]){
  const head=new THREE.Mesh(new THREE.BoxGeometry(.34,.13,.055),material(0xfff0c9,.18,.2));head.position.set(x,.86,-bodyLength/2-.035);g.add(head);
  const tail=new THREE.Mesh(new THREE.BoxGeometry(.38,.18,.06),material(0xe32635,.25,.1));tail.position.set(x,.83,bodyLength/2+.035);g.add(tail);
  const exhaust=new THREE.Mesh(new THREE.CylinderGeometry(.075,.075,.16,10),chrome);exhaust.rotation.x=Math.PI/2;exhaust.position.set(x*.72,.42,bodyLength/2+.08);g.add(exhaust);
 }
 // Roues avec jantes métalliques et moyeux.
 for(const x of [-bodyWidth/2-.04,bodyWidth/2+.04])for(const z of [-1.22,1.22]){
  const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.39,.39,.24,20),rubber);wheel.rotation.z=Math.PI/2;wheel.position.set(x,.43,z);wheel.castShadow=true;g.add(wheel);
  const rim=new THREE.Mesh(new THREE.CylinderGeometry(.22,.22,.255,16),chrome);rim.rotation.z=Math.PI/2;rim.position.copy(wheel.position);g.add(rim);
  const hub=new THREE.Mesh(new THREE.CylinderGeometry(.085,.085,.27,12),dark);hub.rotation.z=Math.PI/2;hub.position.copy(wheel.position);g.add(hub);
 }
 if(muscle||rally){const spoiler=new THREE.Mesh(new THREE.BoxGeometry(1.55,.09,.28),dark);spoiler.position.set(0,1.52,1.78);g.add(spoiler);for(const x of [-.55,.55]){const leg=new THREE.Mesh(new THREE.BoxGeometry(.08,.28,.08),dark);leg.position.set(x,1.4,1.75);g.add(leg);}}
 if(suv){const rack=new THREE.Mesh(new THREE.BoxGeometry(1.45,.07,1.45),dark);rack.position.set(0,1.98,.28);g.add(rack);}
 g.scale.setScalar(scale);return g;
}
function carStyle(id){return ({lagoon:'suv',zongo:'rally',voodoo:'muscle',lagune:'classic'})[id]||'sport';}
let player=createCar(cars.find(c=>c.id===activeCarId)?.color||0xf2a126,1,carStyle(activeCarId));player.position.set(0,0,4);scene.add(player);
function palm(x,z){const g=new THREE.Group();g.position.set(x,0,z);const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.16,.27,4.4,7),material(0x765035));trunk.position.y=2.2;trunk.castShadow=true;g.add(trunk);for(let i=0;i<8;i++){const a=i*Math.PI/4;const leaf=new THREE.Mesh(new THREE.ConeGeometry(.22,3.2,5),material(i%2?0x276a42:0x367b45));leaf.position.set(Math.cos(a)*1.1,4.25+Math.sin(a)*.45,Math.sin(a)*1.1);leaf.rotation.z=-Math.cos(a)*.8;leaf.rotation.x=Math.sin(a)*.8;g.add(leaf);}scene.add(g);return g;}
function building(x,z,w,h,color){
 const g=new THREE.Group();g.position.set(x,0,z);
 const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,w*.75),material(color,.92));b.position.y=h/2;b.castShadow=true;g.add(b);
 const roof=new THREE.Mesh(new THREE.BoxGeometry(w*1.04,.18,w*.8),material(0x6c5140));roof.position.y=h+.08;g.add(roof);
 const windowMat=material(0x345466,.28,.2),trim=material(0xe7d7bd);
 const floors=Math.max(2,Math.floor(h/2.2));
 for(let f=0;f<floors;f++)for(let side of [-1,1]){
  const win=new THREE.Mesh(new THREE.BoxGeometry(w*.2,.72,.035),windowMat);win.position.set(side*w*.25,1.15+f*1.75,w*.375+.025);g.add(win);
  const frame=new THREE.Mesh(new THREE.BoxGeometry(w*.24,.08,.05),trim);frame.position.set(side*w*.25,1.55+f*1.75,w*.38);g.add(frame);
 }
 scene.add(g);return g;
}
function streetLamp(x,z){
 const g=new THREE.Group();g.position.set(x,0,z);
 const pole=new THREE.Mesh(new THREE.CylinderGeometry(.07,.1,5.5,8),material(0x48515a,.45,.6));pole.position.y=2.75;g.add(pole);
 const arm=new THREE.Mesh(new THREE.BoxGeometry(.9,.08,.08),material(0x48515a));arm.position.set(-Math.sign(x)*.38,5.35,0);g.add(arm);
 const bulb=new THREE.Mesh(new THREE.BoxGeometry(.38,.12,.25),material(0xffe2a0,.25,.2));bulb.position.set(-Math.sign(x)*.75,5.28,0);g.add(bulb);
 scene.add(g);return g;
}
function roadsideStall(x,z){
 const g=new THREE.Group();g.position.set(x,0,z);
 const counter=new THREE.Mesh(new THREE.BoxGeometry(2.2,.85,1.15),material(0x9b6038));counter.position.y=.43;g.add(counter);
 const canopy=new THREE.Mesh(new THREE.BoxGeometry(2.55,.12,1.5),material(0xc84d36));canopy.position.y=2.05;g.add(canopy);
 for(const dx of [-1.12,1.12])for(const dz of [-.62,.62]){const post=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,2.05,6),material(0x61452f));post.position.set(dx,1.02,dz);g.add(post);}
 scene.add(g);return g;
}

const scenery=[];
for(let i=0;i<34;i++){
 const z=10-i*14;
 scenery.push(palm(-11.5,z),palm(11.5,z-7));
 if(i%2===0){
  scenery.push(building(-19,z-4,7,5+(i%4)*2,[0xd2b28a,0xb8a18b,0xd7c6a4][i%3]));
  scenery.push(building(19,z-10,8,6+(i%5)*2,[0xb5a18a,0xd4bd96,0xc4b8a2][i%3]));
 }
 if(i%3===0){scenery.push(streetLamp(-8.7,z-5),streetLamp(8.7,z-12));}
 if(i%6===0)scenery.push(roadsideStall(i%2?-10.5:10.5,z-8));
}
const waterLeft=new THREE.Mesh(new THREE.PlaneGeometry(85,500),material(0x3c9ca5,.35,.1));waterLeft.rotation.x=-Math.PI/2;waterLeft.position.set(-58,-.12,-180);scene.add(waterLeft);
const waterRight=waterLeft.clone();waterRight.position.x=58;scene.add(waterRight);
const roadsideWater=[waterLeft,waterRight];
const coastalProps=[];
function stiltHouse(x,z){
 const g=new THREE.Group();g.position.set(x,0,z);
 const wood=material(0x76543b),wall=material(0xc7a77d),roofMat=material(0x79513a);
 for(const dx of [-1.35,1.35])for(const dz of [-1,1]){const leg=new THREE.Mesh(new THREE.CylinderGeometry(.08,.1,2.4,6),wood);leg.position.set(dx,1.2,dz);g.add(leg);}
 const room=new THREE.Mesh(new THREE.BoxGeometry(2.9,1.8,2.3),wall);room.position.y=3.1;room.castShadow=true;g.add(room);
 const roof=new THREE.Mesh(new THREE.ConeGeometry(2.25,1.25,4),roofMat);roof.position.y=4.65;roof.rotation.y=Math.PI/4;g.add(roof);
 scene.add(g);g.userData.coastal=true;return g;
}
function fishingBoat(x,z){
 const g=new THREE.Group();g.position.set(x,.05,z);
 const hull=new THREE.Mesh(new THREE.CylinderGeometry(.15,.55,3.7,8),material(0x70472f));hull.rotation.x=Math.PI/2;hull.scale.set(1,.55,1);g.add(hull);
 const seat=new THREE.Mesh(new THREE.BoxGeometry(.5,.12,.8),material(0xd8c19a));seat.position.y=.42;g.add(seat);
 scene.add(g);g.userData.coastal=true;return g;
}
for(let i=0;i<8;i++){
 coastalProps.push(stiltHouse(i%2?-31:31,-22-i*48));
 coastalProps.push(fishingBoat(i%2?-43:43,-42-i*51));
}
coastalProps.forEach(o=>{o.visible=false;scenery.push(o);});

const traffic=[];function spawnTraffic(z){const lanes=[-5,0,5],lane=lanes[Math.floor(Math.random()*lanes.length)];const colors=[0x2776b9,0xc84232,0xe8dfca,0x30343a,0x29966c];const c=createCar(colors[Math.floor(Math.random()*colors.length)],.88,Math.random()>.7?'suv':'sport');c.position.set(lane,0,z);scene.add(c);traffic.push(c);}
function clearTraffic(){traffic.forEach(t=>scene.remove(t));traffic.length=0;}
function setTrack(track){
 currentTrack=track;scene.background.setHex(track.sky);scene.fog.color.setHex(track.sky);roadMat.color.setHex(track.road);sandMat.color.setHex(track.ground);
 const coastal=track.id==='peches'||track.id==='ganvie';
 roadsideWater.forEach((w,i)=>{w.visible=coastal;w.position.x=(i===0?-1:1)*(track.id==='ganvie'?24:58);});
 coastalProps.forEach(o=>{o.visible=coastal;o.position.z=o.userData.coastal?o.position.z:o.position.z;});
 scenery.forEach((o,i)=>{if(o.userData.trackOnly)o.visible=coastal;});
}
function configureAudio(){if(!save.sound)return;try{audioCtx??=new (window.AudioContext||window.webkitAudioContext)();if(audioCtx.state==='suspended')audioCtx.resume();if(!engineOsc){engineOsc=audioCtx.createOscillator();engineGain=audioCtx.createGain();engineOsc.type='sawtooth';engineGain.gain.value=0;engineOsc.connect(engineGain);engineGain.connect(audioCtx.destination);engineOsc.start();}}catch{}}
function soundUpdate(){if(engineOsc&&engineGain&&audioCtx){engineOsc.frequency.setTargetAtTime(55+speed*1.15,audioCtx.currentTime,.08);engineGain.gain.setTargetAtTime(gameState==='race'&&save.sound?.025:0,audioCtx.currentTime,.12);}}
function beep(freq=500,duration=.08){if(!save.sound)return;try{configureAudio();const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.frequency.value=freq;g.gain.setValueAtTime(.05,audioCtx.currentTime);g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+duration);o.connect(g);g.connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+duration);}catch{}}
function showScreen(id){for(const el of document.querySelectorAll('.screen'))el.classList.add('hidden');$(id).classList.remove('hidden');}
function showHome(){gameState='home';$('raceHud').classList.add('hidden');$('touchControls').classList.add('hidden');$('mobileHint').classList.add('hidden');player.visible=true;showScreen('homeScreen');}
function renderGarage(){
 const car=cars.find(c=>c.id===activeCarId)||cars[0],s=statsFor(car),u=ensureUpgrade(car.id);
 $('garageCarName').textContent=car.name;$('garageCarClass').textContent=car.type;
 $('garageStats').innerHTML=[['VITESSE MAX.',s.speed,'KM/H'],['ACCÉLÉRATION',s.accel,'/100'],['MANIABILITÉ',s.handling,'/100']].map(([n,v,unit])=>`<div class="stat"><small>${n}</small><b>${v}</b><i>${unit}</i></div>`).join('');
 $('garageCoins').textContent=save.coins.toLocaleString('fr-FR');
 $('carGrid').innerHTML=cars.map(c=>{const owned=save.owned.includes(c.id);return `<button class="car-card ${c.id===activeCarId?'active':''}" data-car="${c.id}"><span class="swatch" style="background:${c.hex}"></span><b>${c.name}</b><small>${owned?(c.id===save.selected?'VÉHICULE ÉQUIPÉ':'POSSÉDÉ'):'◈ '+c.price.toLocaleString('fr-FR')+' PIÈCES'}</small></button>`}).join('');
 $('carGrid').querySelectorAll('[data-car]').forEach(b=>b.addEventListener('click',()=>{const c=cars.find(x=>x.id===b.dataset.car);if(!save.owned.includes(c.id)){if(save.coins<c.price){toast('Pas assez de pièces. Termine des courses !');return;}save.coins-=c.price;save.owned.push(c.id);ensureUpgrade(c.id);persist();beep(760,.12);toast(c.name+' acheté !');}activeCarId=c.id;save.selected=c.id;persist();replacePlayerCar();renderGarage();}));
 const upgrades=[['engine','MOTEUR','+9 KM/H'],['brakes','FREINAGE','+ efficacité'],['handling','MANIABILITÉ','+5 points']];
 $('upgradeList').innerHTML=upgrades.map(([id,label,desc])=>{const lvl=u[id],cost=upgradeCost(id,lvl);return `<div class="upgrade-row"><span>${label} • N${lvl}/5</span><div class="level"><i style="width:${lvl*20}%"></i></div><button data-upgrade="${id}" ${lvl>=5||save.coins<cost?'disabled':''}>${lvl>=5?'MAX':'◈ '+cost}</button></div>`}).join('');
 $('upgradeList').querySelectorAll('[data-upgrade]').forEach(b=>b.addEventListener('click',()=>buyUpgrade(b.dataset.upgrade)));
 $('selectCarButton').textContent='ÉQUIPER '+car.name;
}
function upgradeCost(id,lvl){return [0,250,500,900,1400][lvl]||99999;}
function buyUpgrade(id){const u=ensureUpgrade(activeCarId),lvl=u[id],cost=upgradeCost(id,lvl);if(lvl>=5||save.coins<cost)return;save.coins-=cost;u[id]++;persist();renderGarage();replacePlayerCar();beep(680,.1);toast('Amélioration installée !');}
function replacePlayerCar(){const car=cars.find(c=>c.id===save.selected)||cars[0],oldPos=player.position.clone();scene.remove(player);player=createCar(car.color,1,carStyle(car.id));player.position.copy(oldPos);scene.add(player);}
function renderTracks(){$('trackList').innerHTML=tracks.map(t=>`<button class="track-card ${selectedTrack===t.id?'active':''}" data-track="${t.id}"><span><b>${t.name}</b><small>${t.sub} • ${t.length} m</small></span><span class="track-lock">${t.unlocked?'RÉCOMPENSE ◈ '+t.reward:'VERROUILLÉ • ◈ '+t.price}</span></button>`).join('');$('trackList').querySelectorAll('[data-track]').forEach(b=>b.addEventListener('click',()=>{const t=tracks.find(x=>x.id===b.dataset.track);if(!t.unlocked){if(save.coins<t.price){toast('Pièces insuffisantes pour débloquer ce circuit.');return;}save.coins-=t.price;t.unlocked=true;save.unlockedTracks=tracks.filter(x=>x.unlocked).map(x=>x.id);persist();toast('Circuit débloqué !');}selectedTrack=t.id;renderTracks();}));}
function openGarage(){gameState='garage';player.visible=false;renderGarage();showScreen('garageScreen');}
function startRace(){const t=tracks.find(x=>x.id===selectedTrack);if(!t.unlocked)return;setTrack(t);difficulty=$('difficulty').value;const car=cars.find(c=>c.id===save.selected)||cars[0];replacePlayerCar();player.visible=true;player.position.set(0,0,4);player.rotation.set(0,0,0);clearTraffic();for(let i=0;i<8;i++)spawnTraffic(-35-i*38);runDistance=0;runCoins=0;runTime=0;speed=0;spawnClock=0;gameState='race';showScreen('homeScreen');$('homeScreen').classList.add('hidden');$('raceHud').classList.remove('hidden');$('touchControls').classList.remove('hidden');$('mobileHint').classList.remove('hidden');$('raceObjective').textContent=`OBJECTIF : ${t.length.toLocaleString('fr-FR')} M`;configureAudio();beep(620,.15);}
function pauseRace(){if(gameState!=='race')return;gameState='pause';showScreen('pauseScreen');soundUpdate();}
function resumeRace(){gameState='race';for(const el of document.querySelectorAll('.screen'))el.classList.add('hidden');soundUpdate();}
function finishRace(crashed=false){if(gameState!=='race')return;gameState='result';const completed=runDistance>=currentTrack.length;const baseReward=completed?currentTrack.reward:Math.floor(runDistance/10);const difficultyBonus=difficulty==='hard'?1.5:difficulty==='easy'?.75:1;const earned=Math.max(10,Math.floor(baseReward*difficultyBonus+runCoins));save.coins+=earned;save.totalRaces++;save.bestDistance=Math.max(save.bestDistance,Math.floor(runDistance));persist();$('raceHud').classList.add('hidden');$('touchControls').classList.add('hidden');$('mobileHint').classList.add('hidden');$('resultEyebrow').textContent=crashed?'ACCIDENT • COURSE TERMINÉE':completed?'CHAMPION • COURSE TERMINÉE':'COURSE TERMINÉE';$('resultTitle').textContent=crashed?'AÏE !':completed?'VICTOIRE !':'BIEN JOUÉ !';$('resultDescription').textContent=`${Math.floor(runDistance)} m parcourus • ${Math.floor(speed)} km/h max approximatifs`; $('resultRewards').innerHTML=`<div><b>◈ ${earned}</b><small>PIÈCES GAGNÉES</small></div><div><b>${Math.floor(runDistance)} m</b><small>DISTANCE</small></div>`;showScreen('resultScreen');soundUpdate();if(save.vibration&&navigator.vibrate)navigator.vibrate(crashed?180:[50,50,100]);beep(completed?850:300,.2);}
function updateRace(dt){
 const car=cars.find(c=>c.id===save.selected)||cars[0],st=statsFor(car);
 const left=keys.arrowleft||keys.a||touch.left,right=keys.arrowright||keys.d||touch.right,gas=keys.arrowup||keys.w||touch.gas,brake=keys.arrowdown||keys.s||touch.brake;
 const maxSpeed=st.speed*(difficulty==='easy'?1.08:difficulty==='hard'?.94:1);
 speed+=((brake?-45:gas?st.accel*.52:-13)*dt);speed=clamp(speed,0,maxSpeed);
 steer=THREE.MathUtils.damp(steer,(right?1:0)-(left?1:0),6+st.handling*.04,dt);
 player.position.x=clamp(player.position.x+steer*(5.5+st.handling*.025)*dt,-5.65,5.65);player.rotation.z=THREE.MathUtils.damp(player.rotation.z,-steer*.12,8,dt);
 const movement=speed/3.6*dt;runDistance+=movement;runTime+=dt;runCoins+=Math.floor(movement*.08);
 for(const m of laneMarkers){m.position.z+=movement;if(m.position.z>15)m.position.z-=455;}
 scenery.forEach(o=>{o.position.z+=movement;if(o.position.z>25)o.position.z-=450;});
 traffic.forEach((t,i)=>{t.position.z+=movement*(1+(i%3)*.06);if(t.position.z>15){t.position.z=-300-Math.random()*120;t.position.x=[-5,0,5][Math.floor(Math.random()*3)];}});
 spawnClock+=dt;if(spawnClock>2.6/currentTrack.traffic&&traffic.length<12){spawnTraffic(-420);spawnClock=0;}
 for(const t of traffic){if(Math.abs(t.position.z-player.position.z)<2.55&&Math.abs(t.position.x-player.position.x)<1.55&&speed>18){finishRace(true);break;}}
 if(player.position.x<-5.35||player.position.x>5.35){speed=Math.max(0,speed-30*dt);}
 const camTarget=new THREE.Vector3(player.position.x*.38,5.1,11.8);camera.position.lerp(camTarget,1-Math.exp(-3.2*dt));camera.lookAt(player.position.x*.18,1,-8);
 $('speedValue').textContent=String(Math.round(speed)).padStart(3,'0');$('distanceValue').textContent=Math.floor(runDistance).toLocaleString('fr-FR');$('runCoins').textContent=runCoins;$('raceProgress').style.width=clamp(runDistance/currentTrack.length*100,0,100)+'%';
 if(runDistance>=currentTrack.length)finishRace(false);soundUpdate();
}
function animate(now){requestAnimationFrame(animate);const dt=Math.min((now-lastFrame)/1000||0,.04);lastFrame=now;if(gameState==='race')updateRace(dt);renderer.render(scene,camera);}requestAnimationFrame(animate);

// UI events
$('quickRace').addEventListener('click',()=>{renderTracks();showScreen('raceSelectScreen');});
$('garageOpen').addEventListener('click',openGarage);
$('selectCarButton').addEventListener('click',()=>{save.selected=activeCarId;persist();replacePlayerCar();toast('Véhicule équipé.');beep(550,.1);});
$('startSelectedRace').addEventListener('click',startRace);
$('pauseButton').addEventListener('click',pauseRace);$('resumeButton').addEventListener('click',resumeRace);
$('restartButton').addEventListener('click',startRace);$('quitButton').addEventListener('click',showHome);
$('resultContinue').addEventListener('click',showHome);$('resultGarage').addEventListener('click',openGarage);
$('settingsOpen').addEventListener('click',()=>{ $('soundToggle').checked=save.sound;$('vibrationToggle').checked=save.vibration;$('qualitySelect').value=save.quality;showScreen('settingsScreen');});
document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.close==='garageScreen'){player.visible=true;showHome();}else showHome();}));
$('soundToggle').addEventListener('change',e=>{save.sound=e.target.checked;persist();soundUpdate();if(save.sound)configureAudio();});
$('vibrationToggle').addEventListener('change',e=>{save.vibration=e.target.checked;persist();});
$('qualitySelect').addEventListener('change',e=>{save.quality=e.target.value;persist();renderer.setPixelRatio(Math.min(devicePixelRatio,save.quality==='low'?1:save.quality==='medium'?1.35:1.7));renderer.shadowMap.enabled=save.quality!=='low';});
$('resetSave').addEventListener('click',()=>{if(confirm('Effacer toutes les pièces, voitures et statistiques sauvegardées sur cet appareil ?')){localStorage.removeItem('cr_v1_save');save={...defaultSave};activeCarId=save.selected;tracks.forEach(t=>t.unlocked=!!t.unlocked);refreshUI();showHome();toast('Sauvegarde réinitialisée.');}});
addEventListener('keydown',e=>{keys[e.key.toLowerCase()]=true;if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' '].includes(e.key))e.preventDefault();if(e.key==='Escape'&&gameState==='race')pauseRace();});
addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
function bindTouch(id,key){const el=$(id);el.addEventListener('pointerdown',e=>{e.preventDefault();touch[key]=true;el.setPointerCapture?.(e.pointerId);});for(const ev of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(ev,()=>touch[key]=false);}
bindTouch('steerLeft','left');bindTouch('steerRight','right');bindTouch('gasControl','gas');bindTouch('brakeControl','brake');
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,save.quality==='low'?1:save.quality==='medium'?1.35:1.7));});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&gameState==='race')pauseRace();});
showHome();
