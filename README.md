# 원가실 중/석식 신청

원가실 직원들의 중식·석식 신청을 받는 웹사이트입니다. **Vercel**(화면 + 서버 함수)과 **Upstash Redis**(저장소)로 동작합니다.
추가 패키지 설치 없이 그대로 배포됩니다.

## 기능

- 왼쪽 식권: 날짜 → 식사(기본 석식) → 신청자(이름 목록) → 사업장(기본 창원) → 신청하기
- 마감 (서버에서도 막음)
  - 평일 석식: 당일 14:00
  - 휴일(토·일·등록 공휴일) 중·석식: 직전 금요일 16:00
  - 평일 중식: 신청 받지 않음
- 오른쪽 2주 목록: 중식·석식 버튼 → 신청자 명단 팝업, **일괄신청** → 총무포털 입력값 복사 + ⭐ 자동입력 즐겨찾기
- 날짜별 현황, 월별 통계(단가 입력 시 금액), CSV 내려받기
- 관리자(PIN): 부서명·마감·단가·공휴일·직원 명단 설정, 마감 후 대리 신청·취소

## Vercel 배포

1. https://vercel.com 에서 GitHub 계정으로 로그인
2. **Add New → Project** → 이 저장소 **Import** → Framework Preset은 **Other** 그대로 → **Deploy**
3. **저장소 연결**: 프로젝트 → **Storage** 탭 → **Create Database** → **Upstash for Redis**(Marketplace) → 무료 플랜 → 이 프로젝트에 연결
   (환경 변수 `KV_REST_API_URL`, `KV_REST_API_TOKEN`이 자동으로 들어갑니다)
4. **관리자 PIN**: 프로젝트 → **Settings → Environment Variables** → `ADMIN_PIN` = 원하는 PIN(6자리 이상 권장) → 저장
5. **Deployments** → 최신 배포 **⋯ → Redeploy** (환경 변수 반영)
6. `https://<프로젝트이름>.vercel.app` 접속해 확인

이후 GitHub에 커밋하면 Vercel이 자동으로 다시 배포합니다.

## 파일 구성

| 경로 | 설명 |
|---|---|
| `index.html` | 화면 (HTML·CSS·JS 한 파일) |
| `api/state.js` | `GET` 설정 + 최근 400일 신청 내역 |
| `api/signup.js` | `POST` 신청·취소·수정 (마감·명단·평일 중식 검사) |
| `api/settings.js` | `POST` 설정 저장 (관리자) |
| `api/admin.js` | `POST` 관리자 PIN 확인 |
| `lib/core.js` | 마감 계산, Redis 연결, 공통 함수 |

## 알아두기

- 주소를 아는 사람은 누구나 열 수 있고, 이름을 골라 신청하므로 다른 사람 이름으로도 신청·취소할 수 있습니다.
  사내 전용으로 쓰려면 Vercel의 **Deployment Protection**(유료 플랜) 등으로 접근을 제한하세요.
- 총무포털 계정·비밀번호는 이 코드 어디에도 저장하지 않습니다.
- 공개 저장소이므로 직원 명단(`lib/core.js`의 기본값)이 공개됩니다. 실제 명단은 배포 후 관리자 설정에서 바꿀 수 있습니다.
