# 웹 배포: ripe.itssophie.dev

앱(app/)을 웹용 정적 파일로 만들어 itssophie.dev 서버(nginx)에 하위 도메인으로 올린다.
포트폴리오(/var/www/portfolio)와 같은 서버를 쓰되, 도메인을 나눠 로그인 정보가 섞이지 않게 한다.

## 1. 빌드 (컴퓨터에서)

```bash
cd app
cp .env.example .env   # EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_KEY 채우기
npm install
npx expo export --platform web --output-dir dist
```

`app.json`의 `web.output`은 `single`(한 페이지 앱)이라 모든 주소를 `index.html`로 돌려줘야 한다.

## 2. DNS

`itssophie.dev` DNS에 A 레코드 추가: `ripe` → 포트폴리오 서버와 같은 IP

## 3. 서버

```bash
sudo mkdir -p /var/www/ripe
# 컴퓨터에서: scp -r -i <키> app/dist/* ubuntu@<서버 IP>:/tmp/ripe-dist/
sudo rsync -a --delete /tmp/ripe-dist/ /var/www/ripe/
# 미리 압축 (nginx gzip_static이 씀. rsync --delete가 지우므로 배포마다 다시)
cd /var/www/ripe && sudo find . \( -name "*.js" -o -name "*.html" \) -exec gzip -k -9 -f {} \; && sudo chown -R www-data:www-data .
```

nginx `/etc/nginx/sites-available/ripe`:

```nginx
server {
  server_name ripe.itssophie.dev;
  root /var/www/ripe;
  index index.html;
  gzip_static on;
  location /_expo/ { expires 1y; add_header Cache-Control "public, immutable"; }
  location /assets/ { expires 1y; add_header Cache-Control "public, immutable"; }
  location / { try_files $uri $uri/ /index.html; add_header Cache-Control "no-cache"; }  # HTML은 매번 새로 확인(바뀐 게 없으면 304)
  location = /index.html { add_header Cache-Control "no-cache"; }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/ripe /etc/nginx/sites-enabled/ripe
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d ripe.itssophie.dev
```

## 4. 확인

- https://ripe.itssophie.dev 가 열리고, 새로고침해도 404가 안 나는지 (예: /home)
- 카카오·구글 로그인 후 /auth 를 거쳐 /home 으로 오는지
  - Supabase 돌아올 주소에 `https://ripe.itssophie.dev/**` 등록됨 (2026-11-18)

## 웹 글꼴

웹은 `src/theme/fonts.web.ts`로 `assets/fonts/web/*.woff2`를 쓴다 (앱은 `fonts.ts`, 원본 그대로).
한자를 뺀 한글·영문·기호만 남겨 약 28MB → 2.9MB. 빠진 글자(한자 등)는 기본 글꼴로 보인다.
글꼴을 바꾸면 다시 만든다 (`pip install fonttools brotli`, app 폴더에서):

```bash
U="U+0020-007E,U+00A0-00FF,U+1100-11FF,U+2000-206F,U+20A9,U+2190-21FF,U+2460-24FF,U+25A0-25FF,U+2600-27BF,U+3000-303F,U+3130-318F,U+3200-32FF,U+AC00-D7A3,U+FF00-FFEF"
python -m fontTools.subset node_modules/@expo-google-fonts/noto-sans-kr/400Regular/NotoSansKR_400Regular.ttf   --unicodes="$U" --text="日本語" --layout-features='*' --flavor=woff2   --output-file=assets/fonts/web/NotoSansKR_400Regular.woff2
# 나머지 글꼴도 같은 방식
```

## 웹에서 다른 점

- 결제: 웹에서는 안내 문구만 (구독은 앱에서)
- 공유 "이미지": 사진첩 저장 대신 PNG 내려받기
- 알림 허용 화면: 웹은 건너뜀
- 공유 웹 보기(/r/<id>)는 아직 없음
