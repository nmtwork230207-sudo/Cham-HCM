import {WebStandardStreamableHTTPServerTransport} from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import {builtIn} from './oauth.mjs';
import {createMcp,mcpAccess} from './mcp.mjs';
import {storage} from './storage.mjs';
import {editorial} from './content.mjs';

function https(value) {
  const url=new URL(value);
  if(url.protocol!=='https:'||url.username||url.password||url.hash)throw Error();
  return url;
}

// Remote management requires OAuth. Browser admin and local sessions stay on the local server.
export function remote(env) {
  const origin=https(env.PUBLIC_URL).origin;
  if(origin!==env.PUBLIC_URL?.replace(/\/$/,'')||(!env.CHAM_OAUTH_KEY&&!env.MCP_ADMIN_SUBJECT)||
    !/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(env.SUPABASE_URL)||
    !/^sb_secret_[\w-]{16,}$/.test(env.SUPABASE_SECRET_KEY))throw Error('Missing MCP configuration');
  if(!env.CHAM_OAUTH_KEY){https(env.MCP_ISSUER);https(env.MCP_JWKS_URL);}
  const oauth={issuer:env.MCP_ISSUER,jwks:env.MCP_JWKS_URL,subject:env.MCP_ADMIN_SUBJECT,audience:env.MCP_AUDIENCE||origin+'/mcp'};
  const access=env.CHAM_OAUTH_KEY?builtIn(env):mcpAccess({origin,oauth});
  const headers={'cache-control':'private, no-store','x-content-type-options':'nosniff'};
  const reject=(status,extra={})=>new Response(null,{status,headers:{...headers,...extra}});
  const hostOK=req=>new URL(req.url).origin===origin;
  return {
    metadata(req) {
      return hostOK(req)?Response.json(access.discovery,{headers}):reject(403);
    },
    async handle(req) {
      const source=req.headers.get('origin');
      if(!hostOK(req)||(source&&source!==origin))return reject(403);
      const mode=await access.authorized(req.headers.get('authorization'));
      if(!mode)return reject(401,{'www-authenticate':access.challenge});
      if(req.method!=='POST')return reject(405,{allow:'POST'});
      if(Number(req.headers.get('content-length'))>4400000)return reject(413);
      const store=await storage({storage:'supabase',url:env.SUPABASE_URL,key:env.SUPABASE_SECRET_KEY});
      const server=createMcp(editorial(store),{publishedOnly:mode==='published',uploadMB:3});
      try {
        const transport=new WebStandardStreamableHTTPServerTransport({sessionIdGenerator:undefined,enableJsonResponse:true});
        await server.connect(transport);
        const res=await transport.handleRequest(req);
        for(const [key,value] of Object.entries(headers))res.headers.set(key,value);
        return res;
      } finally {
        await server.close();
        store.close();
      }
    }
  };
}

let runtime;
export async function serve(request,method) {
  try {
    if(process.env.VERCEL_ENV!=='production')return new Response(null,{status:404});
    runtime??=remote(process.env);
    return await runtime[method](request);
  } catch {
    return Response.json({error:'Dịch vụ MCP chưa sẵn sàng.'},{status:503,headers:{'cache-control':'no-store'}});
  }
}
