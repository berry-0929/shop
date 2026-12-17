# 바람상점

## 소개

바람상점은 상품을 검색하고 장바구니를 사용해 보는 교육용 쇼핑몰입니다. 이메일로 회원가입과 로그인을 할 수 있으며, 회원 정보는 내 컴퓨터의 SQLite 파일에 저장됩니다. 비밀번호 원문은 저장하지 않습니다. 비회원도 주문할 수 있고 로그인 중이면 주문이 회원 계정과 연결됩니다. 받는 분 이름·전화번호·주소와 서버가 확인한 상품 가격을 주문 내역에 저장합니다. 장바구니는 브라우저에 저장되고, 찜 목록은 페이지를 새로고침하면 초기화됩니다. 실제 결제는 지원하지 않습니다.

## 파일 역할

| 파일 | 역할 |
| --- | --- |
| `README.md` | 프로젝트 소개, 실행 방법, 테스트 방법을 안내합니다. |
| `.env.example` | 환경 변수 예시를 보여 줍니다. |
| `.github/copilot-instructions.md` | Copilot이 이 프로젝트에서 따를 작업 규칙을 적습니다. |
| `.github/workflows/ci.yml` | GitHub Actions에서 테스트를 실행하고, `main`에 푸시되면 GitHub Pages에 배포합니다. |
| `.gitignore` | Git에 올리지 않을 환경 파일, SQLite 데이터, `node_modules/`를 지정합니다. |
| `frontend/` | 웹 화면과 GitHub Pages에 배포할 정적 파일을 담습니다. |
| `frontend/app.js` | 상품과 장바구니 화면을 만들고 사용자 입력을 처리합니다. |
| `frontend/auth.js` | 회원가입, 로그인, 로그아웃 화면과 서버 요청을 처리합니다. |
| `frontend/cart.js` | 장바구니 수량과 가격 계산을 처리합니다. 백엔드에서도 이 파일을 공유합니다. |
| `frontend/favorites.js` | 찜 목록에 상품을 추가하거나 해제합니다. |
| `docs/비밀값_점검표.md` | 저장소의 비밀값 점검 결과를 기록합니다. |
| `docs/장애보고서_v2.md` | v2 수량 입력 장애의 증상, 원인, 조치와 재검증 내용을 기록합니다. |
| `frontend/images/mug.png` | 머그컵 상품 이미지입니다. |
| `frontend/images/note.png` | 노트 상품 이미지입니다. |
| `frontend/images/pouch.png` | 파우치 상품 이미지입니다. |
| `frontend/images/wind-mark.svg` | 상점 이름 앞에 표시하는 바람 로고입니다. |
| `frontend/index.html` | 쇼핑몰 화면의 HTML 구조를 제공합니다. |
| `package.json` | 로컬 실행과 테스트 명령을 정의합니다. |
| `package-lock.json` | 설치할 라이브러리 버전을 고정합니다. |
| `frontend/products.json` | 상품 이름과 가격 데이터를 담습니다. |
| `frontend/search.js` | 상품명 검색을 처리합니다. |
| `backend/server.js` | 회원 인증, 주문 접수와 Node.js 내장 SQLite 데이터베이스를 처리합니다. |
| `backend/.data/baram-shop.sqlite` | 회원과 주문 데이터를 저장하는 로컬 SQLite 데이터베이스입니다. Git에는 올라가지 않습니다. |
| `frontend/storage.js` | 브라우저 저장 공간에 장바구니를 저장하고 복원합니다. |
| `frontend/style.css` | 쇼핑몰 화면의 모양을 지정합니다. |
| `tests/auth.test.mjs` | 회원가입, 로그인, 세션, 로그아웃과 화면 파일 제공을 테스트합니다. |
| `tests/cart.test.mjs` | 장바구니와 가격 계산을 테스트합니다. |
| `tests/favorites.test.mjs` | 찜 목록 추가와 해제를 테스트합니다. |
| `tests/orders.test.mjs` | 비회원·회원 주문, 서버 가격 계산과 입력 검증을 테스트합니다. |
| `tests/search.test.mjs` | 상품 검색을 테스트합니다. |
| `tests/storage.test.mjs` | 장바구니 저장과 복원을 테스트합니다. |

## 준비

- Windows
- Visual Studio Code (VS Code)
- Node.js 22.13 이상
- Git

## 실행

VS Code Copilot에게 다음과 같이 요청할 수 있습니다.

> 이 쇼핑몰을 내 컴퓨터에서 볼 수 있게 띄워 줘

또는 VS Code 터미널에서 다음 명령을 실행하고, 터미널에 표시된 로컬 서버 주소를 브라우저에서 엽니다.

```powershell
npm.cmd install
npm.cmd start
```

`npm.cmd start`를 실행하면 `backend/server.js`가 회원 및 주문 접수 API와 `frontend/` 화면을 함께 제공합니다. 사이트 오른쪽 위 사람 모양 버튼에서 회원가입과 로그인을 할 수 있고, 장바구니에서 주문을 접수할 수 있습니다. 비밀번호는 8자 이상이어야 합니다. 수업용이므로 실제 전화번호나 주소는 입력하지 마세요. `frontend/index.html` 파일을 더블클릭해서 열지 마세요. 로컬 서버를 통해 실행해야 합니다.

기본 포트 `8080`이 이미 사용 중이면 다음처럼 다른 포트를 지정합니다.

```powershell
$env:PORT = 8081
npm.cmd start
```

## 테스트

PowerShell에서 다음 명령으로 테스트를 실행합니다. 테스트는 총 29개입니다.

```powershell
npm test
```

PowerShell 실행 정책 때문에 `npm test`가 막히면 다음 명령을 사용합니다.

```powershell
npm.cmd test
```

## 배포

[바람상점 열기](https://berry-0929.github.io/shop/)

GitHub Pages에는 `frontend/`의 화면만 배포되며 기존 주소 `https://berry-0929.github.io/shop/`를 사용합니다. 회원가입과 로그인, 주문 접수는 현재 내 컴퓨터에서 `npm.cmd start`로 실행할 때 사용할 수 있습니다.

## 장애 사례

[v2 수량 입력 장애 보고서](docs/장애보고서_v2.md)

## 한계

실제 결제 기능은 없습니다. 주문 접수 시 받는 분 이름·전화번호·주소와 상품 내역을 `backend/.data/baram-shop.sqlite`에 저장합니다. 회원가입 시 이메일을 확인하는 메일은 보내지 않습니다. 회원 정보도 같은 파일에 저장되며 Git에는 올라가지 않습니다. GitHub Pages에서는 백엔드 기능을 사용할 수 없습니다. 실제 서비스를 공개하려면 HTTPS를 지원하는 서버에 백엔드를 배포해야 합니다. 브라우저의 장바구니 합계는 보여 주기용이며, 서버는 주문을 받을 때 상품 가격과 합계를 다시 계산합니다.
