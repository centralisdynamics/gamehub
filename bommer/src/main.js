
(()=>{'use strict';
const canvas=document.getElementById('board'),ctx=canvas.getContext('2d'),$=id=>document.getElementById(id);
const THEMES={neon:{bg:'#101928',panel:'#182638',edge:'#26394e',triA:'#263b52',triB:'#23c6c7',light:'#e7f7ff',dark:'#fa5c9d',line:'#3c5065',bar:'#101b29',glow:'#50fff3'},light:{bg:'#dfebf0',panel:'#f5f9fa',edge:'#b6cad3',triA:'#bdd4dd',triB:'#559ba6',light:'#ffffff',dark:'#213d5b',line:'#9fb6c0',bar:'#e6eff3',glow:'#038cbd'},wood:{bg:'#29190f',panel:'#a7794a',edge:'#ad7b48',triA:'#e6cc9d',triB:'#704327',light:'#f4e8cc',dark:'#402516',line:'#4d2b1a',bar:'#ad7b48',glow:'#f8ce80'},arcade:{bg:'#121024',panel:'#211a35',edge:'#4e386f',triA:'#49315f',triB:'#a14cf6',light:'#fcdf71',dark:'#f34bba',line:'#70528e',bar:'#151026',glow:'#f3d951'}};
let theme='neon',mode='classic',opponent='ai',difficulty='medium',soundOn=true,ac=null;
function synth(kind){
  if(!soundOn)return;
  try{
    ac=ac||new (window.AudioContext||window.webkitAudioContext)();
    if(ac.state==='suspended')ac.resume().catch(()=>{});
    // Compressor keeps louder game audio controlled, especially with overlapping dice ticks.
    if(!synth.master){const compressor=ac.createDynamicsCompressor();compressor.threshold.value=-15;compressor.knee.value=12;compressor.ratio.value=5;const master=ac.createGain();master.gain.value=1.6;master.connect(compressor);compressor.connect(ac.destination);synth.master=master;}
    const notes={charge:[[130,360,.15],[220,560,.16]],launch:[[190,860,.095]],scoreTick:[[420,980,.042]],coin:[[900,1400,.065]],jackpot:[[320,700,.17],[470,1000,.19],[720,1450,.26]],puck:[[190,340,.045]],start:[[380,650,.12],[600,1000,.15]],roll:[[170,420,.08],[300,610,.08],[450,850,.07]],move:[[530,730,.095]],hit:[[680,220,.18],[320,120,.18]],double:[[360,740,.13],[640,980,.16]],win:[[380,600,.15],[540,850,.15],[760,1120,.28]],select:[[650,850,.08]],mix:[[150,300,.038],[280,160,.045]],blocked:[[350,210,.12],[220,135,.19]],menu:[[520,740,.08]],undo:[[620,350,.12]]}[kind]||[];
    notes.forEach(([f,t,d],i)=>{
      let start=ac.currentTime+i*(kind==='mix'?.028:.065),o=ac.createOscillator(),g=ac.createGain();
      o.type=mode==='bommer'?(kind==='coin'||kind==='jackpot'||kind==='roll'||kind==='move'||kind==='scoreTick'?'square':'sawtooth'):(kind==='hit'?'triangle':kind==='mix'?'sine':'sine');
      o.frequency.setValueAtTime(f,start);o.frequency.exponentialRampToValueAtTime(t,start+d);
      g.gain.setValueAtTime(.0001,start);g.gain.exponentialRampToValueAtTime(kind==='mix'?.09:kind==='scoreTick'?.07:mode==='bommer'?.16:.085,start+.008);g.gain.exponentialRampToValueAtTime(.0001,start+d);
      o.connect(g).connect(synth.master);o.start(start);o.stop(start+d+.01);
    });
  }catch(e){}
}
let gameStarted=false,history=[],pendingOpponent=null,online=null,onlineBusy=false,onlinePoll=null,onlineGeneration=0,onlineRetry=0;
let openingToken=0,openingRolls=[null,null],openingStage=0,openingAt=0,scoreToken=0,scoreAt=0,arcadeMotion=null;
let introAt=0,introFlights=[],introSoundTimer=null,scoreSoundTimer=null;
const randDie=()=>1+Math.floor(Math.random()*6);
const later=(fn,delay)=>setTimeout(fn,delay);
let board,bar,off,turn,dice,remaining,phase='roll',scores=[0,0],selected=null,rollInterval=null,aiTimer=null,anim=null,flash=null,lastTap={at:0,point:null};
const initial=()=>{let b=Array(24).fill(0);b[23]=2;b[12]=5;b[7]=3;b[5]=5;b[0]=-2;b[11]=-5;b[16]=-3;b[18]=-5;return b};
function sign(p){return p===0?1:-1}function color(p){return p===0?THEMES[theme].light:THEMES[theme].dark}
function reset(keepScores=false){openingToken++;scoreToken++;openingAt=0;scoreAt=0;introAt=0;introFlights=[];clearInterval(introSoundTimer);clearInterval(scoreSoundTimer);$('startAnnouncement').classList.remove('show');arcadeMotion=null;$('openingLayer').hidden=true;$('scoreBreakdown').hidden=true;history=[];clearTimeout(aiTimer);clearInterval(rollInterval);if(!keepScores)scores=[0,0];board=initial();bar=[0,0];off=[0,0];turn=0;dice=[];remaining=[];phase='roll';selected=null;anim=null;flash=null;$('overlay').classList.remove('show');refresh();draw();}
function activeOptions(state,p,die){let s=sign(p),b=state.b,br=state.bar,opts=[];if(br[p]){const to=p===0?24-die:die-1;if(to>=0&&to<24&&b[to]*s>=-1)opts.push({from:'bar',to,die,hit:b[to]*s===-1});return opts;}
let allHome=p===0?b.every((v,i)=>v<=0||i<=5):b.every((v,i)=>v>=0||i>=18);
for(let i=0;i<24;i++){if(b[i]*s<=0)continue;let dest=i+(p===0?-die:die);if(dest>=0&&dest<=23){if(b[dest]*s>=-1)opts.push({from:i,to:dest,die,hit:b[dest]*s===-1});}else if(allHome){let exact=p===0?i+1:24-i;if(die===exact)opts.push({from:i,to:'off',die,hit:false});else if(die>exact){let farther=p===0?b.some((v,j)=>j>i&&v>0):b.some((v,j)=>j<i&&v<0);if(!farther)opts.push({from:i,to:'off',die,hit:false});}}}return opts;}
function apply(state,p,m){let s=sign(p),b=state.b.slice(),br=state.bar.slice(),o=state.off.slice();if(m.from==='bar')br[p]--;else b[m.from]-=s;if(m.to==='off')o[p]++;else{if(b[m.to]===-s){b[m.to]=0;br[1-p]++;}b[m.to]+=s;}return {b,bar:br,off:o};}
function sequences(state,p,ds){if(!ds.length)return [[]];let result=[],hasMove=false;for(let k=0;k<ds.length;k++){if(k>0&&ds[k]===ds[k-1])continue;let options=activeOptions(state,p,ds[k]);for(let m of options){hasMove=true;let sub=sequences(apply(state,p,m),p,ds.filter((_,j)=>j!==k));for(let tail of sub)result.push([m,...tail]);}}return hasMove?result:[[]];}
function legalSequences(){if(!remaining.length)return [];let seq=sequences({b:board,bar,off},turn,remaining),longest=Math.max(...seq.map(s=>s.length));seq=seq.filter(s=>s.length===longest);if(longest===1&&remaining.length===2&&remaining[0]!==remaining[1]){let highest=Math.max(...remaining);if(seq.some(s=>s[0]?.die===highest))seq=seq.filter(s=>s[0]?.die===highest);}return seq;}
function options(){let arr=legalSequences().map(s=>s[0]).filter(Boolean),keys=new Set();return arr.filter(m=>{let key=`${m.from}:${m.to}:${m.die}`;if(keys.has(key))return false;keys.add(key);return true;});}
function setHint(msg){$('hint').textContent=msg}function moment(msg){let e=$('moment');e.textContent=msg;e.classList.remove('go');void e.offsetWidth;e.classList.add('go');}
function refresh(){
  $('undo').disabled=!gameStarted||!history.length||phase!=='move'||(opponent==='ai'&&turn===1);
  $('mode').disabled=gameStarted;$('theme').disabled=mode==='bommer';$('theme').title=mode==='bommer'?'BOMMER uses the exclusive Arcade theme':'';$('opponent').disabled=false;$('difficulty').disabled=opponent!=='ai';$('difficulty').value=difficulty;
  const canRoll=gameStarted&&phase==='roll'&&!(opponent==='ai'&&turn===1);
  const diceRow=$('diceRow');diceRow.replaceChildren();
  const doubleRolled=dice.length===2&&dice[0]===dice[1]&&phase!=='rolling';
  const faces=doubleRolled?Array(4).fill(dice[0]):dice.length===2?dice:[null,null];
  const counts=new Map();remaining.forEach(v=>counts.set(v,(counts.get(v)||0)+1));
  faces.forEach((value,i)=>{
    const die=document.createElement('div');die.className='die';die.id='d'+i;
    die.textContent=value??'–';
    if(value!==null&&phase==='move'){
      const left=counts.get(value)||0;
      if(left){counts.set(value,left-1);}else die.classList.add('used');
    }
    if(!canRoll)die.classList.add('disabled');
    if(canRoll){die.setAttribute('role','button');die.tabIndex=0;die.setAttribute('aria-label','Roll dice');}
    diceRow.appendChild(die);
  });
  const isAI=opponent==='ai';$('name0').textContent=isAI?'YOU':'PLAYER 1';$('name1').textContent=isAI?'COMPUTER':'PLAYER 2';
  [0,1].forEach(p=>{$('score'+p).textContent=scores[p];$('status'+p).textContent=`${off[p]} off · ${bar[p]} on bar`;$('player'+p).classList.toggle('active',p===turn);$('disc'+p).style.background=color(p);});
  const awaitingEnd=phase==='move'&&history.length>0&&!remaining.length||phase==='move'&&history.length>0&&!options().length;
  $('roll').disabled=!gameStarted||(phase!=='roll'&&!awaitingEnd)||(opponent==='ai'&&turn===1);
  $('roll').textContent=phase==='rolling'?'ROLLING...':awaitingEnd?'END TURN ✓':phase==='move'?'MAKE YOUR MOVE':phase==='done'?'MATCH COMPLETE':'ROLL DICE ⚡';
  $('roll').classList.toggle('end-turn',awaitingEnd);
  $('rules').innerHTML=mode==='classic'?'<b>CLASSIC</b><br>Standard backgammon: normal win 1, gammon 2, backgammon 3. Doubles = 4 moves.':'<b>BOMMER</b><br>Victory +1; each remaining checker +1 (including bar); ×2 if any on bar; ×3 Mars if none borne off. Multipliers stack.';
 if(online)refreshOnlineControls();
}
function rollDice(){if(online){if(onlineCanAct()&&phase==='roll')sendOnline({kind:'roll'});return;}if(!gameStarted||phase!=='roll'||pendingOpponent!==null)return;if(mode==='bommer')openingAt=performance.now();history=[];phase='rolling';selected=null;synth('roll');refresh();let count=0;clearInterval(rollInterval);rollInterval=setInterval(()=>{dice=[1+Math.floor(Math.random()*6),1+Math.floor(Math.random()*6)];$('d0').textContent=dice[0];$('d1').textContent=dice[1];if(count%2===0)synth('mix');count++;if(count>=9){clearInterval(rollInterval);openingAt=0;remaining=dice[0]===dice[1]?Array(4).fill(dice[0]):dice.slice();phase='move';if(dice[0]===dice[1]){moment('DOUBLE ⚡');synth('double');flash={time:performance.now(),p:turn};}refresh();if(!options().length){setHint('No legal moves. Passing turn…');if(bar[turn])synth('blocked');if(pendingOpponent===null)aiTimer=setTimeout(endTurn,650);}else if(opponent==='ai'&&turn===1){setHint('Computer is thinking…');if(pendingOpponent===null)aiTimer=setTimeout(aiMove,300);}else setHint('Drag a checker, tap a checker then destination, or double-tap for a quick move.');draw();}},45);}
function endTurn(){if(online){if(onlineCanAct())sendOnline({kind:'end'});return;}if(phase==='done')return;history=[];clearTimeout(aiTimer);turn=1-turn;dice=[];remaining=[];phase='roll';selected=null;setHint((opponent==='ai'&&turn===1?'Computer':'Your opponent')+' to roll.');refresh();draw();if(opponent==='ai'&&turn===1)aiTimer=setTimeout(rollDice,400);}
function scoreDetails(p){
 const loser=1-p,remainingCheckers=15-off[loser];
 const hasBar=bar[loser]>0, mars=off[loser]===0;
 const base=1+remainingCheckers;
 const barMultiplier=hasBar?2:1,marsMultiplier=mars?3:1;
 return {win:1,checkers:remainingCheckers,onBar:bar[loser],barMultiplier,marsMultiplier,base,afterBar:base*barMultiplier,total:base*barMultiplier*marsMultiplier};
}
function scoreWin(p){if(mode==='bommer')return scoreDetails(p).total;const loser=1-p;if(off[loser]>0)return 1;let back=bar[loser]>0||board.some((v,i)=>v*sign(loser)>0&&(p===0?i<=5:i>=18));return back?3:2;}
function countTo(element,from,to,duration,token){const start=performance.now();function tick(now){if(token!==scoreToken)return;const t=Math.min(1,(now-start)/duration);const easing=1-Math.pow(1-t,3);const next=Math.floor(from+(to-from)*easing);if(element.id==='scoreTotalValue'&&next!==Number(element.textContent)&&now-(countTo.lastSound||0)>75){countTo.lastSound=now;synth('scoreTick');}element.textContent=next;if(t<1)requestAnimationFrame(tick);else element.textContent=to;}requestAnimationFrame(tick);}
function showBommerScore(d,pts){
 const root=$('scoreBreakdown');root.hidden=false;
 root.innerHTML=`<div class="score-title">★ JACKPOT SCORE ★</div>
 <div class="score-line"><span>VICTORY</span><b id="scoreWinValue">0</b></div>
 <div class="score-line"><span>CHECKERS LEFT <small>(including ${d.onBar} on bar)</small></span><b id="scorePiecesValue">0</b></div>
 <div class="score-line"><span>BAR BONUS ${d.onBar?'ACTIVE':'NONE'}</span><b id="scoreBarValue">×1</b></div>
 <div class="score-line"><span>MARS ${d.marsMultiplier===3?'ACTIVATED':'NONE'}</span><b id="scoreMarsValue">×1</b></div>
 <div class="score-line score-total"><span>TOTAL</span><b id="scoreTotalValue">0</b></div>`;
 $('result').textContent='Scoring sequence underway…';
 const token=++scoreToken;scoreAt=performance.now();startArcadePucks();draw();
 const stages=[
  ()=>{synth('coin');countTo($('scoreWinValue'),0,1,440,token);},
  ()=>{synth('coin');countTo($('scorePiecesValue'),0,d.checkers,650,token);},
  ()=>{synth('double');$('scoreBarValue').textContent='×'+d.barMultiplier;},
  ()=>{synth(d.marsMultiplier===3?'jackpot':'coin');$('scoreMarsValue').textContent='×'+d.marsMultiplier;},
  ()=>{synth('jackpot');$('scoreTotalValue').closest('.score-line').classList.add('total-activated');countTo($('scoreTotalValue'),0,pts,1900,token);$('result').textContent=`+${pts} points · Match score ${scores[0]} – ${scores[1]}`;}
 ];
 stages.forEach((step,i)=>later(()=>{if(token===scoreToken&&phase==='done')step();},[350,1100,1950,2800,3700][i]));
}
function win(){phase='done';clearTimeout(aiTimer);const pts=scoreWin(turn);scores[turn]+=pts;refresh();moment('VICTORY!');synth(mode==='bommer'?'jackpot':'win');$('winner').textContent=(opponent==='ai'&&turn===0?'YOU WIN!':opponent==='ai'?'COMPUTER WINS!':`PLAYER ${turn+1} WINS!`);$('scoreBreakdown').hidden=true;$('result').textContent=mode==='bommer'?'READY FOR THE JACKPOT…':`CLASSIC · +${pts} point${pts!==1?'s':''}. Match score ${scores[0]} – ${scores[1]}.`;if(mode==='bommer'){const d=scoreDetails(turn);$('overlay').classList.add('arcade-score');$('overlay').classList.add('show');showBommerScore(d,pts);}else{$('overlay').classList.remove('arcade-score');later(()=>$('overlay').classList.add('show'),650);}}
function move(m){if(online){if(onlineCanAct()&&phase==='move')sendOnline({kind:'move',from:m.from,to:m.to,die:m.die});return;}if(!gameStarted||phase!=='move')return;if(opponent!=='ai'||turn===0){const limit=dice[0]===dice[1]?4:2;if(history.length<limit)history.push({board:board.slice(),bar:bar.slice(),off:off.slice(),remaining:remaining.slice(),dice:dice.slice(),turn});}const before={b:board,bar,off},after=apply(before,turn,m);board=after.b;bar=after.bar;off=after.off;remaining.splice(remaining.indexOf(m.die),1);selected=null;anim={from:m.from,to:m.to,p:turn,start:performance.now(),duration:160};synth(m.hit?'hit':'move');if(m.hit){moment('HIT ⚡');flash={time:performance.now(),p:turn};}if(off[turn]===15){if(opponent==='ai'&&turn===1){win();return;}setHint('All checkers are off! Tap END TURN to confirm the win, or UNDO your move.');refresh();draw();return;}refresh();draw();if(!remaining.length||!options().length){if(opponent==='ai'&&turn===1)aiTimer=setTimeout(endTurn,300);else{setHint('Turn complete. You can UNDO any move from this roll, or tap END TURN to pass the dice.');refresh();}}else if(opponent==='ai'&&turn===1)aiTimer=setTimeout(aiMove,180);}
function aiMove(){
  if(phase!=='move'||turn!==1||opponent!=='ai'||pendingOpponent!==null)return;
  const seqs=legalSequences();if(!seqs.length){endTurn();return;}
  // Easy: mostly random legal sequence. Medium: balanced strategy. Hard: favors safety,
  // making points, hitting blots and bearing off; a heuristic, not an unbeatable engine.
  let best=null,bestScore=-Infinity;
  for(const seq of seqs){
    let st={b:board,bar,off},points=0;
    for(const m of seq){st=apply(st,1,m);points+=(m.hit?8:0)+(m.to==='off'?12:0);}
    let blots=0,anchors=0,prime=0;
    for(let i=0;i<24;i++){if(st.b[i]===-1)blots++;if(st.b[i]<=-2){anchors++;if(i>0&&st.b[i-1]<=-2)prime++;}}
    const spread=st.b.reduce((n,v,i)=>n+(v<0?(-v)*i:0),0);
    const value=difficulty==='easy'?Math.random()*100+points*.06:
      difficulty==='hard'?points*1.45+anchors*2.4+prime*2.2-blots*3.7+spread*.045+Math.random()*1.2:
      points+anchors*.9-blots*1.6+spread*.035+Math.random()*3;
    if(value>bestScore){bestScore=value;best=seq;}
  }
  if(best?.length)move(best[0]);
}
const W=1100,H=620,pad=24,frame=18,mid=70,top=52,bottom=H-52,barX=W/2,colW=(W-2*pad-mid)/12,pointH=235;
function pointX(i){let logical=i<6?11-i:i<12?11-i:i<18?i-12:i-12;let x=pad+colW*(logical+.5);if(logical>=6)x+=mid;return x;}
function topRow(i){return i>=12}
function yPoint(i,stack){return topRow(i)?top+20+Math.min(stack,5)*38:bottom-20-Math.min(stack,5)*38}
function centerOf(where,p){if(where==='bar')return {x:barX,y:p===0?bottom-110:top+110};if(where==='off')return {x:p===0?W-18:18,y:H/2};return {x:pointX(where),y:topRow(where)?top+105:bottom-105};}
let size={x:0,y:0,scale:1,w:0,h:0},drag=null,hover=null;
function resize(){let rect=canvas.getBoundingClientRect(),ratio=Math.min(window.devicePixelRatio||1,2);canvas.width=Math.max(1,Math.round(rect.width*ratio));canvas.height=Math.max(1,Math.round(rect.height*ratio));size.scale=Math.min(canvas.width/W,canvas.height/H);size.x=(canvas.width-W*size.scale)/2;size.y=(canvas.height-H*size.scale)/2;size.w=canvas.width;size.h=canvas.height;draw();}
function roundrect(x,y,w,h,r,fill){ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=fill;ctx.fill();}
function checker(x,y,p,r=17,glow=false){const t=THEMES[theme];ctx.save();if(glow){ctx.shadowColor=t.glow;ctx.shadowBlur=23;}ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=color(p);ctx.fill();ctx.lineWidth=3;ctx.strokeStyle=p===0?'#142338':'#fff4cc';ctx.stroke();ctx.shadowBlur=0;ctx.beginPath();ctx.arc(x,y,r*.58,0,Math.PI*2);ctx.strokeStyle=p===0?'#ffffff60':'#ffffff35';ctx.lineWidth=1;ctx.stroke();ctx.restore();}
// The arcade setup is a pure rendering layer: board[] always retains the correct starting state.
// The invisible launcher travels counter-clockwise around an ellipse surrounding the frame.
function startArcadeIntro(winner){
 if(mode!=='bommer')return;
 const token=openingToken;
 openingAt=0;introAt=performance.now();introFlights=[];
 const positions=[];
 board.forEach((count,index)=>{for(let stack=0;stack<Math.abs(count);stack++)positions.push({p:count>0?0:1,x:pointX(index),y:yPoint(index,stack),index,stack});});
 // alternate teams and spread target positions so shots feel like a circling cannon.
 positions.sort((a,b)=>a.stack-b.stack||a.index-b.index);
 positions.forEach((destination,i)=>{
  const angle=-i/positions.length*Math.PI*2-Math.PI/2;
  introFlights.push({...destination,fromX:W/2+Math.cos(angle)*750,fromY:H/2+Math.sin(angle)*495,start:introAt+160+i*66,duration:620});
 });
 const announce=$('startAnnouncement');
 $('startAnnouncementText').textContent=`${setupRollLabel(winner)} STARTS!`;
 $('startAnnouncementSub').textContent='GET READY · POWER UP';
 announce.classList.remove('show');void announce.offsetWidth;announce.classList.add('show');
 synth('start');synth('charge');
 clearInterval(introSoundTimer);
 let pulse=0;
 introSoundTimer=setInterval(()=>{if(token!==openingToken||!introAt){clearInterval(introSoundTimer);return;}synth(pulse++%3===0?'charge':'launch');},220);
 draw();
 later(()=>{if(token!==openingToken)return;clearInterval(introSoundTimer);introAt=0;introFlights=[];announce.classList.remove('show');draw();},3300);
}
// Spatial sequence around the 24 triangles: top right-to-left, then bottom left-to-right
// creates a continuous counter-clockwise orbit (screen coordinates).
const meteorOrder=Array.from({length:24},(_,i)=>i).sort((a,b)=>{
 const ka=topRow(a)?(W-pointX(a)):(W+pointX(a));
 const kb=topRow(b)?(W-pointX(b)):(W+pointX(b));
 return ka-kb;
});
function drawMeteor(now,t){
 const elapsed=now-(introAt||scoreAt||openingAt);
 const speed=introAt?43:scoreAt?58:90;
 const head=Math.floor(elapsed/speed)%24;
 ctx.save();
 // Four neighboring triangles, each progressively dimmer in the moving trail.
 for(let trail=3;trail>=0;trail--){
  const i=meteorOrder[(head-trail+24)%24];const x=pointX(i),ty=topRow(i)?top:bottom;
  ctx.beginPath();ctx.moveTo(x-colW*.47,ty);ctx.lineTo(x+colW*.47,ty);
  ctx.lineTo(x,topRow(i)?top+pointH:bottom-pointH);ctx.closePath();
  ctx.globalAlpha=[1,.67,.36,.16][trail];
  ctx.fillStyle=trail%2?'#ff56cb':'#77fff5';
  ctx.shadowColor=trail%2?'#ff33eb':'#7effff';ctx.shadowBlur=trail===0?48:24;
  ctx.fill();
 }
 ctx.restore();
}
function drawFlyingCheckers(now){
 if(!introAt)return;
 // Pulse on the board surface, behind the incoming checkers.
 ctx.save();ctx.globalAlpha=.05+.07*(.5+.5*Math.sin((now-introAt)/85));ctx.fillStyle='#eb44ff';ctx.fillRect(pad,top,W-2*pad,bottom-top);ctx.restore();
 for(const f of introFlights){
  if(now<f.start)continue;
  const z=Math.min(1,(now-f.start)/f.duration);const ease=1-Math.pow(1-z,3);
  if(z>=1)continue; // already represented by the settled checker
  const x=f.fromX+(f.x-f.fromX)*ease,y=f.fromY+(f.y-f.fromY)*ease-25*Math.sin(z*Math.PI);
  checker(x,y,f.p,17+(1-ease)*7,true);
 }
}
function startArcadePucks(){arcadeMotion={last:performance.now(),lastSound:0,pucks:Array.from({length:6},(_,i)=>({p:i%2,x:180+Math.random()*700,y:120+Math.random()*360,vx:(Math.random()-.5)*900,vy:(Math.random()-.5)*850}))};}
function synthPuckLimited(now){if(!arcadeMotion||now-arcadeMotion.lastSound<220)return;arcadeMotion.lastSound=now;synth('puck');}
function draw(){if(!ctx||!board)return;let t=THEMES[theme];ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);ctx.setTransform(size.scale,0,0,size.scale,size.x,size.y);roundrect(4,4,W-8,H-8,26,t.edge);roundrect(pad-3,top-14,W-2*pad+6,bottom-top+28,12,t.panel);roundrect(barX-mid/2,top-13,mid,bottom-top+26,9,t.edge);if(theme==='wood'){ctx.save();ctx.strokeStyle='#e8c58b55';ctx.lineWidth=3;ctx.strokeRect(17,18,W-34,H-36);ctx.strokeStyle='#4f301bbb';ctx.lineWidth=2;for(let k=0;k<9;k++){ctx.beginPath();ctx.moveTo(18,25+k*71);ctx.bezierCurveTo(250,17+k*70,830,45+k*70,W-18,23+k*71);ctx.stroke();}ctx.fillStyle='#e7bb72';ctx.font='bold 16px Georgia';ctx.textAlign='center';ctx.fillText('✦',W/2,29);ctx.fillText('✦',W/2,H-16);ctx.restore();}
for(let i=0;i<24;i++){let x=pointX(i),isTop=topRow(i),ty=isTop?top:bottom;ctx.beginPath();ctx.moveTo(x-colW*.47,ty);ctx.lineTo(x+colW*.47,ty);ctx.lineTo(x,isTop?top+pointH:bottom-pointH);ctx.closePath();ctx.fillStyle=i%2===0?t.triA:t.triB;ctx.fill();}
ctx.strokeStyle=t.line;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(pad,H/2);ctx.lineTo(W-pad,H/2);ctx.stroke();
ctx.fillStyle=t.glow;ctx.font='bold 13px system-ui';ctx.textAlign='center';ctx.fillText('BAR',barX,H/2-10);ctx.fillStyle=t.line;ctx.fillText('← OFF',48,H/2);ctx.fillText('OFF →',W-48,H/2);
let opts=phase==='move'&&(online?onlineCanAct():(opponent==='friend'||turn===0))?options():[];let destinations=selected!==null?[...new Set(opts.filter(m=>m.from===selected).map(m=>m.to))]:[];
for(let i=0;i<24;i++){let n=Math.abs(board[i]);if(!n)continue;let p=board[i]>0?0:1;for(let j=0;j<Math.min(n,6);j++){let y=yPoint(i,j),x=pointX(i);if(introAt){const f=introFlights.find(z=>z.index===i&&z.stack===j);if(f&&performance.now()<f.start+f.duration)continue;}checker(x,y,p,17,selected===i&&j===Math.min(n,6)-1);}if(n>6){ctx.fillStyle=p===0?'#12202e':'#fff';ctx.font='bold 13px system-ui';ctx.textAlign='center';ctx.fillText(String(n),pointX(i),yPoint(i,5)+5);}}
for(let p=0;p<2;p++){let n=bar[p];for(let j=0;j<Math.min(n,5);j++)checker(barX,p===0?H/2+42+j*39:H/2-42-j*39,p,17,selected==='bar'&&p===turn);if(n>5){ctx.fillStyle=t.glow;ctx.fillText('+'+(n-5),barX,p===0?H-70:75);}}
// High-contrast destination markers drawn above checkers in all themes.
for(const dest of destinations){const v=centerOf(dest,turn);ctx.save();ctx.shadowColor=theme==='light'?'#053451':t.glow;ctx.shadowBlur=14;ctx.beginPath();ctx.arc(v.x,v.y,26,0,Math.PI*2);ctx.strokeStyle=theme==='light'?'#052f5b':'#ffffff';ctx.lineWidth=8;ctx.stroke();ctx.beginPath();ctx.arc(v.x,v.y,26,0,Math.PI*2);ctx.strokeStyle=theme==='light'?'#ff8a00':t.glow;ctx.lineWidth=5;ctx.stroke();ctx.shadowBlur=0;ctx.beginPath();ctx.arc(v.x,v.y,7,0,Math.PI*2);ctx.fillStyle=theme==='light'?'#ff8a00':t.glow;ctx.fill();ctx.restore();}
for(let p=0;p<2;p++){ctx.fillStyle=color(p);ctx.font='900 15px system-ui';ctx.textAlign='center';ctx.fillText(`${off[p]} OFF`,p===0?W-60:60,p===0?H-18:29);}
let now=performance.now();if(mode==='bommer'&&(openingAt||scoreAt||introAt)){drawMeteor(now,t);drawFlyingCheckers(now);if(scoreAt&&arcadeMotion){const dt=Math.min(.036,(now-arcadeMotion.last)/1000);arcadeMotion.last=now;for(let a of arcadeMotion.pucks){a.x+=a.vx*dt;a.y+=a.vy*dt;if(a.x<45||a.x>W-45){a.vx*=-1;a.x=Math.max(45,Math.min(W-45,a.x));synthPuckLimited(now);}if(a.y<58||a.y>H-58){a.vy*=-1;a.y=Math.max(58,Math.min(H-58,a.y));synthPuckLimited(now);}}for(let i=0;i<arcadeMotion.pucks.length;i++)for(let j=i+1;j<arcadeMotion.pucks.length;j++){let a=arcadeMotion.pucks[i],b=arcadeMotion.pucks[j],dx=b.x-a.x,dy=b.y-a.y,dist=Math.hypot(dx,dy);if(dist>0&&dist<36){const nx=dx/dist,ny=dy/dist,rel=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;if(rel>0){a.vx-=rel*nx;a.vy-=rel*ny;b.vx+=rel*nx;b.vy+=rel*ny;}const overlap=36-dist;a.x-=nx*overlap*.5;a.y-=ny*overlap*.5;b.x+=nx*overlap*.5;b.y+=ny*overlap*.5;}}for(const a of arcadeMotion.pucks)checker(a.x,a.y,a.p,18,true);}}if(flash&&now-flash.time<470){let a=(1-(now-flash.time)/470)*.6;ctx.save();ctx.strokeStyle=t.glow;ctx.globalAlpha=a;ctx.lineWidth=5+(1-a)*10;ctx.strokeRect(10,10,W-20,H-20);ctx.restore();}else flash=null;
if(anim&&now-anim.start<anim.duration){let z=Math.min(1,(now-anim.start)/anim.duration),f=centerOf(anim.from,anim.p),to=centerOf(anim.to,anim.p),e=1-Math.pow(1-z,3);checker(f.x+(to.x-f.x)*e,f.y+(to.y-f.y)*e-45*Math.sin(z*Math.PI),anim.p,19,true);}else anim=null;
if(drag&&drag.moving)checker(drag.x,drag.y,turn,20,true);
if(scoreAt&&now-scoreAt>8500){scoreAt=0;arcadeMotion=null;}if(anim||flash||drag?.moving||openingAt||introAt||scoreAt)requestAnimationFrame(draw);
}
function position(e){let r=canvas.getBoundingClientRect(),px=(e.clientX-r.left)*canvas.width/r.width,py=(e.clientY-r.top)*canvas.height/r.height;return {x:(px-size.x)/size.scale,y:(py-size.y)/size.scale};}
function hitTest(pt,p=turn){if(Math.abs(pt.x-barX)<mid*.47&&bar[p])return 'bar';for(let i=0;i<24;i++){if(board[i]*sign(p)<=0)continue;let x=pointX(i);if(Math.abs(pt.x-x)<colW*.48&&(topRow(i)?pt.y<top+248:pt.y>bottom-248))return i;}return null;}
function targetTest(pt){if(pt.x>W-38&&turn===0||pt.x<38&&turn===1)return 'off';if(Math.abs(pt.x-barX)<mid*.48)return null;for(let i=0;i<24;i++){if(Math.abs(pt.x-pointX(i))<colW*.48&&(topRow(i)?pt.y<top+260:pt.y>bottom-260))return i;}return null;}
function act(from,to){let moves=options().filter(m=>m.from===from&&(to===undefined||m.to===to));if(!moves.length)return false;move(moves[0]);return true;}
function quick(from){let moves=options().filter(m=>m.from===from);if(!moves.length)return false;let bearing=moves.find(m=>m.to==='off');let hit=moves.find(m=>m.hit);let chosen=bearing||hit||moves.slice().sort((a,b)=>b.die-a.die)[0];move(chosen);return true;}
canvas.addEventListener('pointerdown',e=>{if(!gameStarted||phase!=='move'||opponent==='ai'&&turn===1||(online&&!onlineCanAct()))return;let pt=position(e),from=hitTest(pt);if(from!==null&&options().some(m=>m.from===from)){drag={from,x:pt.x,y:pt.y,startX:pt.x,startY:pt.y,moving:false};canvas.setPointerCapture(e.pointerId);}});
canvas.addEventListener('pointermove',e=>{if(!drag)return;let pt=position(e);drag.x=pt.x;drag.y=pt.y;drag.moving=Math.hypot(pt.x-drag.startX,pt.y-drag.startY)>14;if(drag.moving)draw();});
canvas.addEventListener('pointerup',e=>{if(!gameStarted||phase!=='move'||opponent==='ai'&&turn===1||(online&&!onlineCanAct()))return;let pt=position(e);if(drag){let {from,moving}=drag;drag=null;if(!gameStarted)return;if(!moving&&selected!==null&&selected!==from&&act(selected,from))return;if(moving){if(!act(from,targetTest(pt)))setHint('That destination is not legal. Try a glowing destination.');draw();return;}let now=performance.now();if(lastTap.point===from&&now-lastTap.at<350){lastTap={at:0,point:null};quick(from);}else{selected=from;lastTap={at:now,point:from};synth('select');draw();}return;}if(selected!==null){let to=targetTest(pt);if(to!==null&&act(selected,to))return;}let source=hitTest(pt);if(source!==null){selected=source;draw();}});
const humanRoll=()=>{if(online){if(!onlineCanAct())return;if(phase==='roll')sendOnline({kind:'roll'});else if(phase==='move'&&(off[turn]===15||!options().length))sendOnline({kind:'end'});return;}if(opponent==='ai'&&turn===1)return;if(phase==='roll')rollDice();else if(phase==='move'&&history.length&&(!remaining.length||!options().length)){if(off[turn]===15)win();else endTurn();}};$('roll').addEventListener('click',humanRoll);$('diceRow').addEventListener('click',e=>{if(e.target.closest('.die')&&phase==='roll')humanRoll();});$('diceRow').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.closest('.die')&&phase==='roll'){e.preventDefault();humanRoll();}});
function chooseTheme(value){
 theme=mode==='bommer'?'arcade':(value==='arcade'?'neon':value);
 $('theme').value=theme;
 document.documentElement.style.setProperty('--accent',THEMES[theme].glow);
 document.documentElement.style.setProperty('--text',theme==='light'?'#142b3f':'#edf7ff');
 document.documentElement.style.setProperty('--muted',theme==='light'?'#4c6877':'#8b9cb4');
 document.documentElement.style.setProperty('--bg',THEMES[theme].bg);
 document.querySelector('.app').style.color=theme==='light'?'#102332':'';
 document.body.classList.toggle('is-bommer',mode==='bommer');
 document.body.classList.toggle('is-wood',theme==='wood');
 resize();refresh();
}
function setupRollLabel(p){return p===0?(opponent==='ai'?'YOU':'PLAYER 1'):(opponent==='ai'?'COMPUTER':'PLAYER 2');}
function openingUI(){
 $('openingDice0').textContent=openingRolls[0]??'–';$('openingDice1').textContent=openingRolls[1]??'–';
 $('openingName0').textContent=setupRollLabel(0);$('openingName1').textContent=setupRollLabel(1);
 $('openingAction').textContent=openingStage===0?`${setupRollLabel(0)} · ROLL ONE DIE`:openingStage===1?`${setupRollLabel(1)} · ROLL ONE DIE`:'WAIT…';
 $('openingAction').disabled=openingStage>1||(openingStage===1&&opponent==='ai');
}
function beginOpening(){
 const token=++openingToken;clearTimeout(aiTimer);clearInterval(rollInterval);
 openingAt=mode==='bommer'?performance.now():0;
 openingRolls=[null,null];openingStage=0;phase='opening';
 $('openingLayer').hidden=false;$('openingMessage').textContent='Highest die starts · Ties reroll';
 openingUI();refresh();draw();synth('start');
 if(mode==='bommer')later(()=>{if(token===openingToken&&openingAt)openingAt=0;},3000);
}
function finishOpening(token){
 if(token!==openingToken)return;
 if(openingRolls[0]===openingRolls[1]){
  $('openingMessage').textContent='TIE! ROLL AGAIN';synth('double');openingStage=0;openingRolls=[null,null];openingUI();
  later(()=>{if(token===openingToken&&opponent==='ai')$('openingMessage').textContent='Roll again to break the tie';},500);
  return;
 }
 turn=openingRolls[0]>openingRolls[1]?0:1;
 $('openingMessage').textContent=`${setupRollLabel(turn)} STARTS!`;
 $('openingAction').disabled=true;openingStage=2;openingUI();refresh();
 // In BOMMER the roll-off modal disappears immediately; board itself performs the intro.
 $('openingLayer').hidden=true;
 if(mode==='bommer')startArcadeIntro(turn);
 else moment(`${setupRollLabel(turn)} STARTS!`);
 const delay=mode==='bommer'?3350:1150;
 later(()=>{if(token!==openingToken)return;openingAt=0;introAt=0;introFlights=[];clearInterval(introSoundTimer);$('startAnnouncement').classList.remove('show');phase='roll';refresh();draw();setHint(`${setupRollLabel(turn)} starts. Roll both dice!`);if(opponent==='ai'&&turn===1)aiTimer=setTimeout(rollDice,500);},delay);
}
function rollOpening(){
 if(online){if(online.ready&&!onlineBusy&&phase==='opening'&&online.state.opening[online.seat]===null)sendOnline({kind:'opening'});return;}
 if(!gameStarted||phase!=='opening'||openingStage>1)return;
 if(openingStage===1&&opponent==='ai')return;
 const token=openingToken,p=openingStage;
 openingStage=2;openingUI();synth('roll');
 let ticks=0;const spin=setInterval(()=>{if(token!==openingToken){clearInterval(spin);return;}openingRolls[p]=randDie();openingUI();if(++ticks>=8){clearInterval(spin);openingRolls[p]=randDie();openingUI();if(p===0){openingStage=1;openingUI();if(opponent==='ai')later(()=>computerOpeningRoll(token),550);}else finishOpening(token);}},70);
}
function computerOpeningRoll(token){
 if(token!==openingToken||phase!=='opening'||openingStage!==1||opponent!=='ai')return;
 openingStage=2;openingUI();synth('roll');let ticks=0;
 const spin=setInterval(()=>{if(token!==openingToken){clearInterval(spin);return;}openingRolls[1]=randDie();openingUI();if(++ticks>=8){clearInterval(spin);finishOpening(token);}},70);
}
$('openingAction').addEventListener('click',rollOpening);
function syncSetup(prefix){$(prefix+'Mode').value=mode;$(prefix+'Opponent').value=opponent;$(prefix+'Difficulty').value=difficulty;updateSetupDifficulty(prefix);}
function updateSetupDifficulty(prefix){const target=$(prefix+'Difficulty');target.disabled=$(prefix+'Opponent').value!=='ai';target.closest('label').classList.toggle('setup-muted',target.disabled);}
for(const prefix of ['start','new'])$(prefix+'Opponent').addEventListener('change',()=>updateSetupDifficulty(prefix));
function applySetup(prefix){mode=$(prefix+'Mode').value;opponent=$(prefix+'Opponent').value;difficulty=$(prefix+'Difficulty').value;$('mode').value=mode;$('opponent').value=opponent;$('difficulty').value=difficulty;chooseTheme(mode==='bommer'?'arcade':(theme==='arcade'?'neon':theme));}
$('new').addEventListener('click',()=>{syncSetup('new');synth('menu');$('confirmLayer').hidden=false;});
$('cancelNew').addEventListener('click',()=>{synth('menu');$('confirmLayer').hidden=true;});
$('confirmNew').addEventListener('click',()=>{synth('menu');$('confirmLayer').hidden=true;if($('newOpponent').value==='online'){openOnlineLobby($('newMode').value);return;}applySetup('new');gameStarted=true;reset();beginOpening();refresh();});
$('startGame').addEventListener('click',()=>{synth('menu');if($('startOpponent').value==='online'){openOnlineLobby($('startMode').value);return;}applySetup('start');gameStarted=true;$('welcome').hidden=true;reset();beginOpening();refresh();});
$('undo').addEventListener('click',()=>{if(online){if(onlineCanAct()&&online.state.canUndo)sendOnline({kind:'undo'});return;}if(pendingOpponent!==null||!gameStarted||phase!=='move'||!history.length||opponent==='ai'&&turn===1)return;clearTimeout(aiTimer);const h=history.pop();board=h.board;bar=h.bar;off=h.off;remaining=h.remaining;dice=h.dice;turn=h.turn;selected=null;anim=null;synth('undo');refresh();draw();});$('again').addEventListener('click',()=>{if(online){sendOnline({kind:'rematch'});return;}reset(true);beginOpening();});$('mode').addEventListener('change',e=>{if(gameStarted){e.target.value=mode;return;}mode=e.target.value;reset();synth('menu');});function resumeTurnAfterSwitch(){clearTimeout(aiTimer);if(!gameStarted||phase==='done'||phase==='opening')return;if(opponent==='ai'&&turn===1){if(phase==='roll')aiTimer=setTimeout(rollDice,420);else if(phase==='move')aiTimer=setTimeout(aiMove,420);}else if(phase==='move'&&!options().length){aiTimer=setTimeout(endTurn,650);}refresh();draw();}
$('difficulty').addEventListener('change',e=>{difficulty=e.target.value;synth('menu');refresh();});
$('opponent').addEventListener('change',e=>{const next=e.target.value;if(next==='online'){e.target.value=opponent;openOnlineLobby(mode);return;}if(online){e.target.value='online';return;}if(next===opponent)return;if(!gameStarted){opponent=next;reset();synth('menu');return;}pendingOpponent=next;e.target.value=opponent;$('switchTitle').textContent=next==='ai'?'Switch to VS COMPUTER?':'Switch to VS FRIEND?';$('switchMessage').textContent='Continue this exact game with '+(next==='ai'?'the computer':'a local friend')+'. The board, score, dice, and current turn stay unchanged.';$('switchLayer').hidden=false;clearTimeout(aiTimer);synth('menu');});
$('cancelSwitch').addEventListener('click',()=>{pendingOpponent=null;$('switchLayer').hidden=true;synth('menu');resumeTurnAfterSwitch();});
$('confirmSwitch').addEventListener('click',()=>{if(pendingOpponent===null)return;opponent=pendingOpponent;pendingOpponent=null;$('opponent').value=opponent;$('switchLayer').hidden=true;synth('menu');resumeTurnAfterSwitch();});$('theme').addEventListener('change',e=>{if(mode==='bommer'){e.target.value='arcade';return;}chooseTheme(e.target.value);synth('menu');});$('sound').addEventListener('click',()=>{soundOn=!soundOn;$('sound').textContent=soundOn?'♫ ON':'♫ OFF';if(soundOn)synth('select');});

function onlineCanAct(){return !!(online&&online.ready&&!onlineBusy&&turn===online.seat);}
function openOnlineLobby(rules=mode){$('onlineMode').value=rules;$('onlineError').textContent='';if(!$('onlineLobby').open)$('onlineLobby').showModal();}
async function onlineAPI(op,data){const response=await fetch('/api/bommer/'+op,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(8000)});let value;try{value=await response.json()}catch{throw Error('Online service is not available on this deployment. Try again later.')}if(!response.ok)throw Error(value.error||'Online request failed');return value;}
function refreshOnlineControls(){const o=online;if(!o)return;const can=onlineCanAct(),end=phase==='move'&&(off[turn]===15||!options().length);$('opponent').value='online';$('opponent').disabled=true;$('difficulty').disabled=true;$('new').disabled=true;$('undo').disabled=!(can&&phase==='move'&&o.state.canUndo);$('roll').disabled=!(can&&(phase==='roll'||end));$('roll').textContent=!o.ready?'WAITING FOR FRIEND':phase==='done'?'MATCH COMPLETE':phase==='opening'?'OPENING ROLL':!can?'OPPONENT’S TURN':end?'END TURN ✓':phase==='roll'?'ROLL DICE ⚡':'MAKE YOUR MOVE';$('roll').classList.toggle('end-turn',can&&end);$('name0').textContent=o.seat===0?'YOU':'FRIEND';$('name1').textContent=o.seat===1?'YOU':'FRIEND';$('onlineStatus').hidden=false;$('onlineInfo').textContent='Room '+o.room+' · '+(!o.ready?'Waiting for friend':onlineRetry?'Reconnecting…':phase==='done'?'Match finished':phase==='opening'?'Opening roll':turn===o.seat?'Your turn':'Friend’s turn');$('openingLayer').hidden=!(o.ready&&phase==='opening');if(o.ready&&phase==='opening'){$('openingDice0').textContent=o.state.opening[0]??'–';$('openingDice1').textContent=o.state.opening[1]??'–';$('openingName0').textContent=o.seat===0?'YOU':'FRIEND';$('openingName1').textContent=o.seat===1?'YOU':'FRIEND';$('openingMessage').textContent='Highest die starts · Ties reroll';$('openingAction').disabled=onlineBusy||o.state.opening[o.seat]!==null;$('openingAction').textContent=o.state.opening[o.seat]===null?'ROLL ONE DIE':'WAITING FOR FRIEND…';}if(phase==='done'){$('again').disabled=onlineBusy||!!o.rematchReady;$('again').textContent=o.rematchReady?'WAITING FOR FRIEND…':'PLAY AGAIN';}}
function applyOnline(v){if(!online||v.revision<online.revision)return;const previous=phase,priorRev=online.revision;Object.assign(online,v);const st=v.state;mode=st.mode;opponent='online';board=st.board.slice();bar=st.bar.slice();off=st.off.slice();turn=st.turn;dice=st.dice.slice();remaining=st.remaining.slice();phase=st.phase;scores=st.scores.slice();history=[];if(priorRev!==v.revision){selected=null;drag=null;anim=null;}if(previous==='done'&&phase!=='done'){$('overlay').classList.remove('show');$('scoreBreakdown').hidden=true;scoreToken++;scoreAt=0;arcadeMotion=null;}if(phase==='done'&&previous!=='done'){$('winner').textContent=st.winner===online.seat?'YOU WIN!':'FRIEND WINS!';$('scoreBreakdown').hidden=true;$('result').textContent='+'+st.points+' points · Match score '+scores.join(' – ');$('overlay').classList.remove('arcade-score');$('overlay').classList.add('show');synth('win');}setHint(!v.ready?'Share the room invite with your friend.':phase==='opening'?'Roll one die to decide who starts.':phase==='done'?'Both players can choose PLAY AGAIN.':turn!==online.seat?'Waiting for your friend.':phase==='roll'?'Your turn. Roll the dice.':options().length?'Make a legal move.':'No moves remaining. End your turn.');refresh();draw();}
async function pollOnline(generation){if(!online||generation!==onlineGeneration)return;const current=online;try{if(!onlineBusy){const v=await onlineAPI('state',{room:current.room,token:current.token});if(generation!==onlineGeneration)return;onlineRetry=0;applyOnline(v);}}catch(e){if(generation!==onlineGeneration)return;onlineRetry++;refreshOnlineControls();setHint(e.message+' · Retrying…');}finally{if(online&&generation===onlineGeneration)onlinePoll=setTimeout(()=>pollOnline(generation),1000);}}
async function sendOnline(action){if(!online||onlineBusy)return;const generation=onlineGeneration,current=online;onlineBusy=true;refresh();try{const v=await onlineAPI('action',{room:current.room,token:current.token,revision:current.revision,action});if(generation===onlineGeneration){onlineRetry=0;applyOnline(v);}}catch(e){if(generation===onlineGeneration)setHint(e.message);}finally{if(generation===onlineGeneration){onlineBusy=false;refresh();draw();}}}
function startOnline(v){reset();onlineGeneration++;clearTimeout(onlinePoll);online={...v,revision:-1};onlineBusy=false;onlineRetry=0;gameStarted=true;opponent='online';mode=v.state.mode;$('mode').value=mode;$('opponent').value='online';$('welcome').hidden=true;$('confirmLayer').hidden=true;$('switchLayer').hidden=true;$('onlineLobby').close();chooseTheme(mode==='bommer'?'arcade':theme==='arcade'?'neon':theme);applyOnline(v);pollOnline(onlineGeneration);}
async function enterOnline(op){if(onlineBusy)return;const code=$('onlineCode').value.trim().toUpperCase();if(op==='join'&&!/^[A-F0-9]{8}$/.test(code)){$('onlineError').textContent='Enter a valid 8-character room code.';return;}onlineBusy=true;$('onlineCreate').disabled=true;$('onlineJoin').disabled=true;$('onlineError').textContent='Connecting…';try{const v=await onlineAPI(op,op==='create'?{mode:$('onlineMode').value}:{room:code});startOnline(v);}catch(e){$('onlineError').textContent=e.message;}finally{onlineBusy=false;$('onlineCreate').disabled=false;$('onlineJoin').disabled=false;}}
$('onlineCreate').addEventListener('click',()=>enterOnline('create'));$('onlineJoin').addEventListener('click',()=>enterOnline('join'));$('onlineCancel').addEventListener('click',()=>{if(!onlineBusy)$('onlineLobby').close();});$('onlineLobby').addEventListener('cancel',e=>{if(onlineBusy)e.preventDefault();});
$('onlineCopy').addEventListener('click',async()=>{if(!online)return;const u=new URL(location.href);u.search='';u.searchParams.set('room',online.room);try{await navigator.clipboard.writeText(u.href);setHint('Invite copied. Send it to your friend.');}catch{window.prompt('Copy this invite:',u.href);}});
$('onlineLeave').addEventListener('click',()=>{if(!online||!window.confirm('Leave this online match?'))return;onlineGeneration++;clearTimeout(onlinePoll);online=null;onlineBusy=false;onlineRetry=0;opponent='ai';gameStarted=false;$('onlineStatus').hidden=true;$('new').disabled=false;$('again').disabled=false;$('again').textContent='PLAY AGAIN';$('opponent').value='ai';reset();syncSetup('start');$('welcome').hidden=false;});
const invited=new URLSearchParams(location.search).get('room');if(invited&&/^[A-Fa-f0-9]{8}$/.test(invited)){ $('onlineCode').value=invited.toUpperCase();openOnlineLobby(); }

window.addEventListener('pointerdown',()=>{if(soundOn&&ac?.state==='suspended')ac.resume().catch(()=>{});},{passive:true});window.addEventListener('resize',resize);syncSetup('start');reset();resize();})();
