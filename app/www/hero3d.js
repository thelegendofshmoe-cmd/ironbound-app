// Ironbound 3D stage: one renderer, moved between hosts. Assets are CC0 (KayKit by Kay Lousberg, Quaternius).
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {FBXLoader} from 'three/addons/loaders/FBXLoader.js';
import {clone as skClone} from 'three/addons/utils/SkeletonUtils.js';

const A='assets/';
const gl=new GLTFLoader(),fl=new FBXLoader(),cache=new Map();
// The host serves models as .json (glTF with embedded buffers) or base64 .txt (glb / fbx); decode here.
const b64=t=>{const s=atob(t.trim()),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u.buffer};
function fetchParse(url,fbx){const dir=A+url.slice(0,url.lastIndexOf('/')+1);
  const u=A+url.replace(/\.gltf$/,'.glb')+'.txt';return fetch(u).then(r=>{if(!r.ok)throw new Error(u+' '+r.status);return r.text()}).then(t=>{const ab=b64(t);return fbx?fl.parse(ab,dir):new Promise((res,rej)=>gl.parse(ab,dir,res,rej))})}
const load=(url,fbx)=>{if(!cache.has(url))cache.set(url,fetchParse(url,fbx));return cache.get(url)};

let renderer;
try{renderer=new THREE.WebGLRenderer({antialias:true});if(!renderer.getContext())throw new Error('no gl')}
catch(e){window.dispatchEvent(new Event('hero3d-fail'));throw e}
renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
const cv=renderer.domElement;cv.style.cssText='display:block;width:100%;height:100%;touch-action:pan-y;cursor:grab';

const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(30,1,.1,200);
scene.add(new THREE.HemisphereLight(0xfff4e0,0x37573a,1.3));
const sun=new THREE.DirectionalLight(0xfff0d0,2.4);sun.position.set(4,8,5);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
Object.assign(sun.shadow.camera,{left:-5,right:5,top:5,bottom:-5,near:1,far:30});sun.shadow.bias=-.0005;scene.add(sun);
const rim=new THREE.DirectionalLight(0xa8d0ff,1);rim.position.set(-5,4,-4);scene.add(rim);
const hemi=scene.children.find(o=>o.isHemisphereLight);
const ground=new THREE.Mesh(new THREE.CircleGeometry(9,64),new THREE.MeshStandardMaterial({color:0x5f8f3e,roughness:1}));
ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
const turn=new THREE.Group();scene.add(turn);
const aura=new THREE.Mesh(new THREE.RingGeometry(.8,1.05,64),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.6,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));
aura.rotation.x=-Math.PI/2;aura.position.y=.03;aura.visible=false;turn.add(aura);

// forest clearing — positions in hero heights, sizes relative to native KayKit scale
const FOREST=[['Tree_1_A',-3.4,-4.2,1.5,.3],['Tree_2_B',3.6,-4.6,1.6,1.2],['Tree_3_A',-6,-2.4,1.4,2],['Tree_4_A',6.2,-2,1.5,.7],['Tree_2_C',.4,-7,1.7,2.6],
['Bush_1_B',-2.3,-1.9,1.3,0],['Bush_2_A',2.5,-1.6,1.3,1],['Bush_4_C',-4.2,.2,1.2,2],['Rock_1_F',-3,1.3,.8,.5],['Rock_2_C',3.6,.9,.9,1.4],['Rock_3_A',1.6,-3,.7,2.2],
['Grass_1_A',-1.6,1.4,1.4,0],['Grass_2_B',1.8,1.8,1.4,1],['Grass_1_A',.6,-1.8,1.2,2],['Grass_2_B',-.9,-2.6,1.2,.4]];
const forestG=new THREE.Group(),dungG=new THREE.Group();scene.add(forestG,dungG);forestG.add(ground);dungG.visible=false;
let forestDone=false,dungDone=false;
function forest(){if(forestDone)return;forestDone=true;
  FOREST.forEach(([n,x,z,s,r])=>load(`forest/${n}_Color1.gltf`).then(g=>{const o=g.scene.clone(true);o.position.set(x,0,z);o.scale.setScalar(s);o.rotation.y=r;
    o.traverse(m=>{if(m.isMesh){m.castShadow=!n.startsWith('Grass');m.receiveShadow=true}});forestG.add(o)}).catch(()=>{}))}
const torches=[];
const DUNG=[['floor_tile_large',-4,-4],['floor_tile_large',0,-4],['floor_tile_large',4,-4],['floor_tile_large',-4,0],['floor_tile_large',0,0],['floor_tile_large',4,0],['floor_tile_large',-4,4],['floor_tile_large',0,4],['floor_tile_large',4,4],
['wall',-4,-6.5],['wall_doorway',0,-6.5],['wall',4,-6.5],['pillar',-6.4,-4.2],['pillar',6.4,-4.2],['banner_red',-4,-6.95],['banner_patternA_yellow',4,-6.95],
['barrel_large',-5.4,-2.4,.3],['crates_stacked',5.4,-2.6,-.4],['coin_stack_large',3.6,-4.4,.6],['candle_triple',-2.8,-5,0],['rubble_half',-8,-3,.9]];
function dungeon(){if(dungDone)return;dungDone=true;
  DUNG.forEach(([n,x,z,r])=>load(`${n.includes('/')?n:'dungeon/'+n}.gltf`).then(g=>{const o=g.scene.clone(true);o.position.set(x,0,z);o.rotation.y=r||0;o.traverse(m=>{if(m.isMesh){m.castShadow=!n.startsWith('floor');m.receiveShadow=true}});dungG.add(o)}).catch(()=>{}));
  [-2,2].forEach(x=>{load('dungeon/torch_mounted.gltf').then(g=>{const o=g.scene.clone(true);o.position.set(x,2.6,-6);dungG.add(o)}).catch(()=>{});
    const l=new THREE.PointLight(0xffa040,30,14,1.6);l.position.set(x,3.3,-5.4);dungG.add(l);torches.push(l)});
  const fill=new THREE.PointLight(0xffc070,18,12,1.5);fill.position.set(0,4,3);dungG.add(fill)}
// town interiors: [file, x, z, rotY, y, scale, rotZ]
const PI=Math.PI,FLOORW=[-4,0,4].flatMap(x=>[-4,0,4].map(z=>['dungeon/floor_wood_large',x,z])),FLOORS=[-4,0,4].flatMap(x=>[-4,0,4].map(z=>['dungeon/floor_tile_large',x,z]));
const ENV={tavern:[...FLOORW,['dungeon/wall',-4,-4.5],['dungeon/wall_window_closed',0,-4.5],['dungeon/wall',4,-4.5],['dungeon/table_long',0,.2,PI/2],
  ['dungeon/shelves',-1.9,-4.25,0,.6],['dungeon/shelf_small_candles',1.8,-4,0,2.2],['dungeon/keg_decorated',2.9,-3.1],['dungeon/keg',-3.4,-3],['dungeon/banner_shield_red',-4.4,-4.38],
  ['dungeon/bottle_A_brown',-1.5,.25,0,1],['dungeon/bottle_B_green',-1.05,.45,.4,1],['dungeon/mug_full',.9,.45,.3,1.24],['dungeon/plate_food_A',1.55,.05,.2,1],['dungeon/candle_lit',-2.3,.5,0,1],
  ['dungeon/stool',-1.3,1.7],['dungeon/stool',.2,1.8],['dungeon/stool',1.6,1.7],['dungeon/table_medium_tablecloth_decorated_B',-5.2,1.2],['dungeon/chair',-3.8,1.4,-PI/2],['dungeon/barrel_small_stack',5.4,-1.2,-.5],['dungeon/bottle_C_green',-2.5,-3.9,0,2.05]],
 shop:[...FLOORS,['dungeon/wall',-4,-4.5],['dungeon/wall',0,-4.5],['dungeon/wall',4,-4.5],['dungeon/table_long',0,.2,PI/2],['dungeon/sword_shield',-2.3,-3.9,0,2.5],['dungeon/sword_shield_gold',2.3,-3.9,0,2.5],
  ['dungeon/banner_patternB_blue',0,-4.38],['dungeon/coin_stack_medium',1.3,.25,.4,1],['dungeon/coin',.5,.55,0,1.05],['dungeon/coin',.75,.4,0,1.05],['dungeon/keyring_hanging',-1.6,.95,0,1.95],
  ['weapons/sword_C',-1.1,.55,PI/2,1.12,1,PI/2],['weapons/axe_B',-3.6,-2.7,.3,.25],['weapons/hammer_B',-4.3,-2.4,-.2,.25],['weapons/staff_A',3.7,-2.9,0,.05],['weapons/shield_B',4.4,-2.4,-.5,.9],
  ['dungeon/box_stacked',-6.3,-1.3,.3],['dungeon/barrel_large',5.9,-.6,.4],['dungeon/candle_thin_lit',1.9,.5,0,1]]};
ENV.forge=[...FLOORS,['dungeon/wall',-4,-4.5],['dungeon/wall',0,-4.5],['dungeon/wall',4,-4.5],['forge/anvil',-1.75,.9,.35,0,1.35],['forge/hammer',-1.55,.85,.9,1.08,1.1,PI/2],['forge/tongs',1.9,1.1,-.3,.95,1.2,.25],
  ['forge/grindstone',-3,-.6,.5,.75,1.1],['forge/Iron_Bars_Stack_Medium',2.7,-1.5,.3],['forge/Gold_Bars_Stack_Small',3.5,-.5,-.2],['forge/Copper_Bars',-1.9,1.5,.4],['forge/bucket_metal',1.8,1.4,0,0,1.2],
  ['forge/Wood_Log_Stack',-5,-2.6,.2,0,1.3],['forge/Stone_Chunks_Small',0,-3.4,0,0,1.6],['forge/Stone_Chunks_Small',-.9,-3.2,1.4,0,1.3],['forge/pickaxe',3.9,-3.85,.1,.8,1.2,.3],['forge/saw',-2.2,-3.95,0,2.6,1.3],
  ['forge/rope_bundle_A',4.6,1,.4,0,1.2],['forge/lantern',-4.2,.2,0,0,1.2],['dungeon/barrel_large',5.6,-1.8,.3]];
ENV.shop.push(['forge/Gold_Bars_Stack_Medium',-4.9,-3.1,.3],['forge/Gold_Bars_Stack_Small',5.1,.6,-.4],['forge/Gold_Nuggets',-2.2,.2,.3,1]);
DUNG.push(['forge/Gold_Nuggets',1.9,1.4,.4],['forge/Gold_Bars_Stack_Small',3.3,-.6,-.3],['forge/Gold_Nugget_Large',.7,1.8,.2],['forge/Gold_Nuggets',-1.4,1.6,1.2]);
const envG={},envLights={forge:[[0xff6a1a,36,[0,1.2,-3]],[0xffa050,14,[0,3.6,1.2]],[0xffb060,10,[-4,3,-2]]],tavern:[[0xffa050,22,[0,3.4,1]],[0xff9040,14,[-2,3,-3]],[0xff9040,14,[2.6,3,-3]]],shop:[[0xffd9a0,20,[0,3.6,1.2]],[0xffc070,12,[-3,3,-3]],[0xffc070,12,[3,3,-3]]]};
function buildEnv(n){if(envG[n])return envG[n];const g=new THREE.Group();g.visible=false;scene.add(g);envG[n]=g;
  ENV[n].forEach(([f,x,z,ry=0,y=0,s=1,rz=0])=>load(f+(f.startsWith('weapons')?'.gltf':'.gltf')).then(gl=>{const o=gl.scene.clone(true);o.position.set(x,y,z);o.rotation.set(0,ry,rz);o.scale.setScalar(s);
    o.traverse(m=>{if(m.isMesh){m.castShadow=!f.includes('floor');m.receiveShadow=true}});g.add(o)}).catch(()=>{}));
  envLights[n].forEach(([c,i,[x,y,z]])=>{const l=new THREE.PointLight(c,i,14,1.5);l.position.set(x,y,z);g.add(l);torches.push(l)});return g}
let sceneName='forest';
function setScene(n){sceneName=n;const d=n==='dungeon',inside=n!=='forest';forestG.visible=n==='forest';dungG.visible=d;if(d)dungeon();else if(n==='forest')forest();
  for(const k in ENV){if(k===n)buildEnv(k).visible=true;else if(envG[k])envG[k].visible=false}
  hemi.intensity=inside?.5:1.3;sun.intensity=inside?.9:2.4;sun.color.set(inside?0xffd2a0:0xfff0d0);setBG()}

const WMAP={sword:['sword_A','sword_B','sword_C','sword_D','sword_E'],axe:['axe_A','axe_B','axe_C'],hammer:['hammer_A','hammer_B','hammer_C'],dagger:['dagger_A','dagger_B'],
staff:['staff_A','staff_B'],bow:['bow_A_withString','bow_B_withString'],buckler:['shield_A','shield_C'],kite:['shield_B'],orb:['wand_A'],tome:['spellbook_open']};
const RANK=['common','uncommon','rare','epic','legendary'];
// Quaternius animals face sideways natively; these turn them toward the camera, angled at the hero
const PETS={wolf:{f:'Wolf.fbx',size:.6,x:.5,z:.4,ry:-2.47},dog:{f:'Dog.fbx',size:.5,x:.5,z:.4,ry:-2.47},cat:{f:'Cat.fbx',size:.36,x:.48,z:.42,ry:-2.47},
eagle:{f:'Eagle.fbx',size:.55,x:-.55,z:.2,ry:-1.86,fly:.75},piranha:{f:'Piranha.fbx',size:.32,x:.5,z:.35,ry:-2.47,fly:.55}};

let hero=null,heroKey='',heroH=2.5,mixer=null,clips=null,actions={},curAct=null,attached=[],petObj=null,petKey='',petMixer=null,petY=0,wKey='';
async function getClips(){if(!clips){const g=await load('anim/Rig_Medium_General.glb');clips={};g.animations.forEach(a=>clips[a.name]=a)}return clips}
let moreP=null;const moreClips=()=>moreP||(moreP=load('anim/Rig_Medium_MovementBasic.glb').then(g=>g.animations.forEach(a=>{if(!clips[a.name])clips[a.name]=a})));
function play(n,loop){if(!mixer||!clips)return;if(!clips[n]){if(!moreP&&/Jump|Walk|Run/.test(n))moreClips().then(()=>clips[n]&&play(n,loop));return}
  const a=actions[n]||(actions[n]=mixer.clipAction(clips[n]));a.reset();a.setLoop(loop?THREE.LoopRepeat:THREE.LoopOnce,loop?Infinity:1);a.clampWhenFinished=!loop;
  a.fadeIn(.25).play();if(curAct&&curAct!==a)curAct.fadeOut(.25);curAct=a;
  if(!loop){const back=e=>{if(e.action!==a)return;mixer.removeEventListener('finished',back);play('Idle_A',true)};mixer.addEventListener('finished',back)}}
const bone=(...ns)=>{for(const n of ns){const o=hero.getObjectByName(n);if(o)return o}return null};
async function weaponObj(it){const list=WMAP[it.art]||WMAP.sword,ri=Math.max(0,RANK.indexOf(it.r)),f=list[Math.round(ri*(list.length-1)/4)];
  const g=await load(`weapons/${f}.gltf`),o=g.scene.clone(true);const glow=ri>=3;
  o.traverse(m=>{if(m.isMesh){m.castShadow=true;if(glow){m.material=m.material.clone();m.material.emissive=new THREE.Color(it.t);m.material.emissiveIntensity=.55}}});
  if(glow){const l=new THREE.PointLight(new THREE.Color(it.t),3,2.2);l.position.y=.6;o.add(l)}
  // these bows lie on their side compared with the archer animations: stand them up in the hand
  if(it.art==='bow')o.rotation.y=-Math.PI/2;return o}

let curW=null,curO=null;
let boss=null,bossKey='',bossMixer=null,bossAct=null,chest=null,chestKey='',lid=null,lidT=0,lidCur=0,chestLight=null;
const BOSS_ATTACH={Skeleton_Warrior:['Skeleton_Axe','Skeleton_Shield_Large_A'],Skeleton_Minion:['Skeleton_Blade',null],Skeleton_Rogue:['Skeleton_Crossbow',null],Skeleton_Mage:['Skeleton_Staff',null]};
function bossPlay(n,loop){if(!bossMixer||!clips||!clips[n])return;const a=bossMixer.clipAction(clips[n]);a.reset();a.setLoop(loop?THREE.LoopRepeat:THREE.LoopOnce,loop?Infinity:1);a.clampWhenFinished=!loop;a.fadeIn(.2).play();
  if(bossAct&&bossAct!==a)bossAct.fadeOut(.2);bossAct=a;if(!loop&&!/Death/.test(n)){const back=e=>{if(e.action!==a)return;bossMixer.removeEventListener('finished',back);if(bossAct===a)bossPlay('Idle_B',true)};bossMixer.addEventListener('finished',back)}}
async function setBoss(b){const key=b?b.model:'';if(key!==bossKey){bossKey=key;flashMats=null;if(boss){turn.remove(boss);boss=null;bossMixer=null;bossAct=null}
  if(b){const g=await load(`boss/${b.model}.glb`);await getClips();const m=skClone(g.scene);m.traverse(o=>{if(o.isMesh){o.castShadow=true;o.frustumCulled=false}});m.updateMatrixWorld(true);
    const bb=new THREE.Box3().setFromObject(m);m.position.y=-bb.min.y;m.scale.setScalar(1.12);boss=m;turn.add(m);bossMixer=new THREE.AnimationMixer(m);
    const [w,o]=BOSS_ATTACH[b.model]||[];const R=m.getObjectByName('handslotr'),L=m.getObjectByName('handslotl');
    for(const [f,bn] of [[w,R],[o,L]])if(f&&bn){try{const gw=await load(`boss/${f}.gltf`);bn.add(gw.scene.clone(true))}catch(e){}}
    bossPlay(b.dead?'Death_A':'Idle_B',!b.dead)}}
  if(boss){boss.position.set(heroH*.55,boss.position.y,0);boss.rotation.y=-.75;if(b&&b.dead&&bossAct&&!/Death/.test(bossAct.getClip().name))bossPlay('Death_A',false)}}
async function setChest(t){const key=t||'';if(key!==chestKey){chestKey=key;if(chest){turn.remove(chest);chest=null;lid=null}
  if(t){const g=await load(`dungeon/${t==='gilded'?'chest_gold':'chest'}.gltf`);const c=g.scene.clone(true);c.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=true;
      if(t==='iron'){m.material=m.material.clone();m.material.color.multiply(new THREE.Color(0x9aa6b4))}}});
    lid=c.getObjectByName('chest_lid')||c.getObjectByName('chest_gold_lid');c.scale.setScalar(heroH/2.54*1.25);c.position.set(heroH*.42,0,heroH*.12);c.rotation.y=-.55;chest=c;turn.add(c);lidT=0;lidCur=0;if(lid)lid.rotation.x=0;
    if(!chestLight){chestLight=new THREE.PointLight(0xffd070,0,6,1.4);scene.add(chestLight)}chestLight.position.set(heroH*.42,heroH*.35,heroH*.25);chestLight.intensity=0}}}
let npc=null,npcKey='',npcMixer=null,npcAct=null;
function npcPlay(n,loop){if(!npcMixer||!clips||!clips[n])return;const a=npcMixer.clipAction(clips[n]);a.reset();a.setLoop(loop?THREE.LoopRepeat:THREE.LoopOnce,loop?Infinity:1);a.clampWhenFinished=!loop;a.fadeIn(.25).play();
  if(npcAct&&npcAct!==a)npcAct.fadeOut(.25);npcAct=a;if(!loop){const back=e=>{if(e.action!==a)return;npcMixer.removeEventListener('finished',back);npcPlay('Idle_A',true)};npcMixer.addEventListener('finished',back)}}
async function setNpc(n){const key=n||'';if(key!==npcKey){npcKey=key;if(npc){scene.remove(npc);npc=null;npcMixer=null;npcAct=null}
  if(n){const g=await load(`heroes/${n}.glb`);await getClips();const m=skClone(g.scene);m.traverse(o=>{if(o.isMesh){o.castShadow=true;o.frustumCulled=false}});m.updateMatrixWorld(true);
    const bb=new THREE.Box3().setFromObject(m);m.position.set(0,-bb.min.y,-1.35);npc=m;scene.add(m);npcMixer=new THREE.AnimationMixer(m);npcPlay('Idle_A',true);setTimeout(()=>npcPlay('Interact',false),500)}}}
let showG=null,showKey='',showLight=null;
function setShow(it){const key=it?JSON.stringify(it):'';if(key===showKey)return;showKey=key;if(showG){scene.remove(showG);showG=null}
  if(!it)return;const g=new THREE.Group(),metal=new THREE.MeshStandardMaterial({color:new THREE.Color(it.c),metalness:.85,roughness:.28}),
  gem=new THREE.MeshStandardMaterial({color:new THREE.Color(it.t),emissive:new THREE.Color(it.t),emissiveIntensity:.8,roughness:.15,flatShading:true});
  if(it.art==='ring'){const band=new THREE.Mesh(new THREE.TorusGeometry(.3,.075,8,20),metal);g.add(band);const set=new THREE.Mesh(new THREE.CylinderGeometry(.09,.12,.08,8),metal);set.position.y=.37;g.add(set);
    const s=new THREE.Mesh(new THREE.OctahedronGeometry(.13,0),gem);s.position.y=.48;g.add(s)}
  else{const chain=new THREE.Mesh(new THREE.TorusGeometry(.42,.018,6,32,Math.PI),metal);chain.rotation.z=Math.PI;chain.position.y=.42;g.add(chain);
    const disc=new THREE.Mesh(new THREE.CylinderGeometry(.2,.2,.06,8),metal);disc.rotation.x=Math.PI/2;g.add(disc);const s=new THREE.Mesh(new THREE.OctahedronGeometry(.12,0),gem);s.position.z=.06;g.add(s)}
  g.traverse(m=>{if(m.isMesh)m.castShadow=true});g.scale.setScalar(heroH/2.5*1.1);g.position.set(heroH*.36,heroH*.62,heroH*.3);
  const l=new THREE.PointLight(new THREE.Color(it.t),4,3,1.6);l.position.set(0,.3,.4);g.add(l);showG=g;scene.add(g)}
// ---- hero look: palette dyes + clean-shaven ----
const cellOf=(u,v)=>[Math.min(7,Math.floor(u*8)),Math.min(3,Math.floor(v*4))];
function analyze(root){const use={};root.traverse(m=>{if(!m.isMesh||!m.geometry.attributes.uv)return;const part=(m.name.split('_').slice(1).join('_')||m.name).replace(/_?\d+$/,'');
  const uv=m.geometry.attributes.uv,c=use[part]||(use[part]={});for(let i=0;i<uv.count;i++){const k=cellOf(uv.getX(i),uv.getY(i)).join(',');c[k]=(c[k]||0)+1}});
  const head=new Set(Object.keys(use.Head||{})),cape=Object.keys(use.Cape||{}).filter(k=>!head.has(k)),
  body=Object.entries(use.Body||{}).filter(([k])=>!head.has(k)&&!cape.includes(k)).sort((a,b)=>b[1]-a[1]).map(x=>x[0]);
  return{cloak:cape,main:body.slice(0,1),trim:body.slice(1,2)}}
function lookApply(s){if(!hero)return;const key=JSON.stringify([s.model,s.dye||{},!!s.shave]);if(hero.userData.lookKey===key)return;hero.userData.lookKey=key;
  if(!hero.userData.base){hero.userData.base=[];hero.traverse(m=>{if(m.isMesh)hero.userData.base.push([m,m.material,m.geometry])});hero.userData.cells=analyze(hero)}
  const base=hero.userData.base,mat0=base[0][1],d=s.dye||{},cells=hero.userData.cells,jobs=[];
  ['cloak','main','trim'].forEach(k=>{if(d[k])(cells[k]||[]).forEach(c=>jobs.push([c,d[k]]))});
  let mat=mat0;if(jobs.length&&mat0.map&&mat0.map.image){const img=mat0.map.image,W=img.width,H=img.height,cv2=document.createElement('canvas');cv2.width=W;cv2.height=H;
    const x=cv2.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0);const cw=W/8,ch=H/4;
    for(const [c,hex] of jobs){const [cx,cy]=c.split(',').map(Number),id=x.getImageData(cx*cw,cy*ch,cw,ch),p=id.data,col=new THREE.Color(hex);
      let tot=0;for(let i=0;i<p.length;i+=4)tot+=.299*p[i]+.587*p[i+1]+.114*p[i+2];const avg=Math.max(1,tot/(p.length/4));
      const r=col.r*255,g=col.g*255,b=col.b*255;for(let i=0;i<p.length;i+=4){const l=(.299*p[i]+.587*p[i+1]+.114*p[i+2])/avg;p[i]=Math.min(255,r*l);p[i+1]=Math.min(255,g*l);p[i+2]=Math.min(255,b*l)}
      x.putImageData(id,cx*cw,cy*ch)}
    const t=new THREE.CanvasTexture(cv2);t.flipY=false;t.colorSpace=mat0.map.colorSpace;t.magFilter=mat0.map.magFilter;t.minFilter=mat0.map.minFilter;t.wrapS=mat0.map.wrapS;t.wrapT=mat0.map.wrapT;
    mat=mat0.clone();mat.map=t;mat.needsUpdate=true}
  for(const [m,mt,geo] of base){m.material=mat===mat0?mt:mat;m.geometry=geo;
    if(s.shave&&/Head$/.test(m.name.replace(/_?\d+$/,''))&&geo.index){const pos=geo.attributes.position,uv=geo.attributes.uv,idx=geo.index.array,keep=[];
      for(let i=0;i<idx.length;i+=3){const a=idx[i],b=idx[i+1],c=idx[i+2],[cx,cy]=cellOf(uv.getX(a),uv.getY(a)),y=(pos.getY(a)+pos.getY(b)+pos.getY(c))/3,z=(pos.getZ(a)+pos.getZ(b)+pos.getZ(c))/3;
        if(cx===1&&cy===0&&y<1.6&&z>.15)continue;keep.push(a,b,c)}
      const g2=geo.clone();g2.setIndex(keep);m.geometry=g2}}}
let want=null,busy=false;
async function apply(spec){want=spec;if(busy)return;busy=true;try{while(want){const s=want;want=null;await applyNow(s)}}finally{busy=false}}
async function applyNow(s){
  setScene(s.scene||'forest');
  await setNpc(s.npc||null);setShow(s.showItem||null);
  if(!s.model){if(hero)hero.visible=false;aura.visible=false;if(petObj)petObj.visible=false;await setBoss(null);await setChest(null);frameCam();return}
  if(hero)hero.visible=true;
  if(s.model!==heroKey){const g=await load(`heroes/${s.model}.glb`);await getClips();
    const m=skClone(g.scene);m.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false}});
    if(hero)turn.remove(hero);hero=m;heroKey=s.model;turn.add(hero);hero.updateMatrixWorld(true);
    const bb=new THREE.Box3().setFromObject(hero);heroH=Math.max(1,bb.max.y-bb.min.y);hero.position.y=-bb.min.y;
    mixer=new THREE.AnimationMixer(hero);actions={};curAct=null;play('Idle_A',true);wKey='';petKey='~';frameCam()}
  try{lookApply(s)}catch(e){console.warn('look',e)}
  hero.traverse(o=>{const n=o.name||'';if(/Helmet|Hat|Mask/.test(n))o.visible=!!s.head;else if(/Cape/.test(n))o.visible=!!s.cape;else if(/Quiver/.test(n))o.visible=s.weapon?.art==='bow'});
  curW=s.weapon||null;curO=s.offhand||null;
  const wk=JSON.stringify([s.weapon,s.offhand]);
  if(wk!==wKey){wKey=wk;attached.forEach(o=>o.parent&&o.parent.remove(o));attached=[];
    const R=bone('handslotr','handslot.r'),L=bone('handslotl','handslot.l'),two=s.weapon&&(s.weapon.art==='staff'||s.weapon.art==='bow');
    try{if(s.weapon){const o=await weaponObj(s.weapon);const b=s.weapon.art==='bow'?L:R;if(b){b.add(o);attached.push(o)}}}catch(e){console.warn('weapon',e)}
    try{if(s.offhand&&!two){const o=await weaponObj(s.offhand);if(L){L.add(o);attached.push(o)}}}catch(e){console.warn('offhand',e)}}
  aura.visible=!!s.aura;if(s.aura)aura.material.color.set(s.aura);aura.scale.setScalar(heroH/2.5);
  if(s.pet!==petKey){petKey=s.pet;if(petObj){turn.remove(petObj);petObj=null;petMixer=null}
    if(s.pet&&PETS[s.pet]){const P=PETS[s.pet];try{const g=await load(`pets/${P.f}`,true);const o=skClone(g);
      o.traverse(m=>{if(m.isMesh){m.castShadow=true;m.frustumCulled=false;(Array.isArray(m.material)?m.material:[m.material]).forEach(x=>{if(x)x.side=THREE.FrontSide})}});
      o.updateMatrixWorld(true);let bb=new THREE.Box3().setFromObject(o);const sz=Math.max(bb.max.x-bb.min.x,bb.max.y-bb.min.y,bb.max.z-bb.min.z)||1;
      o.scale.multiplyScalar(heroH*P.size/sz);o.updateMatrixWorld(true);bb=new THREE.Box3().setFromObject(o);
      petY=-bb.min.y+(P.fly?heroH*P.fly:0);o.position.set(P.x*heroH,petY,P.z*heroH);o.rotation.y=P.ry;petObj=o;turn.add(o);
      petMixer=new THREE.AnimationMixer(o);const cl=g.animations||[];const c=cl.find(a=>/idle/i.test(a.name))||cl.find(a=>/fly|swim|walk/i.test(a.name))||cl[0];if(c)petMixer.clipAction(c).play()}
      catch(e){console.warn('pet',e)}}}
  await setBoss(s.boss||null);await setChest(s.chest||null);
  const duo=!!(s.boss||s.chest);fightStop();hero.position.x=duo?-heroH*.42:0;hero.rotation.y=duo?.7:0;aura.position.x=hero.position.x;turn.rotation.y=0;
  if(petObj)petObj.visible=!duo;frameCam();need=true}

function frameCam(){if(!host)return;const asp=cam.aspect||1,fh=Math.tan(THREE.MathUtils.degToRad(cam.fov/2));
  if(npc&&npc.parent&&!(hero&&hero.visible)){const d=Math.max(1.9/fh,2.5/(fh*asp));cam.position.set(0,2.6,d-1);cam.lookAt(0,1.45,-.8);sun.shadow.camera.updateProjectionMatrix();return}
  const wide=(boss||chest)?2.1:1.6,dH=heroH*1.25/(2*fh),dW=heroH*wide/(2*fh*asp),d=Math.max(dH,dW);cam.position.set(0,heroH*.62,d);cam.lookAt(0,heroH*.47,0);camBase.copy(cam.position);
  sun.shadow.camera.updateProjectionMatrix()}
function setBG(){if(sceneName!=='forest'){const bg=new THREE.Color(sceneName==='shop'?0x1a1612:sceneName==='forge'?0x1a100a:0x17120e);scene.background=bg;scene.fog=new THREE.Fog(bg,heroH*4,heroH*8);return}
  const cs=getComputedStyle(document.documentElement),c=new THREE.Color((cs.getPropertyValue('--pine')||'#1f4a3a').trim()||'#1f4a3a');
  const bg=c.clone().lerp(new THREE.Color(0xcfe3d2),.32);scene.background=bg;scene.fog=new THREE.Fog(bg,heroH*4,heroH*9)}

let host=null,running=false,visible=true,need=true,drag=null,petHop=0;
const ro=new ResizeObserver(()=>size());const io=new IntersectionObserver(es=>{visible=es[0]?.isIntersecting!==false});
function size(){if(!host)return;const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();frameCam();need=true}
cv.addEventListener('pointerdown',e=>{drag={x:e.clientX,r:turn.rotation.y};cv.style.cursor='grabbing';cv.setPointerCapture?.(e.pointerId)});
cv.addEventListener('pointermove',e=>{if(drag)turn.rotation.y=drag.r+(e.clientX-drag.x)*.012});
const endDrag=()=>{drag=null;cv.style.cursor='grab'};cv.addEventListener('pointerup',endDrag);cv.addEventListener('pointercancel',endDrag);

const camBase=new THREE.Vector3();
/* ---------- boss fight: each weapon gets its own attack (KayKit Character Animations 1.1, CC0) ---------- */
let combatP=null;const combatClips=()=>combatP||(combatP=load('anim/Rig_Medium_Combat.glb').then(g=>g.animations.forEach(a=>{if(!clips[a.name])clips[a.name]=a})).catch(e=>console.warn('combat clips',e)));
const MAGIC=/^(staff|orb|tome)$/,SHIELD=/^(buckler|kite)$/;
// clip, seconds into the clip when the blow lands
const MELEE={sword:[['Melee_1H_Attack_Slice_Diagonal',.45],['Melee_1H_Attack_Chop',.62]],axe:[['Melee_1H_Attack_Chop',.62],['Melee_2H_Attack_Chop',.8]],
  hammer:[['Melee_2H_Attack_Chop',.8],['Melee_1H_Attack_Jump_Chop',.78]],dagger:[['Melee_1H_Attack_Stab',.55],['Melee_1H_Attack_Slice_Diagonal',.45]],
  none:[['Melee_Unarmed_Attack_Punch_A',.47],['Melee_Unarmed_Attack_Kick',.45]]};
let fight=0,fx=[],lunge=null,shake=0;const wait=ms=>new Promise(r=>setTimeout(r,ms));
function fightStop(){fight++;nockOff();if(lunge&&hero){hero.position.x=lunge.x0;hero.rotation.y=lunge.r0;aura.position.x=lunge.x0}lunge=null;fx.forEach(f=>f.o.parent&&f.o.parent.remove(f.o));fx=[];shake=0;bossFlash(0)}
function attackStyle(){const w=curW?.art,o=curO?.art;if(w==='bow')return{kind:'bow'};
  if(MAGIC.test(w||'')||(!w&&MAGIC.test(o||'')))return{kind:'magic',tint:(MAGIC.test(w||'')?curW:curO).t||'#7fd0ff'};
  let list=(MELEE[w]||(w?MELEE.sword:MELEE.none)).slice();if(w==='dagger'&&o==='dagger')list=[['Melee_Dualwield_Attack_Slice',.75],...list];
  if(SHIELD.test(o||''))list.push(['Melee_Block_Attack',.4]);return{kind:'melee',list}}
const handPos=left=>{const b=(left?bone('handslotl','handslot.l'):bone('handslotr','handslot.r'))||hero;const v=new THREE.Vector3();b.getWorldPosition(v);return turn.worldToLocal(v)};
const bossPos=()=>new THREE.Vector3(boss.position.x-heroH*.06,heroH*.55,boss.position.z);
let flashMats=null;function bossFlash(k){if(!boss)return;if(!flashMats){flashMats=[];boss.traverse(m=>{if(m.isMesh&&m.material?.emissive){m.material=m.material.clone();flashMats.push(m.material)}})}
  flashMats.forEach(m=>{m.emissive.setRGB(k,k*.18,k*.08);m.emissiveIntensity=1})}
function burst(at,color,big){const g=new THREE.Group();g.position.copy(at);const c=new THREE.Color(color);
  const ring=new THREE.Mesh(new THREE.RingGeometry(heroH*.03,heroH*.042,28),new THREE.MeshBasicMaterial({color:c,transparent:true,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending}));ring.lookAt(cam.position.clone().sub(turn.position));g.add(ring);
  const sparks=[];for(let i=0;i<(big?18:10);i++){const m=new THREE.Mesh(new THREE.SphereGeometry(heroH*.014,6,4),new THREE.MeshBasicMaterial({color:c.clone().lerp(new THREE.Color(0xffffff),Math.random()*.6),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
    m.userData.v=new THREE.Vector3(Math.random()-.5,Math.random()*.9,Math.random()-.3).normalize().multiplyScalar(heroH*(big?1.6:1.1)*(.5+Math.random()));g.add(m);sparks.push(m)}
  const l=new THREE.PointLight(c,big?10:6,heroH*1.2,1.8);g.add(l);turn.add(g);
  fx.push({o:g,life:big?.7:.5,age:0,step(f,dt){const k=f.age/f.life;ring.scale.setScalar(1+k*(big?7:4.5));ring.material.opacity=(1-k)*.9;l.intensity=(big?10:6)*(1-k);
    sparks.forEach(m=>{m.position.addScaledVector(m.userData.v,dt);m.userData.v.y-=heroH*2.2*dt;m.material.opacity=1-k})}})}
function arrowMesh(){const o=new THREE.Group(),wood=new THREE.MeshStandardMaterial({color:0x8a5a2b,roughness:.8}),tip=new THREE.MeshStandardMaterial({color:0xc9d2da,metalness:.8,roughness:.3});
  const L=heroH*.36,sh=new THREE.Mesh(new THREE.CylinderGeometry(heroH*.006,heroH*.006,L,6),wood);sh.rotation.x=Math.PI/2;o.add(sh);
  const hd=new THREE.Mesh(new THREE.ConeGeometry(heroH*.016,heroH*.045,6),tip);hd.rotation.x=Math.PI/2;hd.position.z=L/2;o.add(hd);
  const fl=new THREE.MeshStandardMaterial({color:0xe8e2d0,side:THREE.DoubleSide});for(const r of[0,Math.PI/2]){const f=new THREE.Mesh(new THREE.PlaneGeometry(heroH*.03,heroH*.055),fl);f.rotation.set(Math.PI/2,0,r);f.position.z=-L/2+heroH*.035;o.add(f)}
  o.traverse(m=>{if(m.isMesh)m.castShadow=true});o.userData.L=L;return o}
// the arrow on the string while drawing: tail at the drawing hand, pointing through the bow hand
let nock=null;function nockOn(){if(!nock){nock=arrowMesh();turn.add(nock)}nock.visible=true}function nockOff(){if(nock)nock.visible=false}
const _pl=new THREE.Vector3(),_pr=new THREE.Vector3();
let strDraw=0;function bowString(v){strDraw=v;attached.forEach(o=>o.traverse(m=>{if(m.isMesh&&m.morphTargetInfluences&&m.morphTargetInfluences.length)m.morphTargetInfluences[0]=v}))}
function nockTick(){if(!hero)return;const L=bone('handslotl','handslot.l'),R=bone('handslotr','handslot.r');if(!L||!R)return;
  const on=!!(nock&&nock.visible);if(!on){if(strDraw)bowString(0);return}
  L.getWorldPosition(_pl);R.getWorldPosition(_pr);bowString(Math.max(0,Math.min(1,(_pl.distanceTo(_pr)-heroH*.12)/(heroH*.18))));turn.worldToLocal(_pl);turn.worldToLocal(_pr);const dir=_pl.clone().sub(_pr).normalize();
  nock.position.copy(_pr).addScaledVector(dir,nock.userData.L/2-heroH*.01);nock.lookAt(_pl.clone().addScaledVector(dir,heroH))}
function projectile(kind,tint){return new Promise(res=>{const from=handPos(kind==='bow'),to=bossPos();let o,trail=null;
  if(kind==='bow'){o=arrowMesh();if(nock&&nock.visible){from.copy(nock.position)}nockOff()}
  else{const c=new THREE.Color(tint);o=new THREE.Group();o.add(new THREE.Mesh(new THREE.SphereGeometry(heroH*.045,12,8),new THREE.MeshBasicMaterial({color:c.clone().lerp(new THREE.Color(0xffffff),.45)})));
    const halo=new THREE.Mesh(new THREE.SphereGeometry(heroH*.08,12,8),new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.35,depthWrite:false}));o.add(halo);o.add(new THREE.PointLight(c,9,heroH*1.2,1.6));trail={c,t:0}}
  o.position.copy(from);turn.add(o);const dur=kind==='bow'?.26:.42,arc=kind==='bow'?heroH*.06:heroH*.14,id=fight;
  fx.push({o,life:dur,age:0,step(f,dt){const k=Math.min(1,f.age/dur),p=from.clone().lerp(to,k);p.y+=Math.sin(k*Math.PI)*arc;
    const ahead=from.clone().lerp(to,Math.min(1,k+.05));ahead.y+=Math.sin(Math.min(1,k+.05)*Math.PI)*arc;o.position.copy(p);o.lookAt(ahead);
    if(trail&&(trail.t+=dt)>.02){trail.t=0;const d=new THREE.Mesh(new THREE.SphereGeometry(heroH*.03,8,6),new THREE.MeshBasicMaterial({color:trail.c,transparent:true,opacity:.6,depthWrite:false}));d.position.copy(p);turn.add(d);
      fx.push({o:d,life:.3,age:0,step(g){d.material.opacity=.6*(1-g.age/g.life);d.scale.setScalar(1-g.age/g.life*.7)}})}},
    done(){if(id===fight)res()}})})}
async function landHit(dead,last,color){if(!boss)return;const big=dead&&last;burst(bossPos(),color,big);shake=big?.45:.18;
  bossFlash(.4);setTimeout(()=>bossFlash(.18),70);setTimeout(()=>bossFlash(0),160);
  bossPlay(big?'Death_A':(Math.random()<.5?'Hit_A':'Hit_B'),false)}
async function hitBoss(dead,n){fightStop();const id=fight;if(!hero||!boss){return}
  await combatClips();if(id!==fight)return;const st=attackStyle(),count=Math.max(1,Math.min(3,n|0||1)),baseX=hero.position.x,baseR=hero.rotation.y;
  for(let i=0;i<count;i++){if(id!==fight)return;const last=i===count-1;
    if(st.kind==='bow'){lunge={x0:baseX,r0:baseR,dx:0,dr:.6,t:0,inn:.25,hold:2.1};play('Ranged_Bow_Draw',false);await wait(480);if(id!==fight)return;nockOn();await wait(470);if(id!==fight)return;
      play('Ranged_Bow_Release',false);await wait(60);await projectile('bow');if(id!==fight)return;await landHit(dead,last,'#f4e7c2');await wait(last?500:350)}
    else if(st.kind==='magic'){lunge={x0:baseX,r0:baseR,dx:0,dr:.55,t:0,inn:.2,hold:1.2};play('Ranged_Magic_Shoot',false);await wait(260);if(id!==fight)return;
      await projectile('magic',st.tint);if(id!==fight)return;await landHit(dead,last,st.tint);await wait(last?500:300)}
    else{const [clip,at]=st.list[(i+(Math.random()*st.list.length|0))%st.list.length];lunge={x0:baseX,r0:baseR,dx:heroH*.33,dr:.75,t:0,inn:.22,hold:at+.25};
      play(clip,false);await wait(at*1000);if(id!==fight)return;await landHit(dead,last,curW?.t||'#ffd27a');await wait(last?650:420)}}
  if(id===fight&&!dead)setTimeout(()=>{if(id===fight&&boss)bossPlay('Skeletons_Taunt',false)},900)}
function fightTick(dt){nockTick();if(lunge&&hero){const L=lunge;L.t+=dt;const out=.35;let k;
    if(L.t<L.inn)k=L.t/L.inn;else if(L.t<L.inn+L.hold)k=1;else if(L.t<L.inn+L.hold+out)k=1-(L.t-L.inn-L.hold)/out;else{k=0;lunge=null}
    k=k*k*(3-2*k);hero.position.x=L.x0+L.dx*k;hero.rotation.y=L.r0+L.dr*k;aura.position.x=hero.position.x}
  for(let i=fx.length-1;i>=0;i--){const f=fx[i];f.age+=dt;f.step(f,dt);if(f.age>=f.life){f.o.parent&&f.o.parent.remove(f.o);fx.splice(i,1);f.done&&f.done()}}
  if(shake>0){shake=Math.max(0,shake-dt);const a=shake*heroH*.03;cam.position.set(camBase.x+(Math.random()-.5)*a,camBase.y+(Math.random()-.5)*a,camBase.z)}
  else if(camBase.lengthSq())cam.position.copy(camBase)}
const clock=new THREE.Clock();let portraitKey='';
function tick(){if(!host||!host.isConnected){running=false;return}requestAnimationFrame(tick);const dt=Math.min(clock.getDelta(),.05);if(!visible)return;
  mixer?.update(dt);petMixer?.update(dt);bossMixer?.update(dt);fightTick(dt);npcMixer?.update(dt);if(showG){showG.rotation.y+=dt*1.3;showG.position.y=heroH*(.62+Math.sin(performance.now()/600)*.02)}const t=performance.now();
  if(lid){lidCur+=(lidT-lidCur)*Math.min(1,dt*7);lid.rotation.x=-lidCur;if(chestLight)chestLight.intensity=lidCur>0?14*lidCur+Math.sin(t/90)*2:0}
  if(sceneName!=='forest')torches.forEach((l,i)=>l.intensity=26+Math.sin(t/110+i*2)*4+Math.sin(t/37+i)*2);
  if(petHop>0&&petObj){petHop=Math.max(0,petHop-dt);petObj.position.y=petY+Math.abs(Math.sin(petHop*9))*heroH*.12}
  if(petObj&&PETS[petKey]?.fly)petObj.position.y=petY+Math.sin(t/480)*heroH*.03;
  aura.material.opacity=.4+.22*Math.sin(t/420);renderer.render(scene,cam)}
function start(){if(!running){running=true;clock.getDelta();requestAnimationFrame(tick)}}

function snap(){if(!hero)return null;const r=turn.rotation.y;turn.rotation.y=0;const pv=petObj?petObj.visible:false;if(petObj)petObj.visible=false;
  const pc=new THREE.PerspectiveCamera(28,cam.aspect,.1,100);pc.position.set(0,heroH*.74,heroH*1.75);pc.lookAt(0,heroH*.68,0);mixer?.update(0);
  renderer.render(scene,pc);const w=cv.width,h=cv.height,s=Math.min(w,h),c=document.createElement('canvas');c.width=c.height=160;
  c.getContext('2d').drawImage(cv,(w-s)/2,(h-s)/2,s,s,0,0,160,160);turn.rotation.y=r;if(petObj)petObj.visible=pv;renderer.render(scene,cam);
  try{return c.toDataURL('image/png')}catch(e){return null}}

function mount(h,spec,anim){if(host!==h){io.disconnect();ro.disconnect();host=h;h.appendChild(cv);ro.observe(h);io.observe(h);visible=true;size()}
  setBG();start();if(hero&&spec.model===heroKey){const st=h.closest('.stage');st&&st.classList.add('on3d')}
  apply(spec).then(()=>{if(host!==h)return;const st=h.closest('.stage');st&&st.classList.add('on3d');if(anim)play(anim,false);
    if(spec.portrait){const k=JSON.stringify([spec.model,spec.head,spec.cape,spec.weapon,spec.offhand,spec.dye,spec.shave]);if(k!==portraitKey){setTimeout(()=>{const u=snap();if(u){portraitKey=k;window.dispatchEvent(new CustomEvent('hero3d-portrait',{detail:u}))}},400)}}})
  .catch(e=>{console.warn('hero3d',e);window.dispatchEvent(new Event('hero3d-fail'))})}
function unmount(){io.disconnect();ro.disconnect();host=null;cv.remove()}

window.Hero3D={mount,unmount,play:(n)=>play(n,false),
  openChest(){lidT=1.15;play('Interact',false)},
  hitBoss(dead,n){hitBoss(dead,n).catch(e=>console.warn('fight',e))},
  petHappy(){petHop=1.1;play('Interact',false)},
  npcAct(n){npcPlay(n||'Interact',false)}};
window.dispatchEvent(new Event('hero3d-ready'));
