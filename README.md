# NEON Globe

회전하는 3D 지구본에서 AI 팀의 작업 시연과 USGS 지진 자료 탐색을 전환할 수 있습니다.

GitHub에서 [NEON.html](NEON.html)을 선택하고 **Download raw file**로 저장한 뒤 Chrome이나 Edge에서 여세요. 이 파일 하나에 코드와 지구 이미지, 오프라인 지진 자료가 포함돼 있습니다. 계정이나 서버는 필요하지 않습니다.

![NEON Globe의 AI 팀 시연 화면](preview.png)

## 캡처가 보여 주는 것
원본 [Instagram 릴스](https://www.instagram.com/reel/DgpxAJ5quN7/)의 공개 재생이 제한돼 사용자가 첨부한 캡처를 기준으로 제작했습니다. 제목이 AGY · Antigravity · Agent Teams이고, 지구 위에는 도쿄와 시드니의 원격 에이전트, 아래에는 계획·실행·검증 순서, 사용량과 모델 비교가 표시됩니다. [Google Antigravity의 Swarm](https://antigravity.google/docs/swarm/)은 여러 에이전트가 과제를 분담하고 검증하는 기능입니다. [Gemini 4 Neon](https://antigravity.google/blog/gemini-4-neon-in-google-antigravity/)도 실제 모델입니다. 캡처의 화면이 Google 공식 제품인지, 수치와 거점이 실측인지, 영상의 다른 장면이 무엇인지는 확인되지 않았습니다.

## 두 가지 사용법
AI 팀과 지구 분석 두 화면에서 지구본이 자동으로 회전합니다. 시연을 멈추거나 끝내도 계속 돌고, 지구본을 끌다가 놓으면 그 위치에서 회전을 이어갑니다. 지구본 조작부의 **지구 회전**으로 켜거나 끌 수 있습니다. 기기의 모션 감소 설정이 켜져 있으면 처음에는 회전이 꺼집니다.

- **AI 팀 DEMO**에서 왼쪽 아래 **시연 재생**을 누르거나 진행 막대를 움직여 보세요. 에이전트 상태, 검증 단계와 예시 비용이 바뀝니다. 상단 메뉴는 해당 패널로 이동합니다. 패널 제목을 누르면 설명이 열립니다. Model picker에서 모델을, Prompt pack에서 시연 항목을 바꿀 수 있습니다. 도쿄와 시드니는 예시 거점입니다. 여기에 표시된 인물별 결과, 가격과 성능은 검증된 벤치마크나 실제 청구 내역이 아닙니다. 실제 AI 요청, 프로그램 실행이나 플러그인 연결은 없습니다.
- **지구 분석**을 선택하면 [USGS가 공개하는 지진 자료](https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php)를 불러옵니다. 처음에는 7일간 규모 4.0 이상 지진이 표시됩니다. 기간을 24시간·7일·30일 중에서 고르고 지역, 최소 규모, 영어 지명으로 좁혀 보세요. 예를 들어 Japan을 입력하고 목록을 규모 큰 순으로 정렬해 한 건을 선택하면 진원 위치, 깊이, 발생 시각과 USGS 원문 링크가 나타납니다. 규모·깊이·시간별 분포는 같은 필터를 따릅니다.
- 지구본을 드래그해 회전하고 휠·두 손가락·화면의 +와 −로 확대하거나 축소합니다. 지구본에 포커스를 두면 방향키와 +, −, Home을 쓸 수 있습니다. WebGL을 지원하지 않는 환경에서는 해상도를 낮춘 이미지 지구본으로 전환합니다.

## 자료의 기준
지구 분석으로 전환하거나 **자료 갱신**을 누를 때만 [USGS 30일 GeoJSON](https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_month.geojson)을 조회합니다. 지역과 검색어는 PC에서 처리합니다. 갱신에 실패하면 해당 창의 직전 조회본이나 내장 저장본을 유지합니다. 창을 닫으면 새 조회본은 남지 않습니다. 내장본은 2026년 12월 13일 03시 34분 38초 KST 기준 2,300건입니다. 화면에는 분 단위로 기준 시각을 표시합니다.

유형이 earthquake이며 좌표·발생 시각·깊이·규모가 있는 M2.5 이상 기록만 사용합니다. 선택한 기간은 피드의 기준 시각부터 거슬러 계산합니다. [음수 깊이의 기준](https://www.usgs.gov/faqs/what-does-it-mean-earthquake-occurred-a-depth-0-km-how-can-earthquake-have-a-negative-depth)은 관측망에 따라 달라 원자료를 유지했습니다. 지역 필터의 위경도 상자는 서로 겹칠 수 있습니다. 목록은 전체 필터 결과이고 지구본에서는 뒷면이 가려지며 인접한 점이 겹칠 수 있습니다. 지명은 USGS 원문 표기입니다. 이 앱은 관측 자료 탐색용입니다. 예측과 경보 기능은 없습니다.

지구 표면은 [NASA Earth Observatory · Reto Stöckli의 2004년 9월 Blue Marble](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-map/)입니다. 구름은 [NASA Scientific Visualization Studio와 NOAA CPC의 영상 자료](https://svs.gsfc.nasa.gov/4439/) 중 01000 프레임을 사용했습니다. 조명, 구름과 별은 현재 날씨나 일조 상태를 나타내지 않습니다. [Three.js 0.170.0의 MIT 라이선스](vendor/THREE-LICENSE.txt)를 HTML에도 포함했습니다.

## 소스에서 빌드하기
Node.js 24에서 지진 자료 처리 테스트는 `npm test`로 실행할 수 있습니다. 소스를 변경한 뒤에는 `npm install`로 빌드 도구인 esbuild를 준비하고 `npm run build`를 실행하면 프로젝트 루트의 `NEON.html`이 갱신됩니다.
