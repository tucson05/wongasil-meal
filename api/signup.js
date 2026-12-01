// POST /api/signup — 신청(add) / 취소(remove) / 사업장·메모 수정(update)
const { route, send, fail, readBody, isAdmin, getSettings, redis, fieldOf, isHol, passed, SITES, MEALS, DATE_RE, K_SIGN } = require('../lib/core');

module.exports = route('POST', async (req, res) => {
  const b = await readBody(req);
  const S = await getSettings();
  const admin = isAdmin(req);
  const name = String(b.name || ''), date = String(b.date || ''), meal = String(b.meal || ''), action = String(b.action || '');
  if (!S.staff.includes(name)) return fail(res, '명단에 없는 이름입니다.');
  if (!DATE_RE.test(date)) return fail(res, '날짜가 올바르지 않습니다.');
  if (!MEALS.includes(meal)) return fail(res, '식사 구분이 올바르지 않습니다.');
  if (meal === 'L' && !isHol(S, date)) return fail(res, '평일 중식은 신청하지 않아도 됩니다.');
  if (!admin && passed(S, date, meal)) return fail(res, '마감되었습니다. 총무 담당자에게 문의하세요.');
  const site = b.site === undefined ? undefined : String(b.site);
  if (site !== undefined && !SITES.includes(site)) return fail(res, '사업장이 올바르지 않습니다.');
  const note = b.note === undefined ? undefined : String(b.note).trim().slice(0, 40);

  const f = fieldOf(date, meal, name);
  const curRaw = await redis('HGET', K_SIGN, f);
  let cur = null;
  try { cur = curRaw ? JSON.parse(curRaw) : null; } catch { cur = null; }

  if (action === 'add') {
    const v = { site: site || (cur && cur.site) || '창원', note: note ?? (cur && cur.note) ?? '', at: (cur && cur.at) || Date.now() };
    await redis('HSET', K_SIGN, f, JSON.stringify(v));
  } else if (action === 'remove') {
    await redis('HDEL', K_SIGN, f);
  } else if (action === 'update') {
    if (!cur) return fail(res, '신청 내역이 없습니다.');
    await redis('HSET', K_SIGN, f, JSON.stringify({ ...cur, site: site ?? cur.site, note: note ?? cur.note }));
  } else return fail(res, '요청이 올바르지 않습니다.');
  send(res, 200, { ok: true });
});
