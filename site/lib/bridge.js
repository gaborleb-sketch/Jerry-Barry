
import handler from '../api/room.js';
export async function roomCall(body){let status=200,data;const res={setHeader(){},status(n){status=n;return this},json(x){data=x;return this},end(){return this}};await handler({method:'POST',body,query:{}},res);return {status,data}}
