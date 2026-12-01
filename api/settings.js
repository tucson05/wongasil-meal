// POST /api/settings — 설정 저장 (관리자 PIN 필요)
const { route, send, fail, readBody, isAdmin, redis, DEF, DATE_RE, TIME_RE, K_SET } = require('../lib/core');

module.exports = route('POST', async (req, res) => {
  if (!isAdmin(req)) return fail(res, '관리자만 설정을 바꿀 수 있습니다.', 401);
  const b = await readBody(req);
  const staff = [...new Set((Array.isArray(b.staff) ? b.staff : []).map(s => String(s).trim().slice(0, 20)).filter(Boolean))].slice(0, 200);
  if (!staff.length) return fail(res, '직원 명단을 한 명 이상 입력하세요.');
  const v = {
    dept: String(b.dept || DEF.dept).trim().slice(0, 30) || DEF.dept,
    lunchDeadline: TIME_RE.test(b.lunchDeadline) ? b.lunchDeadline : DEF.lunchDeadline,
    dinnerDeadline: TIME_RE.test(b.dinnerDeadline) ? b.dinnerDeadline : DEF.dinnerDeadline,
    holDeadline: TIME_RE.test(b.holDeadline) ? b.holDeadline : DEF.holDeadline,
    lunchPrice: Math.max(0, Math.min(1e7, Math.round(+b.lunchPrice || 0))),
    dinnerPrice: Math.max(0, Math.min(1e7, Math.round(+b.dinnerPrice || 0))),
    holidays: [...new Set((Array.isArray(b.holidays) ? b.holidays : []).filter(d => DATE_RE.test(d)))].sort().slice(-200),
    staff,
  };
  await redis('SET', K_SET, JSON.stringify(v));
  send(res, 200, { ok: true });
});
