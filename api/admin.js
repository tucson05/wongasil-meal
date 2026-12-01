// POST /api/admin — 관리자 PIN 확인
const { route, send, fail, isAdmin } = require('../lib/core');

module.exports = route('POST', async (req, res) => {
  if (!process.env.ADMIN_PIN) return fail(res, '관리자 PIN(ADMIN_PIN)이 설정되지 않았습니다.', 500);
  return isAdmin(req) ? send(res, 200, { ok: true }) : fail(res, 'PIN이 맞지 않습니다.', 401);
});
