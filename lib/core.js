// 원가실 중/석식 신청 — 서버 공통 로직 (Vercel Functions + Upstash Redis)
'use strict';

const STAFF = ['김동규', '이승은', '이동헌', '배종현', '김헌욱', '이류경', '최진원'];
const DEF = { dept: '원가실', lunchDeadline: '10:30', dinnerDeadline: '14:00', holDeadline: '16:00', lunchPrice: 0, dinnerPrice: 0, holidays: [], staff: STAFF };
const SITES = ['창원', '김해'];
const MEALS = ['L', 'D'];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const K_SET = 'meal:settings';
const K_SIGN = 'meal:signups';

// ---- 날짜·마감 (한국시간) ----
const nowK = () => { const d = new Date(Date.now() + 9 * 3600e3); return { date: d.toISOString().slice(0, 10), min: d.getUTCHours() * 60 + d.getUTCMinutes() }; };
const add = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const dow = iso => new Date(iso + 'T00:00:00Z').getUTCDay();
const toMin = t => { const [h, m] = String(t || '0:0').split(':'); return +h * 60 + +m; };
const isHol = (S, d) => dow(d) === 0 || dow(d) === 6 || (S.holidays || []).includes(d);
const prevFri = d => { let x = add(d, -1); while (dow(x) !== 5) x = add(x, -1); return x; };
const deadline = (S, d, m) => isHol(S, d) ? { date: prevFri(d), min: toMin(S.holDeadline) } : { date: d, min: toMin(m === 'L' ? S.lunchDeadline : S.dinnerDeadline) };
const passed = (S, d, m) => { const n = nowK(), dl = deadline(S, d, m); return n.date > dl.date || (n.date === dl.date && n.min >= dl.min); };

// ---- Upstash Redis (REST) ----
// Vercel Marketplace의 Upstash 연동이 KV_REST_API_URL / KV_REST_API_TOKEN 을 자동으로 넣어 줍니다.
const R_URL = () => process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const R_TOKEN = () => process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
async function redis(...cmd) {
  if (global.__memRedis) return global.__memRedis(cmd); // 로컬 테스트용
  const url = R_URL(), token = R_TOKEN();
  if (!url || !token) { const e = new Error('NO_DB'); e.noDb = true; throw e; }
  const r = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(cmd) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error(j.error || 'REDIS_' + r.status);
  return j.result;
}

async function getSettings() {
  let x = {};
  try { x = JSON.parse((await redis('GET', K_SET)) || '{}') || {}; } catch { x = {}; }
  return { ...DEF, ...x, staff: Array.isArray(x.staff) && x.staff.length ? x.staff : STAFF, holidays: Array.isArray(x.holidays) ? x.holidays : [] };
}
const fieldOf = (date, meal, name) => `${date}|${meal}|${name}`;

// ---- HTTP 도우미 ----
function send(res, status, data) {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.end(JSON.stringify(data));
}
const fail = (res, msg, status = 400) => send(res, status, { error: msg });
async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch { return {}; } }
  let raw = '';
  for await (const c of req) { raw += c; if (raw.length > 1e5) break; }
  try { return JSON.parse(raw || '{}'); } catch { return {}; }
}
function isAdmin(req) {
  const want = process.env.ADMIN_PIN || '', got = String(req.headers['x-admin-pin'] || '');
  if (!want || got.length !== want.length) return false;
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ got.charCodeAt(i);
  return diff === 0;
}
// 공통 래퍼: 메서드 확인 + 오류 처리
const route = (method, fn) => async (req, res) => {
  if (req.method !== method) return fail(res, '허용되지 않는 요청입니다.', 405);
  try { await fn(req, res); }
  catch (e) {
    if (e && e.noDb) return fail(res, '데이터베이스가 연결되지 않았습니다. Vercel에서 Upstash Redis를 연결하세요.', 500);
    return fail(res, '서버 오류가 났습니다. 잠시 후 다시 시도해 주세요.', 500);
  }
};

module.exports = { STAFF, DEF, SITES, MEALS, DATE_RE, TIME_RE, K_SET, K_SIGN, nowK, add, isHol, passed, redis, getSettings, fieldOf, send, fail, readBody, isAdmin, route };
