import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import catalog from '../js/catalog.js';

export function problem(status, message, field) {
  return Object.assign(new Error(message), { status, field, expose: true });
}
export const conflict = () => problem(409, 'Bản này đã có thay đổi ở cửa sổ khác. Hãy giữ lại phần vừa sửa và tải bản mới trước khi lưu.');

function local(dir) {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(join(dir, 'cham.sqlite'));
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS revisions (
      rev INTEGER PRIMARY KEY, published INTEGER NOT NULL, label TEXT NOT NULL,
      actor TEXT NOT NULL, created TEXT NOT NULL, data TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS by_state ON revisions(published, rev);
    CREATE TABLE IF NOT EXISTS inbox (
      id TEXT PRIMARY KEY, request_id TEXT UNIQUE NOT NULL, created TEXT NOT NULL,
      state TEXT NOT NULL, payload TEXT NOT NULL, attachment BLOB
    );
    CREATE TABLE IF NOT EXISTS media (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, created TEXT NOT NULL, bytes BLOB NOT NULL
    );
    CREATE TABLE IF NOT EXISTS media_types (
      id TEXT PRIMARY KEY REFERENCES media(id), mime TEXT NOT NULL
    );
  `);
  function one(sql, ...args) {
    const row = db.prepare(sql).get(...args);
    if (!row) return null;
    if (row.data) row.data = JSON.parse(row.data);
    if (row.payload) row.payload = JSON.parse(row.payload);
    if (row.published != null) row.published = !!row.published;
    return row;
  }
  return {
    close: () => db.close(),
    stats:()=>Object.fromEntries(['revisions','media','inbox'].map(t=>[t,db.prepare('SELECT count(*) n FROM '+t).get().n])),
    publishedRev: () => one('SELECT rev FROM revisions WHERE published=1 ORDER BY rev DESC LIMIT 1').rev,
    latest: live => one('SELECT * FROM revisions ' + (live ? 'WHERE published=1 ' : '') + 'ORDER BY rev DESC LIMIT 1'),
    byRev: rev => one('SELECT * FROM revisions WHERE rev=?', rev),
    history: () => db.prepare('SELECT rev,published,label,actor,created FROM revisions ORDER BY rev DESC LIMIT 100').all().map(r => ({ ...r, published: !!r.published })),
    add(row) {
      const {rev, published, label, actor, created, data} = row;
      const change = db.prepare('INSERT OR IGNORE INTO revisions VALUES(?,?,?,?,?,?)').run(rev, Number(published), label, actor, created, JSON.stringify(data));
      if (!change.changes) throw conflict();
      return row;
    },
    receive({id, request_id, created, payload, state}, buffer) {
      db.prepare('INSERT OR IGNORE INTO inbox VALUES(?,?,?,?,?,?)').run(id, request_id, created, state, JSON.stringify(payload), buffer || null);
      return one('SELECT id,created FROM inbox WHERE request_id=?', request_id);
    },
    inbox: () => db.prepare('SELECT id,created,state,payload FROM inbox ORDER BY created DESC').all().map(r => ({...r, payload: JSON.parse(r.payload)})),
    attachment: id => one('SELECT attachment FROM inbox WHERE id=?', id)?.attachment,
    mark: (id, state) => db.prepare('UPDATE inbox SET state=? WHERE id=?').run(state, id).changes > 0,
    remove: id => db.prepare('DELETE FROM inbox WHERE id=?').run(id).changes > 0,
    upload({id,name,created,mime='image/webp'},bytes) {
      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare('INSERT INTO media(id,name,created,bytes) VALUES(?,?,?,?)').run(id,name,created,bytes);
        db.prepare('INSERT INTO media_types(id,mime) VALUES(?,?)').run(id,mime);
        db.exec('COMMIT');
      } catch(e) {db.exec('ROLLBACK');throw e;}
    },
    files: () => db.prepare("SELECT id,name,created,coalesce(mime,'image/webp') AS mime FROM media LEFT JOIN media_types USING(id) ORDER BY created DESC").all(),
    file: id => one("SELECT coalesce(mime,'image/webp') AS mime,bytes FROM media LEFT JOIN media_types USING(id) WHERE id=?", id)
  };
}

// Both backends use an immutable revision number as a compare-and-swap guard.
function cloud({url, key}) {
  const auth = { apikey: key };
  if (!key.startsWith('sb_secret_')) auth.Authorization = 'Bearer ' + key;
  async function call(path, method, body, type) {
    const response = await fetch(url + path, {
      method, redirect: 'error', signal: AbortSignal.timeout(18000),
      headers: { ...auth, 'Content-Type': type || 'application/json', Prefer: 'return=representation' },
      body: type ? body : JSON.stringify(body)
    });
    if (response.status === 409) throw conflict();
    if (!response.ok) throw problem(502, 'Supabase chưa xác nhận thao tác. Kiểm tra kết nối, quyền và cấu hình cơ sở dữ liệu.');
    return response;
  }
  const table = async (path, method = 'GET', body) => (await call('/rest/v1/cham_' + path, method, body)).json();
  const first = async query => (await table(query))[0] || null;
  const blob = (path, body, type) => call('/storage/v1/object/cham-private/' + path, 'POST', body, type);
  const getBlob = async path => Buffer.from(await (await call('/storage/v1/object/authenticated/cham-private/' + path, 'GET')).arrayBuffer());
  const drop = path => call('/storage/v1/object/cham-private', 'DELETE', { prefixes: [path] });
  return {
    close() {},
    async stats(){
      const result=await Promise.all(['revisions','media','inbox'].map(async t=>{
        const r=await fetch(url+'/rest/v1/cham_'+t+'?select='+(t==='revisions'?'rev':'id'),{method:'HEAD',headers:{...auth,Prefer:'count=exact'},redirect:'error',signal:AbortSignal.timeout(8000)});
        const n=Number(r.headers.get('content-range')?.split('/').pop());
        if(!r.ok||!Number.isSafeInteger(n))throw problem(502,'Không đọc được số liệu.');
        return [t,n];
      }));
      return Object.fromEntries(result);
    },
    publishedRev: async () => (await first('revisions?select=rev&published=eq.true&order=rev.desc&limit=1')).rev,
    latest: live => first('revisions?order=rev.desc&limit=1' + (live ? '&published=eq.true' : '')),
    byRev: rev => first('revisions?rev=eq.' + rev),
    history: () => table('revisions?select=rev,published,label,actor,created&order=rev.desc&limit=100'),
    add: async row => (await table('revisions', 'POST', row))[0],
    async receive(row, buffer) {
      const find = () => first('inbox?select=id,created&request_id=eq.' + row.request_id);
      const prior = await find();
      if (prior) return prior;
      const path = 'inbox/' + row.id;
      if (buffer) await blob(path, buffer, 'application/octet-stream');
      try {
        return (await table('inbox?select=id,created', 'POST', row))[0];
      } catch (e) {
        // A timeout can occur after a committed write. Only discard a confirmed duplicate.
        const saved = await find();
        if (!saved) throw e;
        if (buffer && saved.id !== row.id) await drop(path);
        return saved;
      }
    },
    inbox: () => table('inbox?select=id,created,state,payload&order=created.desc'),
    attachment: id => getBlob('inbox/' + id),
    mark: async (id, state) => (await table('inbox?id=eq.' + id, 'PATCH', {state})).length > 0,
    async remove(id) {
      const row = await first('inbox?select=payload&id=eq.' + id);
      if (!row) return false;
      if (row.payload.file) await drop('inbox/' + id);
      return (await table('inbox?id=eq.' + id, 'DELETE')).length > 0;
    },
    async upload(row, bytes) {
      await blob('media/' + row.id, bytes, row.mime || 'image/webp');
      await table('media', 'POST', row);
    },
    files: () => table('media?order=created.desc'),
    async file(id) {
      const row=await first('media?id=eq.'+id);
      if(row) return {mime:row.mime||'image/webp', bytes:await getBlob('media/'+id)};
    }
  };
}

export async function storage(config, seed) {
  const store = config.storage === 'supabase' ? cloud(config) : local(config.dir);
  if (seed && !await store.latest(true)) {
    try {
      await store.add({rev: 1, published: true, label: 'Bản gốc đã duyệt', actor: 'CHẠM', created: new Date().toISOString(), data: seed});
    } catch(e) {
      if (e.status !== 409 || !await store.latest(true)) throw e;
    }
  }
  for(const method of ['latest','byRev']) {
    const read=store[method];
    store[method]=async arg=>{
      const row=await read(arg);
      if(row)catalog.upgrade(row.data);
      return row;
    };
  }
  return store;
}
