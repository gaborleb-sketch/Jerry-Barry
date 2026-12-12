
import {createServer} from 'node:http';
import {WebSocketServer, WebSocket} from 'ws';
import {roomCall} from '../lib/bridge.js';
const server=createServer((req,res)=>{res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify({ok:true,transport:'websocket',maxSeconds:240}))});
const wss=new WebSocketServer({server,maxPayload:8192,perMessageDeflate:false});
const rooms=new Map();
const send=(ws,body)=>{if(ws.readyState===WebSocket.OPEN&&ws.bufferedAmount<262144)ws.send(JSON.stringify(body))};
const peerSet=code=>rooms.get(code)||new Set();
function membership(code){const peers=peerSet(code),teams=new Set([...peers].map(p=>p.team));for(const p of peers)send(p,{type:'presence',direct:teams.size===2})}
function detach(ws){clearTimeout(ws.authTimer);clearTimeout(ws.reconnectTimer);if(!ws.code)return;let p=peerSet(ws.code);p.delete(ws);if(!p.size)rooms.delete(ws.code);else membership(ws.code);ws.code=null}
wss.on('connection',(ws,req)=>{
 const origin=req.headers.origin;if(origin){try{if(new URL(origin).host!==req.headers.host){ws.close(1008,'Origin');return}}catch{ws.close(1008);return}}
 ws.authTimer=setTimeout(()=>ws.close(1008,'Authentification requise'),8000);
 ws.reconnectTimer=setTimeout(()=>ws.close(1012,'Reconnexion'),235000);
 let queue=Promise.resolve(),rateAt=Date.now(),count=0;
 ws.on('close',()=>detach(ws));ws.on('error',()=>detach(ws));
 ws.on('message',raw=>{queue=queue.then(async()=>{if(ws.readyState!==WebSocket.OPEN)return;if(Date.now()-rateAt>1000){rateAt=Date.now();count=0}if(++count>12){ws.close(1008,'Trop de requêtes');return}
 let msg;try{msg=JSON.parse(raw.toString())}catch{ws.close(1007);return}
 const requestId=typeof msg.id==='string'&&msg.id.length<64?msg.id:null;
 if(msg.type==='ping'){send(ws,{type:'pong',id:requestId});return}
 if(!requestId)return;
 if(!ws.code){if(msg.type!=='auth'){ws.close(1008);return}
 const code=typeof msg.code==='string'?msg.code.toUpperCase():'',token=msg.token;
 if(!/^[A-F0-9]{10}$/.test(code)||typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token)){ws.close(1008);return}
 const r=await roomCall({op:'poll',code,token,since:msg.since});
 if(r.status!==200){send(ws,{type:'response',id:requestId,...r});ws.close(1008);return}
 if(ws.readyState!==WebSocket.OPEN)return;ws.code=code;ws.token=token;ws.team=r.data.team;clearTimeout(ws.authTimer);if(!rooms.has(code))rooms.set(code,new Set());rooms.get(code).add(ws);
 send(ws,{type:'response',id:requestId,...r});membership(code);return}
 if(msg.type!=='rpc'||!['poll','act'].includes(msg.op)){send(ws,{type:'response',id:requestId,status:400,data:{error:'Requête inconnue.'}});return}
 const r=await roomCall({op:msg.op,code:ws.code,token:ws.token,since:msg.since,version:msg.version,action:msg.action});send(ws,{type:'response',id:requestId,...r});
 if(r.status===200&&msg.op==='act'&&!r.data.conflict){for(const p of peerSet(ws.code))if(p!==ws)send(p,{type:'changed',version:r.data.version})}
 }).catch(()=>{ws.close(1011,'Erreur serveur')})})
});
export default server;
