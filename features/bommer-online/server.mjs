import http from 'node:http';
import {randomBytes,randomInt,timingSafeEqual} from 'node:crypto';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
const root=resolve('dist'),rooms=new Map(),ttl=12*60*60*1000;
const sign=p=>p===0?1:-1;
const initial=()=>{let b=Array(24).fill(0);b[23]=2;b[12]=5;b[7]=3;b[5]=5;b[0]=-2;b[11]=-5;b[16]=-3;b[18]=-5;return b};
function activeOptions(state,p,die){let s=sign(p),b=state.b,br=state.bar,opts=[];if(br[p]){const to=p===0?24-die:die-1;if(to>=0&&to<24&&b[to]*s>=-1)opts.push({from:'bar',to,die,hit:b[to]*s===-1});return opts;}
let allHome=p===0?b.every((v,i)=>v<=0||i<=5):b.every((v,i)=>v>=0||i>=18);
for(let i=0;i<24;i++){if(b[i]*s<=0)continue;let dest=i+(p===0?-die:die);if(dest>=0&&dest<=23){if(b[dest]*s>=-1)opts.push({from:i,to:dest,die,hit:b[dest]*s===-1});}else if(allHome){let exact=p===0?i+1:24-i;if(die===exact)opts.push({from:i,to:'off',die,hit:false});else if(die>exact){let farther=p===0?b.some((v,j)=>j>i&&v>0):b.some((v,j)=>j<i&&v<0);if(!farther)opts.push({from:i,to:'off',die,hit:false});}}}return opts;}
function apply(state,p,m){let s=sign(p),b=state.b.slice(),br=state.bar.slice(),o=state.off.slice();if(m.from==='bar')br[p]--;else b[m.from]-=s;if(m.to==='off')o[p]++;else{if(b[m.to]===-s){b[m.to]=0;br[1-p]++;}b[m.to]+=s;}return {b,bar:br,off:o};}
function sequences(state,p,ds){if(!ds.length)return [[]];let result=[],hasMove=false;for(let k=0;k<ds.length;k++){if(k>0&&ds[k]===ds[k-1])continue;let options=activeOptions(state,p,ds[k]);for(let m of options){hasMove=true;let sub=sequences(apply(state,p,m),p,ds.filter((_,j)=>j!==k));for(let tail of sub)result.push([m,...tail]);}}return hasMove?result:[[]];}

function legal(s){if(!s.remaining.length)return [];let seq=sequences({b:s.board,bar:s.bar,off:s.off},s.turn,s.remaining);let max=Math.max(...seq.map(x=>x.length));seq=seq.filter(x=>x.length===max);if(max===1&&s.remaining.length===2&&s.remaining[0]!==s.remaining[1]){let high=Math.max(...s.remaining);if(seq.some(x=>x[0]?.die===high))seq=seq.filter(x=>x[0]?.die===high)}return seq.map(x=>x[0]).filter(Boolean)}
function fresh(mode,scores=[0,0]){return {mode,board:initial(),bar:[0,0],off:[0,0],turn:0,dice:[],remaining:[],phase:'opening',scores,opening:[null,null],winner:null,points:0,history:[]}}
const die=()=>randomInt(1,7),token=()=>randomBytes(24).toString('hex');
function score(s){const l=1-s.turn;if(s.mode==='bommer')return (16-s.off[l])*(s.bar[l]?2:1)*(s.off[l]===0?3:1);if(s.off[l])return 1;return s.bar[l]||s.board.some((v,i)=>v*sign(l)>0&&(s.turn===0?i<=5:i>=18))?3:2}
function fail(message,status=400){throw Object.assign(Error(message),{status})}
function auth(r,t){if(typeof t!=='string'||!/^[a-f0-9]{48}$/.test(t))fail('Invalid session',403);const p=r.tokens.findIndex(x=>x&&timingSafeEqual(Buffer.from(x),Buffer.from(t)));if(p<0)fail('Invalid session',403);return p}
function view(r,p){const {history,...state}=r.state;return {room:r.code,seat:p,revision:r.rev,ready:!!r.tokens[1],rematchReady:r.rematch.has(p),peerRematch:r.rematch.has(1-p),state:{...state,canUndo:history.length>0}}}
function touch(r){r.updated=Date.now()}
function action(r,p,a){let s=r.state;if(!r.tokens[1])fail('Waiting for opponent',409);if(a.kind==='rematch'){if(s.phase!=='done')fail('Match not finished');r.rematch.add(p);if(r.rematch.size===2){r.state=fresh(s.mode,s.scores.slice());r.rematch.clear()}return}
if(a.kind==='opening'){if(s.phase!=='opening'||s.opening[p]!==null)fail('Opening roll not available');s.opening[p]=die();if(s.opening.every(x=>x!==null)){if(s.opening[0]===s.opening[1]){s.opening=[null,null]}else{s.turn=s.opening[0]>s.opening[1]?0:1;s.phase='roll'}}return}
if(s.turn!==p)fail('Not your turn',409);
if(a.kind==='roll'){if(s.phase!=='roll')fail('Cannot roll');s.dice=[die(),die()];s.remaining=s.dice[0]===s.dice[1]?Array(4).fill(s.dice[0]):s.dice.slice();s.history=[];s.phase='move';return}
if(a.kind==='move'){if(s.phase!=='move')fail('Cannot move');const m=legal(s).find(m=>m.from===a.from&&m.to===a.to&&m.die===a.die);if(!m)fail('Illegal move');s.history.push({board:s.board.slice(),bar:s.bar.slice(),off:s.off.slice(),remaining:s.remaining.slice()});const n=apply({b:s.board,bar:s.bar,off:s.off},p,m);s.board=n.b;s.bar=n.bar;s.off=n.off;s.remaining.splice(s.remaining.indexOf(m.die),1);return}
if(a.kind==='undo'){if(s.phase!=='move'||!s.history.length)fail('Nothing to undo');Object.assign(s,s.history.pop());return}
if(a.kind==='end'){if(s.phase!=='move'||(s.off[p]!==15&&legal(s).length))fail('Moves remain');if(s.off[p]===15){s.points=score(s);s.scores[p]+=s.points;s.winner=p;s.phase='done'}else{s.turn=1-p;s.dice=[];s.remaining=[];s.history=[];s.phase='roll'}return}
fail('Unknown action')}
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.mp3':'audio/mpeg','.wasm':'application/wasm','.jpeg':'image/jpeg','.ico':'image/x-icon','.ogg':'audio/ogg','.wav':'audio/wav','.mp4':'video/mp4','.glb':'model/gltf-binary','.gltf':'model/gltf+json','.woff2':'font/woff2'};
function json(res,status,data){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))}
async function body(req){let s='';for await(const c of req){s+=c;if(s.length>4096)fail('Request too large',413)}try{return JSON.parse(s)}catch{fail('Invalid JSON')}}
const server=http.createServer(async(req,res)=>{try{const u=new URL(req.url,'http://localhost');if(u.pathname.startsWith('/api/bommer/')){if(req.method!=='POST')fail('POST required',405);const a=await body(req);if(!a||typeof a!=='object'||Array.isArray(a))fail('Invalid request');const op=u.pathname.split('/').pop();if(op==='create'){if(rooms.size>=1000)fail('Room capacity reached',503);let code;do{code=randomBytes(4).toString('hex').toUpperCase()}while(rooms.has(code));const r={code,tokens:[token(),null],state:fresh(a.mode==='bommer'?'bommer':'classic'),rev:0,updated:Date.now(),rematch:new Set()};rooms.set(code,r);return json(res,200,{...view(r,0),token:r.tokens[0]})}
const r=rooms.get(String(a.room||'').toUpperCase());if(!r)fail('Room not found or expired',404);
if(op==='join'){if(r.tokens[1])fail('Room is full',409);r.tokens[1]=token();r.rev++;touch(r);return json(res,200,{...view(r,1),token:r.tokens[1]})}
const p=auth(r,a.token);touch(r);if(op==='state')return json(res,200,view(r,p));if(op==='action'){if(a.revision!==r.rev)fail('State changed; please retry',409);action(r,p,a.action||{});r.rev++;return json(res,200,view(r,p))}fail('Not found',404)}
if(req.method!=='GET'&&req.method!=='HEAD')fail('Method not allowed',405);let file=resolve(root,'.'+decodeURIComponent(u.pathname));if(file!==root&&!file.startsWith(root+sep))fail('Not found',404);try{if((await stat(file)).isDirectory())file=resolve(file,'index.html')}catch{fail('Not found',404)}let data;try{data=await readFile(file)}catch{fail('Not found',404)}res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream'});res.end(req.method==='HEAD'?undefined:data)}catch(e){json(res,e.status||500,{error:e.status?e.message:'Server error'})}});
setInterval(()=>{for(const [k,r] of rooms)if(Date.now()-r.updated>ttl)rooms.delete(k)},60000).unref();
server.listen(Number(process.env.PORT)||3000,'0.0.0.0');
