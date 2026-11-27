# YangPang (양팡) — Next.js 버전

쿠팡형 종합 쇼핑몰의 구조와 기능을 연구하기 위한 **연구용 데모**입니다. 실제 판매나 결제는 없고, 회원·상품·주문 정보는 모두 가짜입니다.

[Java(Spring Boot) 버전](https://github.com/jihunyangAI/yangpang)과 같은 기능·데이터를 Next.js로 다시 만들어, PC를 켜 두지 않아도 늘 열리는 고정 주소로 배포했습니다.

**데모: https://yangpang-seven.vercel.app**

## 화면 (홀리데이 시즌)

![홈 첫 화면 — 다홍 극장 커튼, 함박눈, 산타 썰매, YangPang 로고 제목, 선물 상품 더미, 크리스마스 카운트다운](docs/screenshots/home.jpg)

홈 첫 화면: 다홍 무늬 바탕에 양옆 극장 커튼이 천천히 닫혔다 열리고, 함박눈이 내리며, 산타 썰매가 하늘에서 아래까지 달려 내려옵니다. 제목에는 YangPang 로고가 들어가고, 오른쪽에는 화장품·선물 상품 7개가 선물 상자 더미처럼 쌓여 있습니다(누르면 상품으로 이동). 크리스마스까지 남은 날과 시간을 셉니다. (움직임 줄이기 설정을 켜면 모두 멈춘 채 보입니다)

| 홀리데이 선물 가이드 (받는 사람별) | 선물 가이드 전체 (`/holiday`) |
|---|---|
| ![선물 가이드](docs/screenshots/gift-guide.jpg) | ![홀리데이 기프트](docs/screenshots/holiday.jpg) |
| **상품 상세** (크리스마스 전 도착 보장 표시) | **검색** (동의어·오타 교정, 필터) |
| ![상품 상세](docs/screenshots/product.jpg) | ![검색](docs/screenshots/search.jpg) |

<img src="docs/screenshots/mobile-home.jpg" width="300" alt="모바일 홈">

## 기능

Java 버전의 모든 화면을 옮겼습니다.

- **쇼핑:** 홈, 검색·카테고리·브랜드관·기획전, 오늘의 특가, 랭킹, 프레시·직구·리퍼, 상품 상세(옵션·쿠폰·다른 판매자·리뷰·문의·정기배송), 장바구니, 주문서·모의 결제, 선물하기, 이미지로 찾기
- **마이양팡:** 주문·배송 조회, 취소·반품·교환, 리뷰, 찜·최근 본 상품, 쿠폰·양팡캐시, 배송지, 알림함, 메일함(모의), 양팡플러스, 정기배송, 파트너스, 친구초대, 출석체크
- **고객센터:** FAQ, 1:1 문의, AI 쇼핑 도우미(API 키가 있을 때만)
- **셀러센터:** 판매 상품·새 상품 등록, 주문 처리·송장, 반품·교환 검수, 문의 답변, 광고, 판매 통계, 정산
- **관리자:** 대시보드, 주문·클레임·상품·판매자·정산, 특가·기획전·배너·홈 구성, 운영 기준값, 랭킹 가중치, 검색 동의어, 시뮬레이터
- **시뮬레이터:** 상시 서버가 없으므로 화면 요청이 올 때 밀린 작업(배송 진행, 자동 구매확정, 특가 교체, 랭킹 등)을 뒤에서 따라잡습니다.

## 디자인

- 크랜베리 레드 주색, 잉크색 글자, 밝은 쿨그레이 바탕, Pretendard 글꼴, 카드 12px · 버튼 8px. 계획과 결정은 Java 저장소의 [`design_yangpang.md`](https://github.com/jihunyangAI/yangpang/blob/main/design_yangpang.md)
- **시즌 테마(홀리데이):** 시뮬레이션 시계 기준 11월 20일 ~ 12월 26일 오전 7시에 자동으로 켜집니다. 관리자 → 운영 기준값의 `SEASON_THEME`(0 자동 · 1 켜기 · 2 끄기)으로 바꿀 수 있습니다. 셀러센터·관리자 화면에는 시즌 장식이 없습니다.

## 기술 구성

| 항목 | 내용 |
|---|---|
| 앱 | Next.js 16 (App Router) + React 19 + TypeScript, Tailwind CSS v4 |
| DB | PostgreSQL (`postgres` 라이브러리). Java 버전과 같은 스키마·데이터 |
| 검색 | PostgreSQL + 앱에서 동의어·오타 교정 (Meilisearch 대신) |
| 로그인 | 서명한 쿠키(JWT), 비밀번호는 bcrypt |
| 배포 | Vercel (main에 push하면 자동 배포) + Neon 무료 PostgreSQL |
| AI | `@anthropic-ai/sdk` (환경 변수 `ANTHROPIC_API_KEY`가 없으면 꺼짐) |

## 로컬에서 실행

1. PostgreSQL에 Java 버전 데이터를 복사한 DB를 준비합니다 (예: Java 버전의 docker 컨테이너 안 `yangpang_next` DB, 추가 테이블은 `db/next-extra.sql`).
2. `.env.local`을 만듭니다.
   ```
   DATABASE_URL=postgres://사용자:비밀번호@localhost:5432/yangpang_next
   SESSION_SECRET=아무-긴-무작위-문자열
   ```
3. 실행합니다.
   ```bash
   npm install
   npx next dev -p 3100
   ```
   http://localhost:3100 에서 열립니다.

### 테스트 계정

로그인 화면의 "테스트 계정으로 바로 로그인"에 나오는 계정을 씁니다 (일반·양팡플러스·판매자·운영자). 모두 가짜 계정입니다.

## 주의

- 연구용 데모입니다. 실제 판매·결제·배송은 없습니다.
- 다른 실존 브랜드의 로고·디자인을 쓰지 않습니다. 장식 그림(산타 썰매·커튼·눈)은 직접 그린 SVG/CSS입니다.
- 상품 사진은 카테고리별 Pixabay 무료 사진입니다.
