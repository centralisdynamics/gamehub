import * as THREE from 'three';
import './style.css';

const $ = (id) => document.getElementById(id);
const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
const TAU = Math.PI * 2;
const V3 = (x=0,y=0,z=0) => new THREE.Vector3(x,y,z);
const WIDTH = () => innerWidth, HEIGHT = () => innerHeight;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#83bfd6');
scene.fog = new THREE.FogExp2('#8ab8b9', 0.000115);
const camera = new THREE.PerspectiveCamera(75, WIDTH()/HEIGHT(), .5, 15000);
const renderer = new THREE.WebGLRenderer({antialias: true, powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8));
renderer.setSize(WIDTH(), HEIGHT());
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.3;
$('scene').appendChild(renderer.domElement);
const hemi = new THREE.HemisphereLight('#e8f7ff','#596b47',2.15); scene.add(hemi);
const sunlight = new THREE.DirectionalLight('#fff5d4',2.8); sunlight.position.set(-1600,2500,-900); scene.add(sunlight);
const mat = (color, metalness=.1, roughness=.77, extra={})=>new THREE.MeshStandardMaterial({color,metalness,roughness,...extra});
const sandMat=mat('#d1bc75'), grassMat=mat('#61835c'), grassDark=mat('#456953'), rockMat=mat('#7c8071'), jetMat=mat('#aab7bc',.65,.42), jetDark=mat('#344956',.55,.52), canopyMat=mat('#142f42',.4,.12,{transparent:true,opacity:.78}), greenMat=new THREE.MeshBasicMaterial({color:'#56ffb8'}), burnMat=new THREE.MeshBasicMaterial({color:'#63d4fa',transparent:true,opacity:.83,depthWrite:false});
const sea = new THREE.Mesh(new THREE.PlaneGeometry(24000,24000,1,1),mat('#187d9a',.5,.27)); sea.rotation.x=-Math.PI/2;sea.position.y=-9;scene.add(sea);
const oceanLines = new THREE.Group(); scene.add(oceanLines);
for(let i=0;i<180;i++){const x=(Math.random()-.5)*16000,z=(Math.random()-.5)*16000;const mesh=new THREE.Mesh(new THREE.PlaneGeometry(20+Math.random()*80,.9),new THREE.MeshBasicMaterial({color:'#a2edeb',transparent:true,opacity:.1+Math.random()*.14,depthWrite:false}));mesh.rotation.x=-Math.PI/2;mesh.rotation.z=Math.random()*.45;mesh.position.set(x,-8.6,z);oceanLines.add(mesh)}
function terrainHeight(x,z){
 const a = Math.exp(-Math.pow((x-1000)/2700,2)-Math.pow((z+2200)/2400,2));
 const b = Math.exp(-Math.pow((x+3200)/1800,2)-Math.pow((z-1000)/1900,2));
 const c = Math.exp(-Math.pow((x-3700)/1400,2)-Math.pow((z-2800)/1600,2));
 const land=Math.max(a,b*.85,c*.78);
 const hills=(Math.sin(x*.0014)*Math.cos(z*.00115)*88 + Math.sin(x*.003+z*.002)*32 + Math.sin(z*.0045)*17);
 return -32+land*(380+hills)*Math.min(1,Math.max(0,(land-.14)*3.5));
}
const groundGeometry = new THREE.PlaneGeometry(16000,16000,150,150);
groundGeometry.rotateX(-Math.PI/2);
const pos = groundGeometry.getAttribute('position'), terrainColors=[];
const sand=new THREE.Color('#c3ab74'), green=new THREE.Color('#507b51'), peak=new THREE.Color('#929087'), beach=new THREE.Color('#cebe8c');
for(let i=0;i<pos.count;i++){
 const x=pos.getX(i),z=pos.getZ(i),h=terrainHeight(x,z); pos.setY(i,h);
 let color= h<12 ? sand.clone().lerp(beach,clamp(h/12,0,1)) : h<155 ? beach.clone().lerp(green,clamp((h-12)/110,0,1)) : green.clone().lerp(peak,clamp((h-155)/260,0,1));
 color.multiplyScalar(.88+Math.sin(x*.007+z*.013)*.035);terrainColors.push(color.r,color.g,color.b);
}
groundGeometry.setAttribute('color',new THREE.Float32BufferAttribute(terrainColors,3));groundGeometry.computeVertexNormals();
const terrain = new THREE.Mesh(groundGeometry,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,side:THREE.DoubleSide}));scene.add(terrain);
// Scattered low-poly trees, roads and a runway give the landscape arcade-scale landmarks.
const treeTrunk=new THREE.CylinderGeometry(3,5,15,4),treeCrown=new THREE.ConeGeometry(19,43,5);
const trunkMat=mat('#4e5642'),leafMat=mat('#2d6c4d');
for(let i=0;i<370;i++){
 const x=(Math.random()-.5)*12000,z=(Math.random()-.5)*12000,y=terrainHeight(x,z);
 if(y<33||y>310)continue;
 const tree=new THREE.Group(),trunk=new THREE.Mesh(treeTrunk,trunkMat),crown=new THREE.Mesh(treeCrown,leafMat);
 trunk.position.y=8;crown.position.y=34;tree.add(trunk,crown);tree.position.set(x,y,z);const s=.65+Math.random()*1.55;tree.scale.setScalar(s);scene.add(tree);
}
function box(g,m,w,h,d,x,y,z){let o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);g.add(o);return o}
function cone(g,m,r,h,x,y,z,segments=8){let o=new THREE.Mesh(new THREE.ConeGeometry(r,h,segments),m);o.position.set(x,y,z);g.add(o);return o}
function cylinder(g,m,rt,rb,h,x,y,z,segments=9){let o=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,segments),m);o.position.set(x,y,z);g.add(o);return o}
function createJet(){
 // Detailed original single-engine fighter inspired by the F-16 silhouette.
 // Model forward is -Z; wingspan, intake and tail remain aligned to flight direction.
 const g=new THREE.Group();
 const skin=mat('#aebcc4',.82,.31),light=mat('#d3dce0',.72,.34),
       dark=mat('#334552',.64,.42),edge=mat('#667d8a',.8,.33),
       panel=mat('#758c9a',.76,.43),glass=mat('#122e46',.58,.12),
       black=mat('#101a25',.4,.38),metal=mat('#6d7d89',.9,.25);
 const add=(geo,material,x=0,y=0,z=0)=>{const m=new THREE.Mesh(geo,material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;g.add(m);return m};
 const beam=(w,h,d,x,y,z,m=skin)=>add(new THREE.BoxGeometry(w,h,d),m,x,y,z);
 const tube=(r1,r2,len,x,y,z,m=skin,n=20)=>{
   const o=add(new THREE.CylinderGeometry(r1,r2,len,n),m,x,y,z);o.rotation.x=Math.PI/2;return o;
 };
 const wedge=(coords,y,material)=>{
   const sh=new THREE.Shape();sh.moveTo(coords[0][0],coords[0][1]);
   for(let i=1;i<coords.length;i++)sh.lineTo(coords[i][0],coords[i][1]);
   sh.closePath();const m=add(new THREE.ShapeGeometry(sh),material,0,y,0);
   m.rotation.x=-Math.PI/2;m.material.side=THREE.DoubleSide;return m;
 };
 // Streamlined fuselage, pointed radome, dorsal spine and smooth aft engine.
 tube(2.05,2.55,26,0,.05,-.6,skin,24);
 const nose=add(new THREE.ConeGeometry(2.12,14,24),light,0,.12,-20.2);
 nose.rotation.x=-Math.PI/2;
 tube(2.6,2.55,7,0,-.15,13.5,skin,24);
 tube(1.9,1.9,2.2,0,-.12,17.6,black,28);
 tube(1.42,1.42,1.1,0,-.12,18.9,metal,28);
 tube(1.06,1.06,.65,0,-.12,19.5,black,24);
 beam(2.5,1.0,13,0,1.9,3,skin);
 // Delta-trapezoidal wings with swept leading edges, wing root extensions.
 wedge([[0,-10],[4,-8.5],[19,3],[19.5,5.1],[13,7.4],[3.8,8],[0,6.5]],-.2,skin);
 wedge([[0,-10],[-4,-8.5],[-19,3],[-19.5,5.1],[-13,7.4],[-3.8,8],[0,6.5]],-.2,skin);
 wedge([[0,-9],[3.8,-8],[14,3.5],[13,4.2],[3.5,2.8]],-.14,light);
 wedge([[0,-9],[-3.8,-8],[-14,3.5],[-13,4.2],[-3.5,2.8]],-.14,light);
 // Aileron panels and underwing pylons.
 for(const side of [-1,1]){
   wedge([[side*10,5.9],[side*18.8,4.6],[side*13.3,7.25],[side*10.1,7.4]],-.11,panel);
   beam(.65,.35,3.8,side*11,-1.0,3.4,dark);
   beam(.45,.3,2.5,side*16,-.8,4.2,edge);
   // Two aft horizontal stabilizers.
   wedge([[side*1.5,9],[side*9.3,12.3],[side*9.8,14.2],[side*2.2,15.1]],.3,skin);
   wedge([[side*4.8,13.5],[side*9.4,13.5],[side*2.8,15]],.34,panel);
   const lightTip=add(new THREE.SphereGeometry(.38,10,8),
     new THREE.MeshBasicMaterial({color:side<0?'#f84c5e':'#79ff8e'}),side*19.1,-.02,4.4);
 }
 // Air intake under the canopy with dark recessed mouth.
 beam(4.6,1.55,6.2,0,-2.0,-7.4,dark);
 beam(3.7,.65,1.0,0,-2.1,-10.7,black);
 beam(3.4,.25,5.2,0,-2.8,-6.8,metal);
 // Single large bubble canopy, framed cockpit and pilot silhouette.
 const canopy=add(new THREE.SphereGeometry(1,28,18),glass,0,2.25,-8.4);
 canopy.scale.set(2.0,1.15,5.5);
 const rim=add(new THREE.TorusGeometry(1.95,.12,8,32,Math.PI),edge,0,2.15,-7.3);
 rim.rotation.x=Math.PI/2;
 beam(.16,.2,3.6,0,3.25,-6.1,dark);
 const seat=beam(1.2,.6,1.4,0,1.8,-6.5,black);
 // Tall single swept vertical stabilizer, both visible sides.
 const finShape=new THREE.Shape();
 finShape.moveTo(0,0);finShape.lineTo(3.5,0);
 finShape.lineTo(7.9,8.5);finShape.lineTo(9.8,8.5);
 finShape.lineTo(8.5,0);finShape.closePath();
 const fin=add(new THREE.ShapeGeometry(finShape),skin,0,1.65,7.6);
 fin.rotation.y=Math.PI/2;
 const finEdge=beam(.25,.35,4,0,8.0,15.2,dark);
 // Engine nozzle petals and luminous afterburner.
 for(let i=0;i<16;i++){
   const theta=i*TAU/16;
   const petal=beam(.58,.19,2.7,Math.cos(theta)*1.72-.02,
     Math.sin(theta)*1.72-.12,18.3,metal);
   petal.rotation.z=theta;
 }
 const flame=add(new THREE.ConeGeometry(1.65,12,20,1,true),burnMat,0,-.12,24.2);
 flame.rotation.x=Math.PI/2;
 const core=add(new THREE.ConeGeometry(.9,9,18,1,true),
   new THREE.MeshBasicMaterial({color:'#d6f7ff',transparent:true,opacity:.75,depthWrite:false}),
   0,-.12,23);
 core.rotation.x=Math.PI/2;
 // Subtle panel and navigation details.
 for(const side of [-1,1]){
   beam(.12,.12,6,side*3.2,.45,2.0,edge);
   beam(.15,.1,4.8,side*1.2,1.3,-13,panel);
 }
 g.userData.flame=flame;
 g.userData.flameCore=core;
 return g;
}
const playerMesh=createJet();scene.add(playerMesh);
// Spawn objects in a nearby zone so the first seconds are engaging.
function createPlaneEnemy(type='fighter'){
 const g=new THREE.Group(), body=mat(type==='cessna'?'#f9ead5':'#b9a7a1',.3,.55),accent=mat(type==='cessna'?'#d85143':'#555a69');
 let fus=cylinder(g,body,1.5,1.8,12,0,0,0,8);fus.rotation.x=Math.PI/2;
 let nose=cone(g,body,1.5,5,0,0,-8,8);nose.rotation.x=-Math.PI/2;
 box(g,body,type==='cessna'?17:13,.35,3,0,0,0);
 box(g,accent,7,.3,2.5,0,.45,5);
 box(g,accent,.4,4,3,0,2,5.5);
 if(type==='cessna'){box(g,accent,.55,.4,5,0,0,-10);box(g,accent,4,.45,.3,0,0,-12)}
 return g;
}
function createShip(type){
 const g=new THREE.Group();const hull=mat(type==='tanker'?'#943d36':'#3c6e82',.35,.7);
 box(g,hull,type==='tanker'?46:24,8,type==='tanker'?130:58,0,0,0);
 box(g,mat('#d4d7c8'),type==='tanker'?20:17,13,22,0,10,21);
 if(type==='tanker')for(let i=-2;i<=2;i++)cylinder(g,mat('#c0b8a8'),7,7,10,0,9,i*19-20,12);
 else {box(g,mat('#d1dde0'),12,9,13,0,22,16)}
 return g;
}
function createVehicle(type){const g=new THREE.Group(),c=mat(type==='truck'?'#788e6d':'#576b5c');box(g,c,type==='truck'?13:18,5,type==='truck'?25:29,0,4,0);if(type==='tank'){cylinder(g,mat('#414a46'),5,5,3,0,8,-2);const barrel=cylinder(g,mat('#2d3937'),.95,.95,19,0,10,-14);barrel.rotation.x=Math.PI/2}else box(g,mat('#aab8b6'),11,8,8,0,10,-8);return g}
const enemies=[];
function addEnemy(type,x,z,y=null){let mesh,health=type==='tanker'?7:type==='tank'?4:type==='truck'?2:type==='boat'?3:type==='cessna'?2:3;
 if(type==='cessna'||type==='fighter')mesh=createPlaneEnemy(type);else if(type==='boat'||type==='tanker')mesh=createShip(type);else mesh=createVehicle(type);
 const altitude=y===null?(type==='boat'||type==='tanker'?-3:terrainHeight(x,z)+5):y;
 const enemy={type,mesh,health,maxHealth:health,alive:true,base:V3(x,altitude,z),phase:Math.random()*TAU,angle:Math.random()*TAU,radius:type==='cessna'||type==='fighter'?380+Math.random()*400:0,velocity:0};
 mesh.position.copy(enemy.base);scene.add(mesh);enemies.push(enemy);return enemy;
}
addEnemy('fighter',650,-1800,650);addEnemy('fighter',-1400,-2800,850);addEnemy('cessna',950,-3300,440);addEnemy('cessna',-1600,-900,500);
addEnemy('tank',1500,-2400);addEnemy('tank',-700,-2600);addEnemy('truck',800,-1400);addEnemy('truck',2500,-1800);addEnemy('boat',-350,-4600);addEnemy('boat',1500,-5500);addEnemy('tanker',-1200,-5300);
const smokeGeometry=new THREE.SphereGeometry(1,7,5);
const projectileGeometry=new THREE.SphereGeometry(.95,7,5);
const projectiles=[],particles=[],contrails=[];
const state={running:false,paused:false,over:false,elapsed:0,score:0,kills:0,hull:100,throttle:.82,speed:0,heading:0,pitch:0,roll:0,controlRoll:0,controlPitch:0,flightPos:V3(0,410,2000),cameraMode:2,zoom:30,lookYaw:0,lookPitch:0,lookActive:false,weapon:'gun',rockets:24,missiles:12,gunCooldown:0,rocketCooldown:0,missileCooldown:0,impactCooldown:0,warningCooldown:0,lockTarget:null,lockProgress:0,gyro:false,gyroAvailable:false,gyroInitial:null,gyroData:null,gyroEnabledAt:0,crashing:false,crashTimer:0,sound:true,shake:0,scorePopup:0};
const clock=new THREE.Clock();
const flightForward=()=>V3(Math.sin(state.heading)*Math.cos(state.pitch),Math.sin(state.pitch),-Math.cos(state.heading)*Math.cos(state.pitch)).normalize();
const flightQuaternion=()=>new THREE.Quaternion().setFromEuler(new THREE.Euler(state.pitch, -state.heading,-state.roll,'YXZ'));
const effects=new THREE.Group();scene.add(effects);
let audioCtx=null,soundTimer=0;
function initAudio(){try{audioCtx ??=new (window.AudioContext||window.webkitAudioContext)();audioCtx.resume()}catch{}}
function beep(freq=300,duration=.2,type='sawtooth',gain=.08,slide=1){if(!audioCtx||!state.sound)return;let osc=audioCtx.createOscillator(),amp=audioCtx.createGain();osc.type=type;osc.frequency.setValueAtTime(freq,audioCtx.currentTime);osc.frequency.exponentialRampToValueAtTime(Math.max(35,freq*slide),audioCtx.currentTime+duration);amp.gain.setValueAtTime(gain,audioCtx.currentTime);amp.gain.exponentialRampToValueAtTime(.0001,audioCtx.currentTime+duration);osc.connect(amp).connect(audioCtx.destination);osc.start();osc.stop(audioCtx.currentTime+duration+.01)}
let engineOsc=null,engineGain=null,engineFilter=null;
function startEngine(){if(!audioCtx||engineOsc)return;engineOsc=audioCtx.createOscillator();engineGain=audioCtx.createGain();engineFilter=audioCtx.createBiquadFilter();engineOsc.type='sawtooth';engineFilter.type='lowpass';engineFilter.frequency.value=180;engineGain.gain.value=.018;engineOsc.connect(engineFilter).connect(engineGain).connect(audioCtx.destination);engineOsc.start()}
function updateEngine(){if(!audioCtx||!engineOsc)return;engineOsc.frequency.setTargetAtTime(50+state.throttle*56,audioCtx.currentTime,.14);engineFilter.frequency.setTargetAtTime(140+state.throttle*280,audioCtx.currentTime,.1);engineGain.gain.setTargetAtTime(state.running&&!state.paused&&state.sound?.013+state.throttle*.019:0,audioCtx.currentTime,.2)}
function spawnParticles(at,count=18,color='#ffa93f',scale=1){
 for(let i=0;i<count;i++){
  const m=new THREE.Mesh(smokeGeometry,new THREE.MeshBasicMaterial({color,transparent:true,opacity:1,depthWrite:false}));const size=(1+Math.random()*4)*scale;m.scale.setScalar(size);m.position.copy(at);effects.add(m);
  particles.push({mesh:m,velocity:V3((Math.random()-.5)*130,(Math.random()-.5)*115,(Math.random()-.5)*130).multiplyScalar(scale),life:.4+Math.random()*.85,maximum:1.3,drag:.94});
 }
}
function explode(at,size=1){spawnParticles(at,21,'#ffad4b',size);spawnParticles(at,11,'#222e33',size*.9);beep(100,.45,'sawtooth',.19, .12);state.shake=Math.max(state.shake,size*1.7)}
function damageEnemy(enemy,amount){if(!enemy.alive)return;enemy.health-=amount;spawnParticles(enemy.mesh.position,3,'#ffffa7',.25);beep(360,.09,'triangle',.04,.55);if(enemy.health<=0){enemy.alive=false;scene.remove(enemy.mesh);let size=enemy.type==='tanker'?4:enemy.type==='fighter'?2.4:enemy.type==='tank'?1.8:1.2;explode(enemy.mesh.position,size);const score=enemy.type==='fighter'?600:enemy.type==='tanker'?900:enemy.type==='tank'?350:enemy.type==='cessna'?200:150;state.score+=score;state.kills++;toast(`TARGET DESTROYED  +${score}`);if(enemies.every(e=>!e.alive)){endGame(true)}}}
function toast(text){$('toast').textContent=text;$('toast').classList.add('show');state.scorePopup=1.3}
function spawnProjectile(type){let dir=flightForward(),origin=state.flightPos.clone().addScaledVector(dir,21);let speed=type==='gun'?930:type==='rocket'?360:380;
 const mesh=new THREE.Mesh(new THREE.SphereGeometry(type==='gun'?.6:type==='rocket'?1.9:2.6,7,6),new THREE.MeshBasicMaterial({color:type==='gun'?'#fff4ac':type==='rocket'?'#ffb75f':'#f4e5c7'}));
 mesh.position.copy(origin);effects.add(mesh);
 const target=type==='missile'&&state.lockTarget?.alive?state.lockTarget:null;
 projectiles.push({type,mesh,velocity:dir.multiplyScalar(speed),life:type==='gun'?2.0:type==='rocket'?7:12,target,damage:type==='gun'?1:type==='rocket'?2.1:5,trailCooldown:0});
 if(type==='gun'){beep(145,.075,'square',.04,.4);state.shake=Math.max(state.shake,.12)}
 else{beep(type==='rocket'?180:380,type==='rocket'?.27:.55,'sawtooth',.08,type==='rocket'?.18:1.8);state.shake=.45}
}
function fire(type){if(!state.running||state.paused||state.over)return;
 if(type==='gun'&&state.gunCooldown<=0){spawnProjectile('gun');state.gunCooldown=.115}
 if(type==='rocket'&&state.rocketCooldown<=0&&true){spawnProjectile('rocket');state.rocketCooldown=.45}
 if(type==='missile'&&state.missileCooldown<=0&&true){spawnProjectile('missile');state.missileCooldown=.85}
}
function nearestLock(){const forward=flightForward(),p=state.flightPos;let target=null,best=Infinity;
 for(const e of enemies){if(!e.alive)continue;let v=e.mesh.position.clone().sub(p),distance=v.length();let angle=forward.angleTo(v);if(angle<.24&&distance<4400){let score=distance*.3+angle*2600;if(score<best){target=e;best=score}}}
 return target;
}
// Aircraft move along their own nose direction.  Their turns are limited by
// speed and bank angle rather than teleporting around an orbit.
function updateEnemies(dt){for(const e of enemies){if(!e.alive)continue;
 if(e.type==='fighter'||e.type==='cessna'){
  if(!e.flight){
   // Local forward for the enemy models is -Z.
   const heading=e.angle;
   e.flight={heading,bank:0,pitch:0,turnSign:Math.random()<.5?-1:1,
     turnTimer:3+Math.random()*5,speed:e.type==='fighter'?230:125,
     home:e.base.clone(),targetAlt:e.base.y};
   e.mesh.rotation.set(0,heading,0);
  }
  const f=e.flight;
  f.turnTimer-=dt;
  if(f.turnTimer<=0){f.turnTimer=3+Math.random()*5;f.turnSign*=-1;
    f.targetAlt=Math.max(160,Math.min(1300,f.targetAlt+(Math.random()-.5)*180));}
  // Gently steer back toward the operating area if too far from home.
  const dx=f.home.x-e.mesh.position.x,dz=f.home.z-e.mesh.position.z;
  const distance=Math.hypot(dx,dz);
  let desiredHeading=f.heading+f.turnSign*.22;
  if(distance>850)desiredHeading=Math.atan2(-dx,-dz);
  const angleDelta=Math.atan2(Math.sin(desiredHeading-f.heading),Math.cos(desiredHeading-f.heading));
  const maxTurn=(e.type==='fighter'?.42:.25)*dt;
  const turn=Math.max(-maxTurn,Math.min(maxTurn,angleDelta));
  f.heading+=turn;
  const desiredBank=Math.max(-.52,Math.min(.52,-turn/Math.max(dt,.001)*1.2));
  f.bank+=(desiredBank-f.bank)*Math.min(1,dt*2.3);
  const targetPitch=Math.max(-.14,Math.min(.14,(f.targetAlt-e.mesh.position.y)/600));
  f.pitch+=(targetPitch-f.pitch)*Math.min(1,dt*.8);
  // -Z is the model's nose direction: heading=0 -> negative world Z.
  const horizontalSpeed=f.speed*Math.cos(f.pitch);
  e.mesh.position.x-=Math.sin(f.heading)*horizontalSpeed*dt;
  e.mesh.position.z-=Math.cos(f.heading)*horizontalSpeed*dt;
  e.mesh.position.y+=Math.sin(f.pitch)*f.speed*dt;
  e.mesh.rotation.set(f.pitch,f.heading,f.bank,'YXZ');
 }else if(e.type==='boat'||e.type==='tanker'){e.phase+=dt*.045;e.mesh.position.x=e.base.x+Math.sin(e.phase)*95;e.mesh.position.z=e.base.z+Math.cos(e.phase)*65;e.mesh.rotation.y=Math.sin(e.phase)*.14}
 else if(e.type==='truck'){e.phase+=dt*.13;e.mesh.position.x=e.base.x+Math.sin(e.phase)*100;e.mesh.rotation.y=.35*Math.sin(e.phase)}
}}
function updateProjectiles(dt){for(let i=projectiles.length-1;i>=0;i--){let p=projectiles[i];p.life-=dt;
 if(p.type==='missile'&&p.target?.alive){const toward=p.target.mesh.position.clone().sub(p.mesh.position).normalize().multiplyScalar(460);p.velocity.lerp(toward,clamp(dt*1.6,0,1));}
 let previous=p.mesh.position.clone();p.mesh.position.addScaledVector(p.velocity,dt);
 p.mesh.lookAt(p.mesh.position.clone().add(p.velocity));
 if(p.type!=='gun'){p.trailCooldown-=dt;if(p.trailCooldown<=0){p.trailCooldown=.09;const puff=new THREE.Mesh(smokeGeometry,new THREE.MeshBasicMaterial({color:p.type==='missile'?'#f0ece0':'#e2ad80',transparent:true,opacity:.5,depthWrite:false}));puff.position.copy(p.mesh.position);puff.scale.setScalar(2.5);effects.add(puff);particles.push({mesh:puff,velocity:V3(),life:.5,maximum:.5,drag:1})}}
 let hit=false;
 for(const e of enemies){if(!e.alive)continue;let radius=e.type==='tanker'?55:e.type==='boat'?27:e.type==='fighter'||e.type==='cessna'?14:e.type==='tank'?14:12;const distance=new THREE.Line3(previous,p.mesh.position).closestPointToPoint(e.mesh.position,true,new THREE.Vector3()).distanceTo(e.mesh.position);if(distance<radius+(p.type==='gun'?0:3)){damageEnemy(e,p.damage);if(p.type!=='gun')explode(p.mesh.position,p.type==='missile'?1.6:.85);hit=true;break}}
 let ground=terrainHeight(p.mesh.position.x,p.mesh.position.z);if(p.mesh.position.y<Math.max(-9,ground)+3){if(p.type!=='gun')explode(p.mesh.position,1.1);hit=true}
 if(hit||p.life<=0||p.mesh.position.length()>20000){effects.remove(p.mesh);p.mesh.geometry.dispose();p.mesh.material.dispose();projectiles.splice(i,1)}
}}
function updateParticles(dt){for(let i=particles.length-1;i>=0;i--){const p=particles[i];p.life-=dt;p.mesh.position.addScaledVector(p.velocity,dt);p.velocity.multiplyScalar(Math.pow(p.drag,dt*60));p.mesh.material.opacity=clamp(p.life/p.maximum,0,1);p.mesh.scale.multiplyScalar(1+dt*.5);if(p.life<=0){effects.remove(p.mesh);p.mesh.geometry.dispose();p.mesh.material.dispose();particles.splice(i,1)}}}
const keyboard=new Set();let touchSteer={active:false,pointer:null,x:0,y:0},lookPointer=null,lookAxis={x:0,y:0},fireHeld=null,gamepad=null;
// Consistent, auto-centered landscape steering. No manual axis reversals.
// Beta tilts forward/back around the phone's short axis, gamma rolls sideways.
// Landscape rotation is applied to the relative angles, NOT to absolute heading.
function gyroScreenAngle(){
 const a=screen.orientation?.angle ?? window.orientation ?? 90;
 return ((Number(a)||0)%360+360)%360;
}
function getTiltAxes(){
 if(!state.gyroData||!state.gyroInitial)return {horizontal:0,vertical:0};
 const delta=(a,b)=>((a-b+540)%360)-180;
 const beta=delta(state.gyroData.beta,state.gyroInitial.beta);
 const gamma=delta(state.gyroData.gamma,state.gyroInitial.gamma);
 // Corrected horizontal steering for the displayed flight/camera coordinate system:
 // screen top rises => climb. Screen orientation handles both landscape sides.
 const angle=gyroScreenAngle();
 let right,upward;
 if(angle===90){right=beta;upward=-gamma;}
 else if(angle===270){right=-beta;upward=gamma;}
 else if(angle===180){right=gamma;upward=beta;}
 else {right=-gamma;upward=-beta;}
 const curve=v=>{const x=Math.max(0,Math.abs(v)-2)/23;return Math.sign(v)*clamp(x,0,1);};
 return {horizontal:curve(right),vertical:curve(upward)};
}
function controlInputs(){let horizontal=0,vertical=0;
 if(keyboard.has('ArrowLeft')||keyboard.has('a'))horizontal-=1;
 if(keyboard.has('ArrowRight')||keyboard.has('d'))horizontal+=1;
 if(keyboard.has('ArrowUp')||keyboard.has('w'))vertical+=1;
 if(keyboard.has('ArrowDown')||keyboard.has('s'))vertical-=1;
 if(touchSteer.active){horizontal+=touchSteer.x;vertical-=touchSteer.y}
 if(state.gyro&&state.gyroAvailable){
  const tilt=getTiltAxes();
  // Positive horizontal = right turn; positive vertical = climb.
  horizontal+=tilt.horizontal;
  vertical+=tilt.vertical;
 }
 if(navigator.getGamepads){const pad=[...navigator.getGamepads()].find(x=>x);if(pad){horizontal+=pad.axes[0]||0;vertical-=pad.axes[1]||0;if(pad.buttons[0]?.pressed)fire(state.weapon)}}
 return {horizontal:clamp(horizontal,-1,1),vertical:clamp(vertical,-1,1)};
}
function updateFlight(dt){const input=state.lookActive?{horizontal:0,vertical:0}:controlInputs();
 const desiredRoll=input.horizontal*.98;
 state.roll=lerp(state.roll,desiredRoll,clamp(dt*3,0,1));
 state.pitch=clamp(state.pitch+input.vertical*dt*.58,-1.26,1.30);
 // Self-level pitch gently, but let players climb and dive for sustained input.
 if(Math.abs(input.vertical)<.08)state.pitch=lerp(state.pitch,0,dt*.08);
 state.heading+=(state.roll*.72+input.horizontal*.17)*dt;
 state.speed=lerp(state.speed,80+state.throttle*280,clamp(dt*.75,0,1));
 state.flightPos.addScaledVector(flightForward(),state.speed*dt);
 playerMesh.position.copy(state.flightPos);
 playerMesh.quaternion.copy(flightQuaternion());
 playerMesh.userData.flame.visible=state.cameraMode===2&&state.throttle>.79;playerMesh.userData.flame.scale.set(1,1,.55+Math.random()*.7+(state.throttle>.94?.45:0));playerMesh.userData.flameCore.visible=playerMesh.userData.flame.visible;playerMesh.userData.flameCore.scale.set(1,1,.7+state.throttle*.6);
 if(state.cameraMode===2&&state.throttle>.8&&Math.random()<dt*24){const pos=playerMesh.localToWorld(V3(0,0,14));const m=new THREE.Mesh(smokeGeometry,new THREE.MeshBasicMaterial({color:Math.random()>.5?'#ff8d38':'#8df0ff',transparent:true,opacity:.55,depthWrite:false}));m.position.copy(pos);m.scale.setScalar(1.9);effects.add(m);particles.push({mesh:m,velocity:V3(0,0,2),life:.24,maximum:.24,drag:1})}
 const ground=Math.max(-9,terrainHeight(state.flightPos.x,state.flightPos.z));
 if(state.flightPos.y<ground+6){beginCrash()}
 if(state.flightPos.y<ground+90&&state.speed>180&&state.warningCooldown<=0){beep(670,.18,'triangle',.035,1.25);state.warningCooldown=.8}
 if(Math.abs(state.flightPos.x)>7600||Math.abs(state.flightPos.z)>7600){$('warning').textContent='RETURN TO COMBAT ZONE';state.hull=Math.max(0,state.hull-dt*5);if(state.hull<=0)beginCrash()}else if(state.flightPos.y<ground+110){$('warning').textContent='PULL UP  ·  TERRAIN'}else $('warning').textContent='';
}
const up=V3(0,1,0);
const chaseCam=new THREE.Vector3(),camLook=new THREE.Vector3();
function updateCamera(dt){const f=flightForward(),q=flightQuaternion();let desired,look;
 const right=V3(1,0,0).applyQuaternion(q),localUp=V3(0,1,0).applyQuaternion(q);
 if(state.cameraMode===0){desired=state.flightPos.clone().addScaledVector(f,7).addScaledVector(localUp,2.2);look=desired.clone().addScaledVector(f,350)}
 else if(state.cameraMode===1){desired=state.flightPos.clone().addScaledVector(f,5).addScaledVector(localUp,2.1);look=desired.clone().addScaledVector(f,350)}
 else{const dist=state.zoom;desired=state.flightPos.clone().addScaledVector(f,-dist).addScaledVector(localUp,Math.min(65,dist*.27)+3);look=state.flightPos.clone().addScaledVector(f,110)}
 // Look is independent from aircraft steering, works in every view.
 const camDir=look.clone().sub(desired).normalize();const rightLook=V3(1,0,0).applyQuaternion(q);
 camDir.applyAxisAngle(up,state.lookYaw);camDir.applyAxisAngle(rightLook,state.lookPitch);
 const target=desired.clone().addScaledVector(camDir,800);
 const blend=state.cameraSnap?1:clamp(dt*(state.cameraMode===2?6.5:11),0,1);state.cameraSnap=false;
 camera.position.lerp(desired,blend);camLook.lerp(target,blend);camera.lookAt(camLook);
 if(state.shake>0){camera.position.x+=(Math.random()-.5)*state.shake;camera.position.y+=(Math.random()-.5)*state.shake;state.shake=Math.max(0,state.shake-dt*4)}
 playerMesh.visible=state.cameraMode===2 && !state.crashing;
 $('hud').classList.toggle('cockpit-on',state.cameraMode===1);
}
function refreshHUD(dt){
 $('score').textContent=`SCORE ${String(state.score).padStart(6,'0')}`;$('kills').textContent=`KILLS ${String(state.kills).padStart(2,'0')}`;$('health').textContent=`HULL ${Math.ceil(state.hull)}%`;
 const kts=Math.round(state.speed*1.9438);const feet=Math.max(0,Math.round(state.flightPos.y*3.28084));
 $('speedRead').textContent=`SPD ${String(kts).padStart(3,'0')} KT`;$('altRead').textContent=`ALT ${String(feet).padStart(5,'0')} FT`;$('headingRead').textContent=`HDG ${String(Math.round((state.heading*180/Math.PI%360+360)%360)).padStart(3,'0')}`;
 $('cockpit-speed').textContent=kts;$('cockpit-alt').textContent=feet;$('cockpit-eng').textContent=`${Math.round(state.throttle*100)}%`;
 $('throttle-read').textContent=`${Math.round(state.throttle*100)}%`;$('throttle-fill').style.height=`${state.throttle*100}%`;$('throttle-handle').style.bottom=`calc(${state.throttle*100}% - 13px)`;
 $('afterburner').classList.toggle('lit',state.throttle>=.8);
 $('rocket-count').textContent='∞';$('missile-count').textContent='∞';
 $('horizon').style.transform=`translate(-50%,-50%) rotate(${state.roll*180/Math.PI}deg) translateY(${state.pitch*105}px)`;
 $('reticle').style.opacity=state.lookActive?.55:1;
 $('rocket').classList.toggle('firing',false);$('missile').classList.toggle('firing',false);
 const markerRoot=$('target-markers');markerRoot.replaceChildren();
 let target=nearestLock();if(state.lockTarget!==target){state.lockProgress=0;state.lockTarget=target;}else if(target&&!state.lookActive)state.lockProgress=Math.min(1,state.lockProgress+dt*.85);
 $('reticle').classList.toggle('locked',!!target&&state.lockProgress>=1);
 $('lock-status').textContent=target?(state.lockProgress>=1?'MISSILE LOCK':'ACQUIRING TARGET ...'):'NO TARGET';$('lock-status').classList.toggle('good',!!target);
 for(const enemy of enemies){if(!enemy.alive)continue;const projected=enemy.mesh.position.clone().project(camera);if(projected.z<=-1||projected.z>=1||Math.abs(projected.x)>1.04||Math.abs(projected.y)>1.04)continue;const node=document.createElement('div');node.className='target-marker'+(target===enemy?' lock':'');node.style.left=`${(projected.x*.5+.5)*100}%`;node.style.top=`${(-projected.y*.5+.5)*100}%`;const t=document.createElement('span');t.className='target-text';t.textContent=`${enemy.type.toUpperCase()} ${Math.round(enemy.mesh.position.distanceTo(state.flightPos))}m`;node.appendChild(t);markerRoot.appendChild(node)}
 if(state.scorePopup>0){state.scorePopup-=dt;if(state.scorePopup<=0)$('toast').classList.remove('show')}
}
function beginCrash(){
 if(state.crashing||state.over)return;
 state.crashing=true;state.crashTimer=4.0;state.hull=0;
 explode(state.flightPos.clone(),5.2);
 spawnParticles(state.flightPos,60,'#ffac3c',2.2);
 spawnParticles(state.flightPos,28,'#252a30',3.1);
 $('crash-message').classList.remove('hidden');
 $('warning').textContent='AIRCRAFT LOST';
 beep(85,1.1,'sawtooth',.18,.23);
}
function endGame(win){if(state.over)return;state.over=true;state.running=false;$('end-label').textContent=win?'MISSION COMPLETE':'MISSION FAILED';$('end-title').textContent=win?'SKY CLEARED':'AIRCRAFT LOST';$('end-summary').textContent=`${state.kills} targets eliminated · ${state.score.toLocaleString()} points · ${Math.round(state.elapsed)} seconds airborne`;$('gameover').classList.remove('hidden');updateEngine()}
function reset(){state.crashing=false;state.crashTimer=0;$('crash-message').classList.add('hidden');state.over=false;state.running=true;state.paused=false;state.elapsed=0;state.score=0;state.kills=0;state.hull=100;state.throttle=.82;state.speed=225;state.heading=0;state.pitch=0;state.roll=0;state.flightPos.set(0,410,2000);state.rockets=24;state.missiles=12;state.lockTarget=null;state.lockProgress=0;state.lookYaw=0;state.lookPitch=0;state.lookActive=false;state.gunCooldown=0;state.rocketCooldown=0;state.missileCooldown=0;state.shake=0;state.gyroInitial=state.gyroData?{...state.gyroData}:null;camLook.set(0,400,0);camera.position.set(0,500,2100);
 for(const p of projectiles)effects.remove(p.mesh);projectiles.length=0;for(const p of particles)effects.remove(p.mesh);particles.length=0;
 for(const e of enemies){e.health=e.maxHealth;e.alive=true;e.phase=Math.random()*TAU;scene.add(e.mesh)}
 $('start-screen').classList.add('hidden');$('gameover').classList.add('hidden');$('paused').classList.add('hidden');initAudio();startEngine();beep(220,.28,'sawtooth',.06,2);refreshHUD(0);
}
function pauseGame(force){if(!state.running)return;state.paused=typeof force==='boolean'?force:!state.paused;$('paused').classList.toggle('hidden',!state.paused);updateEngine()}
function setCameraMode(mode){state.cameraMode=(mode+3)%3;state.cameraSnap=true;const names=['HUD ONLY','COCKPIT','CHASE'];$('mode-name').textContent=names[state.cameraMode];$('zoom-wrap').style.opacity=state.cameraMode===2?'1':'.42';toast(names[state.cameraMode]+' VIEW')}
function setThrottle(t){state.throttle=clamp(t,0,1)}
function setGyroReading(event){if(typeof event.beta!=='number'||typeof event.gamma!=='number')return;state.gyroAvailable=true;state.gyroData={beta:event.beta,gamma:event.gamma};if(state.gyro&&!state.gyroInitial)state.gyroInitial={...state.gyroData}}
window.addEventListener('deviceorientation',setGyroReading,{passive:true});
screen.orientation?.addEventListener?.('change',()=>{state.gyroInitial=state.gyroData?{...state.gyroData}:null;if(state.gyro)toast('ORIENTATION CHANGED · TILT RECENTERED')});
async function enableMotionAutomatically(){
 if(!window.isSecureContext||typeof DeviceOrientationEvent==='undefined')return;
 try{
  if(typeof DeviceOrientationEvent.requestPermission==='function'){
   if(await DeviceOrientationEvent.requestPermission()!=='granted')return;
  }
  state.gyro=true;
  state.gyroInitial=state.gyroData?{...state.gyroData}:null;
 }catch(err){console.info('Motion unavailable; touch steering remains active',err)}
}
// Installation status and motion diagnostic are deliberately visible on Android.
let installPrompt=null;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;const b=$('install-app');b.hidden=false;$('pwa-status').textContent='APP READY TO INSTALL';});
window.addEventListener('appinstalled',()=>{$('install-app').hidden=true;$('pwa-status').textContent='APP INSTALLED';installPrompt=null;});
$('install-app').addEventListener('click',async()=>{if(!installPrompt){toast('INSTALL NOT READY · CHECK PWA STATUS');return;}await installPrompt.prompt();installPrompt=null;});
async function checkInstall(){
 const report=[];
 if(!window.isSecureContext)report.push('HTTPS REQUIRED');
 try{
  const m=await fetch('/manifest.webmanifest',{cache:'no-store'});
  if(!m.ok)report.push('MANIFEST MISSING');
  else {
   const j=await m.json();
   if(!j.name||!j.start_url||!j.display||!j.icons?.some(i=>i.sizes.includes('192x192'))||!j.icons?.some(i=>i.sizes.includes('512x512')))report.push('MANIFEST INCOMPLETE');
   for(const icon of j.icons||[]){const r=await fetch(icon.src,{cache:'no-store'});if(!r.ok||!r.headers.get('content-type')?.startsWith('image/'))report.push('ICON ERROR');}
  }
 }catch{report.push('MANIFEST UNREADABLE')}
 if(!('serviceWorker' in navigator))report.push('NO SERVICE WORKER API');
 else {try{await navigator.serviceWorker.ready}catch{report.push('SERVICE WORKER NOT READY')}}
 $('pwa-status').textContent=report.length?report.join(' · '):'PWA FILES PRESENT · CHROME INSTALL CHECK PENDING';
}
if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).then(()=>checkInstall()).catch(err=>{$('pwa-status').textContent='SERVICE WORKER FAILED';console.warn(err)}));
window.addEventListener('load',checkInstall);
$('start').addEventListener('click',()=>{enableMotionAutomatically();reset()});
$('restart').addEventListener('click',()=>{enableMotionAutomatically();reset()});
$('pause').addEventListener('click',()=>pauseGame());
$('resume').addEventListener('click',()=>pauseGame(false));
$('camera-mode').addEventListener('click',()=>setCameraMode(state.cameraMode+1));
$('sound').addEventListener('click',()=>{state.sound=!state.sound;$('sound').textContent=state.sound?'♫ SOUND ON':'♫ SOUND OFF';if(state.sound){initAudio();beep(350,.12)}updateEngine()});
$('camera-zoom').addEventListener('input',e=>{state.zoom=+e.target.value;$('zoom-value').textContent=state.zoom>=1000?`${(state.zoom/1000).toFixed(2)} km`:`${state.zoom} m`});
const throttleEl=$('throttle');function throttlePointer(e){const r=throttleEl.getBoundingClientRect();setThrottle(1-(e.clientY-r.top)/r.height)}
throttleEl.addEventListener('pointerdown',e=>{e.preventDefault();throttleEl.setPointerCapture(e.pointerId);throttlePointer(e)});throttleEl.addEventListener('pointermove',e=>{if(throttleEl.hasPointerCapture(e.pointerId))throttlePointer(e)});
const lookZone=$('look-zone');
// Thumb-stick gives an absolute gaze angle: release to recenter the view.
// No gyro is added while looking, avoiding double sensitivity / spinning.
function moveLook(e){
 const rect=lookZone.getBoundingClientRect(),cx=rect.left+rect.width/2,cy=rect.top+rect.height/2;
 const r=rect.width*.43,ux=clamp((e.clientX-cx)/r,-1,1),uy=clamp((e.clientY-cy)/r,-1,1);
 lookAxis={x:ux,y:uy};
 $('look-knob').style.transform=`translate(${ux*r}px,${uy*r}px)`;
 state.lookYaw=-ux*Math.PI*.92;
 state.lookPitch=-uy*1.20;
}
lookZone.addEventListener('pointerdown',e=>{e.preventDefault();lookZone.setPointerCapture(e.pointerId);lookPointer=e.pointerId;state.lookActive=true;moveLook(e)});
lookZone.addEventListener('pointermove',e=>{if(lookPointer===e.pointerId)moveLook(e)});
function stopLook(e){if(e.pointerId!==lookPointer)return;lookPointer=null;state.lookActive=false;lookAxis={x:0,y:0};$('look-knob').style.transform='translate(0px,0px)'}
lookZone.addEventListener('pointerup',stopLook);lookZone.addEventListener('pointercancel',stopLook);lookZone.addEventListener('lostpointercapture',stopLook);
for(const btn of document.querySelectorAll('.weapon')){const type=btn.dataset.weapon;
 btn.addEventListener('pointerdown',e=>{e.preventDefault();btn.setPointerCapture(e.pointerId);state.weapon=type;fireHeld=type;btn.classList.add('firing');fire(type)});
 for(const evt of ['pointerup','pointercancel','lostpointercapture'])btn.addEventListener(evt,()=>{if(fireHeld===type)fireHeld=null;btn.classList.remove('firing')})
}
renderer.domElement.addEventListener('pointerdown',e=>{if(!state.running||state.paused)return;renderer.domElement.setPointerCapture(e.pointerId);touchSteer.active=true;touchSteer.pointer=e.pointerId;touchSteer.x=0;touchSteer.y=0;touchSteer.startX=e.clientX;touchSteer.startY=e.clientY});
renderer.domElement.addEventListener('pointermove',e=>{if(!touchSteer.active||e.pointerId!==touchSteer.pointer)return;touchSteer.x=clamp((e.clientX-touchSteer.startX)/105,-1,1);touchSteer.y=clamp((e.clientY-touchSteer.startY)/90,-1,1)});
function stopSteer(e){if(e.pointerId===touchSteer.pointer){touchSteer.active=false;touchSteer.pointer=null;touchSteer.x=0;touchSteer.y=0}}
renderer.domElement.addEventListener('pointerup',stopSteer);renderer.domElement.addEventListener('pointercancel',stopSteer);
window.addEventListener('keydown',e=>{if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)||e.key.startsWith('Arrow'))e.preventDefault();keyboard.add(e.key.toLowerCase()===' '?'space':e.key.length===1?e.key.toLowerCase():e.key);
 if(e.repeat)return;if(e.key==='v'||e.key==='V')setCameraMode(state.cameraMode+1);
 if(e.key==='1')state.weapon='gun';if(e.key==='2')state.weapon='rocket';if(e.key==='3')state.weapon='missile';if(e.key==='Escape')pauseGame();
 if(e.key==='+'||e.key==='=')setThrottle(state.throttle+.08);if(e.key==='-'||e.key==='_')setThrottle(state.throttle-.08)
});
window.addEventListener('keyup',e=>keyboard.delete(e.key.toLowerCase()===' '?'space':e.key.length===1?e.key.toLowerCase():e.key));
window.addEventListener('resize',()=>{camera.aspect=WIDTH()/HEIGHT();camera.updateProjectionMatrix();renderer.setSize(WIDTH(),HEIGHT())});
let lastTime=performance.now();function frame(time){requestAnimationFrame(frame);const dt=Math.min(.05,(time-lastTime)/1000||.016);lastTime=time;
 if(state.running&&!state.paused&&!state.over){if(state.crashing){state.crashTimer-=dt;updateParticles(dt);updateCamera(dt);if(state.crashTimer<=0)endGame(false);updateEngine();renderer.render(scene,camera);return;}state.elapsed+=dt;state.gunCooldown=Math.max(0,state.gunCooldown-dt);state.rocketCooldown=Math.max(0,state.rocketCooldown-dt);state.missileCooldown=Math.max(0,state.missileCooldown-dt);state.warningCooldown=Math.max(0,state.warningCooldown-dt);
 if(fireHeld)fire(fireHeld);if(keyboard.has('space'))fire(state.weapon);
 if(!state.lookActive){state.lookYaw=lerp(state.lookYaw,0,clamp(dt*9,0,1));state.lookPitch=lerp(state.lookPitch,0,clamp(dt*9,0,1))}updateFlight(dt);updateEnemies(dt);updateProjectiles(dt);updateParticles(dt);updateCamera(dt);refreshHUD(dt);
 }else if(!state.running&&!state.over){playerMesh.rotation.y+=dt*.08;playerMesh.position.set(0,410,2000);updateCamera(dt);updateParticles(dt)}
 updateEngine();renderer.render(scene,camera);
}
setCameraMode(2);$('toast').classList.remove('show');requestAnimationFrame(frame);
