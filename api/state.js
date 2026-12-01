// GET /api/state — 설정 + 최근 400일 신청 내역
const { route, send, redis, getSettings, nowK, add, K_SIGN } = require('../lib/core');

module.exports = route('GET', async (req, res) => {
  const S = await getSettings();
  const from = add(nowK().date, -400);
  const flat = (await redis('HGETALL', K_SIGN)) || [];
  const rows = [], old = [];
  for (let i = 0; i < flat.length; i += 2) {
    const [date, meal, name] = String(flat[i]).split('|');
    if (date < from) { old.push(flat[i]); continue; }
    let v = {};
    try { v = JSON.parse(flat[i + 1]); } catch { continue; }
    rows.push({ name, date, meal, site: v.site || '창원', note: v.note || '', at: v.at || 0 });
  }
  if (old.length) await redis('HDEL', K_SIGN, ...old); // 오래된 기록 정리
  rows.sort((a, b) => a.at - b.at);
  send(res, 200, { now: nowK(), settings: S, rows });
});
