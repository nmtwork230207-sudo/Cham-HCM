import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, relative, isAbsolute, sep } from 'node:path';

export const root = fileURLToPath(new URL('../', import.meta.url));
const file = resolve(root, '.env');
if (existsSync(file)) process.loadEnvFile(file);

export function settings(env = process.env) {
  const host = env.HOST || '127.0.0.1';
  const port = Number(env.PORT || 4317);
  if(!Number.isInteger(port)||port<1||port>65535)throw Error('PORT cần nằm trong khoảng 1 đến 65535.');
  const dir=resolve(root,env.DATA_DIR || '.cham');
  for(const folder of ['assets','js','css','admin']){
    const path=relative(resolve(root,folder),dir);
    if(!isAbsolute(path)&&path!=='..'&&!path.startsWith('..'+sep))throw Error('DATA_DIR cần nằm ngoài thư mục web công khai.');
  }
  const origin = new URL(env.PUBLIC_URL || 'http://' + host + ':' + port).origin;
  const local = host === '127.0.0.1' && origin === 'http://127.0.0.1:' + port;
  const password = env.ADMIN_PASSWORD || '';
  if (!local && (!origin.startsWith('https://') || password.length < 14)) {
    throw Error('Cần PUBLIC_URL dùng HTTPS và ADMIN_PASSWORD từ 14 ký tự khi chạy trên máy chủ.');
  }
  if (password && password.length < 12) throw Error('Mật khẩu cần ít nhất 12 ký tự.');
  const storage = env.STORAGE || 'sqlite';
  if (!['sqlite', 'supabase'].includes(storage)) throw Error('STORAGE không hợp lệ.');
  const url = env.SUPABASE_URL?.replace(/\/$/, '');
  const key = env.SUPABASE_SECRET_KEY;
  if (storage === 'supabase' && (!url?.startsWith('https://') || !key || key.startsWith('sb_publishable_'))) {
    throw Error('Thiếu URL HTTPS hoặc khóa máy chủ Supabase.');
  }
  const token = env.MCP_TOKEN || '';
  if (token && token.length < 32) throw Error('MCP_TOKEN phải dài từ 32 ký tự.');
  const oauth = env.MCP_ISSUER && { issuer: env.MCP_ISSUER, jwks: env.MCP_JWKS_URL, subject: env.MCP_ADMIN_SUBJECT, audience:env.MCP_AUDIENCE || origin+'/mcp' };
  if (oauth && (!oauth.issuer.startsWith('https://') || !oauth.jwks?.startsWith('https://') || !oauth.subject)) {
    throw Error('Kiểm tra cấu hình OAuth cho MCP.');
  }
  return { host, port, origin, local, password, storage, url, key, token, oauth,
    dir };
}
