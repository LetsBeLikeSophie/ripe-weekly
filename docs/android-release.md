# 안드로이드 출시

## 빌드 (EAS)

| 프로필 | 결과 | 쓰는 곳 |
|---|---|---|
| `preview` | APK | 폰에 바로 설치해 시험 |
| `production` | AAB, 버전 코드 자동 증가 | 플레이 내부 테스트 |

```bash
cd app
npx eas-cli@latest build -p android --profile production
npx eas-cli@latest submit -p android --profile production   # 두 번째 버전부터 (첫 업로드는 손으로)
```

- 서명 키: EAS가 만들고 보관 (`npx eas-cli@latest credentials`).
- 앱 환경 값: EAS 환경 변수 (`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_KEY`, 나중에 `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY`). 로컬은 `app/.env`.
- Windows 로컬 빌드(`expo run:android`)는 경로 길이 제한으로 실패한다. 클라우드 빌드만 쓴다.
- 사진 권한: 카드 저장만 하므로 읽기 권한(`READ_MEDIA_*`)은 `blockedPermissions` 로 뺐다.

## 플레이 콘솔 (사람이 할 일)

1. 앱 만들기: 이름 Ripe Weekly, 패키지 `dev.itssophie.ripeweekly`.
2. 테스트 → 내부 테스트 → 새 버전 → EAS 빌드 페이지에서 받은 AAB 올리기 (첫 버전은 손으로).
3. 앱 콘텐츠: 개인정보처리방침 주소, 데이터 보안(이메일·로그인 정보, 해외 전송), 광고 없음, 대상 연령.
4. 수익 창출 → 구독: 상품 4개. 상품마다 기본 요금제 하나(자동 갱신).
   - `ripe_basic_month` 2,900원/월, `ripe_basic_year` 29,000원/년
   - `ripe_plus_month` 7,900원/월, `ripe_plus_year` 79,000원/년
5. 설정 → 라이선스 테스트에 시험 계정 추가 (실제 결제 없이 구독 시험).

## RevenueCat (결제)

앱은 RevenueCat으로 사고, 요금제(`ripe.profiles.plan`)는 서버 웹훅만 바꾼다.

1. RevenueCat 가입 → 프로젝트 → Google Play 앱 추가 (패키지 위와 같음).
2. 구글 클라우드 서비스 계정 JSON을 만들어 RevenueCat에 올리고, 플레이 콘솔 사용자·권한에서 그 계정에 재무 데이터·주문 관리 권한 주기.
3. 상품 4개를 RevenueCat에 가져오기.
4. Integrations → Webhooks
   - URL: `https://ztxzqvnybiemgbhtrwiw.supabase.co/functions/v1/ripe-revenuecat`
   - Authorization: 긴 랜덤 문자열
5. Supabase Edge Functions → Secrets
   - `RIPE_REVENUECAT_WEBHOOK_AUTH` = 4번의 값
   - `RIPE_REVENUECAT_SECRET_KEY` = RevenueCat 비밀 키 (`sk_`)
6. EAS 환경 변수 `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` = RevenueCat 공개 키 (`goog_`) → 다시 빌드.

## 로그인

- Supabase(camtrip) Redirect URLs 에 `ripeweekly://auth` 있음.
- 카카오·구글은 브라우저로 로그인하고 `ripeweekly://auth?code=...` 로 돌아온다 (PKCE).
