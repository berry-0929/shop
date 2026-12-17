# 바람상점

## 소개

바람상점은 상품 목록을 보고, 상품을 검색하고, 장바구니를 사용해 보는 교육용 쇼핑몰입니다. 실제 결제 기능은 없으며 개인정보를 저장하지 않습니다.

## 파일 역할

| 파일 | 역할 |
| --- | --- |
| `README.md` | 프로젝트 소개, 실행 방법, 테스트 방법을 안내합니다. |
| `.env.example` | 환경 변수 예시를 보여 줍니다. |
| `.github/copilot-instructions.md` | Copilot이 이 프로젝트에서 따를 작업 규칙을 적습니다. |
| `.github/workflows/ci.yml` | GitHub Actions에서 테스트를 실행하고, `main`에 푸시되면 GitHub Pages에 배포합니다. |
| `.gitignore` | Git에 올리지 않을 `.env`와 `node_modules/`를 지정합니다. |
| `app.js` | 상품과 장바구니 화면을 만들고 사용자 입력을 처리합니다. |
| `cart.js` | 장바구니 수량을 확인하고 상품 수, 합계와 배송비를 계산합니다. |
| `favorites.js` | 찜 목록에 상품을 추가하거나 해제합니다. |
| `docs/비밀값_점검표.md` | 저장소의 비밀값 점검 결과를 기록합니다. |
| `docs/장애보고서_v2.md` | v2 수량 입력 장애의 증상, 원인, 조치와 재검증 내용을 기록합니다. |
| `images/mug.png` | 머그컵 상품 이미지입니다. |
| `images/note.png` | 노트 상품 이미지입니다. |
| `images/pouch.png` | 파우치 상품 이미지입니다. |
| `images/wind-mark.svg` | 상점 이름 앞에 표시하는 바람 로고입니다. |
| `index.html` | 쇼핑몰 화면의 HTML 구조를 제공합니다. |
| `package.json` | 로컬 실행과 테스트 명령을 정의합니다. |
| `products.json` | 상품 이름과 가격 데이터를 담습니다. |
| `search.js` | 상품명 검색을 처리합니다. |
| `storage.js` | 브라우저 저장 공간에 장바구니를 저장하고 복원합니다. |
| `style.css` | 쇼핑몰 화면의 모양을 지정합니다. |
| `tests/cart.test.mjs` | 장바구니와 가격 계산을 테스트합니다. |
| `tests/favorites.test.mjs` | 찜 목록 추가와 해제를 테스트합니다. |
| `tests/search.test.mjs` | 상품 검색을 테스트합니다. |
| `tests/storage.test.mjs` | 장바구니 저장과 복원을 테스트합니다. |

## 준비

- Windows
- Visual Studio Code (VS Code)
- Node.js 22 이상
- Git

## 실행

VS Code Copilot에게 다음과 같이 요청할 수 있습니다.

> 이 쇼핑몰을 내 컴퓨터에서 볼 수 있게 띄워 줘

또는 VS Code 터미널에서 다음 명령을 실행하고, 터미널에 표시된 로컬 서버 주소를 브라우저에서 엽니다.

```powershell
npm start
```

`index.html` 파일을 더블클릭해서 열지 마세요. 로컬 서버를 통해 실행해야 합니다.

## 테스트

PowerShell에서 다음 명령으로 테스트를 실행합니다. 테스트는 총 20개입니다.

```powershell
npm test
```

PowerShell 실행 정책 때문에 `npm test`가 막히면 다음 명령을 사용합니다.

```powershell
npm.cmd test
```

## 배포

[바람상점 열기](https://berry-0929.github.io/shop/)

## 장애 사례

[v2 수량 입력 장애 보고서](docs/장애보고서_v2.md)

## 한계

실제 결제, 회원 기능, 주문 접수 기능은 없습니다. 브라우저에 표시되는 합계는 보여 주기용입니다. 실제 서비스에서는 서버에서 가격과 합계를 다시 계산해야 합니다.
