import { randomBytes, timingSafeEqual, scrypt, createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { rateLimit } from 'express-rate-limit';
import { problem } from './storage.mjs';

const derive = promisify(scrypt);
const random = () => randomBytes(32).toString('base64url');
export const equal = (a,b) => {
  const digest = s => createHash('sha256').update(s).digest();
  return typeof a === 'string' && typeof b === 'string' && !!a && !!b && timingSafeEqual(digest(a),digest(b));
};
export const throttle = (limit, windowMs = 60000) => rateLimit({
  windowMs, limit, standardHeaders: 'draft-8', legacyHeaders: false,
  message: {error:'Có quá nhiều yêu cầu. Vui lòng chờ rồi thử lại.'}
});

export async function authentication(app, config) {
  const file = join(config.dir,'account.json');
  let account = null;
  if (!config.password) {
    if (!config.local) throw Error('Cần đặt mật khẩu trên máy chủ.');
    await mkdir(config.dir, {recursive:true, mode:0o700});
    try { account = JSON.parse(await readFile(file, 'utf8')); }
    catch(e) { if (e.code !== 'ENOENT') throw e; }
  }
  const sessions = new Map();
  const ttl = 8 * 3600 * 1000;
  const cookie = config.local ? 'cham_session_'+config.port : '__Host-cham_session';
  const cookieFlags = { httpOnly:true, sameSite:'strict', secure:!config.local, path:'/' };
  const setup = () => config.local && !config.password && !account;
  const sid = req => req.headers.cookie?.split(/;\s*/).find(x => x.startsWith(cookie+'='))?.slice(cookie.length+1);
  function signedIn(req) {
    const id = sid(req);
    if (!id || !sessions.has(id)) return false;
    if (sessions.get(id) > Date.now()) return true;
    sessions.delete(id);
    return false;
  }
  function issue(req,res) {
    for (const [id,exp] of sessions) if (exp <= Date.now()) sessions.delete(id);
    sessions.delete(sid(req));
    const token = random();
    sessions.set(token, Date.now()+ttl);
    res.cookie(cookie,token,{...cookieFlags,maxAge:ttl});
    res.json({authenticated:true});
  }
  app.use('/api', (req,res,next) => {
    res.set('Cache-Control','no-store');
    if (!['GET','HEAD'].includes(req.method) &&
      (req.get('Origin') !== config.origin || req.get('X-Cham') !== '1')) {
      return next(problem(403, 'Hãy mở lại trang trên đúng địa chỉ của máy chủ.'));
    }
    next();
  });
  app.get('/api/session',(req,res) => res.json({authenticated:signedIn(req), setup:setup()}));
  app.post('/api/login', throttle(10, 10*60*1000), async (req,res) => {
    const {password, create} = req.body || {};
    if (typeof password !== 'string' || password.length > 256) throw problem(400,'Mật khẩu không hợp lệ.');
    if (setup()) {
      if (create !== true || password.trim().length < 12) throw problem(422,'Vui lòng tạo mật khẩu từ 12 ký tự.');
      const salt = random();
      const hash = (await derive(password, salt, 64)).toString('hex');
      try { await writeFile(file, JSON.stringify({salt,hash}), {flag:'wx', mode:0o600}); }
      catch(e) { if (e.code === 'EEXIST') throw problem(409,'Đã có mật khẩu quản trị. Hãy đăng nhập.'); throw e; }
      account = {salt,hash};
    } else {
      const ok = config.password ? equal(config.password,password)
        : equal((await derive(password, account.salt, 64)).toString('hex'),account.hash);
      if (!ok) throw problem(401,'Mật khẩu chưa đúng. Vui lòng thử lại.');
    }
    issue(req,res);
  });
  app.post('/api/logout',(req,res) => {
    sessions.delete(sid(req));
    res.clearCookie(cookie,cookieFlags).json({authenticated:false});
  });
  app.use('/api/admin', (req,res,next) => signedIn(req) ? next() : next(problem(401,'Vui lòng đăng nhập lại để tiếp tục.')));
  return signedIn;
}
