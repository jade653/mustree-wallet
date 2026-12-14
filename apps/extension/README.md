# Mustree Wallet — Chrome extension (지갑 로직 확인용)

EVM 체인용 비수탁 지갑 크롬 extension(MV3)입니다. 이제 실제 서비스 UI는 모바일 앱(`apps/mobile`)으로 만들고, 이 extension은 **`packages/wallet-core`의 지갑 로직을 직접 눌러 보며 확인하는 용도**입니다. background 서비스 워커가 `@mustree/wallet-core/service`의 `WalletService`를 돌리고, 화면은 메시지로 그것을 부릅니다.

- 지갑 생성(12단어 복구 구문)·불러오기, 비밀번호 암호화 보관, 잠금·자동 잠금
- 잔액 조회(코인 + 기본 등록 또는 직접 추가한 ERC-20), 컨트랙트 주소로 토큰 추가·목록에서 빼기, 코인·토큰 보내기(수수료 확인 → 서명 → 상태 추적)
- 지갑 로직은 모두 `packages/wallet-core`에 있습니다. 이 폴더에는 화면과 extension 연결 코드만 있습니다

> 기본 네트워크는 회사 메인넷 **Mustree**(체인 ID 7601, MST, `https://block.mustree.kr`)이고, Sepolia와 로컬 체인도 들어 있습니다.
> 키 보관과 background 전체가 보안 검토를 받기 전에는 잃어도 되는 소액만 넣으세요.
> dApp 연결(provider 주입)과 사이트 서명 요청, 받은 코인(MST) 내역, 법정화폐 시세는 아직 없습니다. 받은 토큰 내역은 있습니다.

## 실행 방법

```bash
npm install          # 저장소 루트에서 한 번 (workspaces: wallet-core와 extension을 함께 설치)
npm run build        # 루트에서. 또는 이 폴더에서 npm run build
```

크롬에서 `chrome://extensions` → 개발자 모드 켜기 → **압축해제된 확장 프로그램을 로드합니다** → `apps/extension/.output/chrome-mv3` 폴더를 고릅니다.
설치하면 온보딩 탭이 자동으로 열립니다. 새 지갑을 만들거나 복구 구문을 불러온 뒤, 툴바 아이콘으로 팝업을 엽니다.
코드를 고친 뒤에는 다시 빌드하고 확장 프로그램 카드의 새로고침 버튼을 누르세요.

### 로컬 체인에서 써 보기 (테스트 코인 없이 바로)

```bash
npm run devchain -- <팝업의 받기 화면에 보이는 내 주소>   # 저장소 루트에서
```

127.0.0.1:8545에 로컬 체인을 띄우고 내 주소로 10 ETH와 500 TST를 보냅니다. 팝업에서 네트워크를 **Local chain (8545)** 으로 바꾸면 잔액이 보이고, 아무 주소로나 보내 볼 수 있습니다. Ctrl+C로 끄면 체인 내용이 모두 사라집니다. 그 체인에서 보낸 기록은 확장에 "대기 중"으로 남았다가 10분 뒤 "네트워크에서 사라짐"으로 바뀝니다.

### Sepolia에서 써 보기

Sepolia faucet에서 테스트 ETH를 받아 내 주소로 보내면 됩니다. 테스트 USDC는 Circle faucet(faucet.circle.com)에서 받을 수 있습니다. 기본 RPC는 공개 노드(publicnode)라 느리거나 끊길 수 있습니다.

### 데모 모드 (가짜 데이터)

`npm run build:demo`로 빌드하면 예전처럼 `MockWalletClient`의 가짜 데이터로 동작합니다(잠금 해제 비밀번호 `demo1234`, 개발 도구 `popup.html#/dev`). 실제 지갑 빌드에서는 개발 도구가 보이지 않습니다.

| 명령 | 하는 일 |
| --- | --- |
| `npm run dev` | WXT 개발 서버 (자동 새로고침) |
| `npm run build` | 실제 지갑 빌드 → `.output/chrome-mv3` |
| `npm run build:demo` | 가짜 데이터(mock) 빌드 |
| `npm run typecheck` | TypeScript 타입 검사 |
| `npm run lint` | ESLint (보안 규칙 포함, 아래 참고) |
| `npm test` | `packages/wallet-core` 테스트 (로컬 체인을 띄워 실제 전송) |
| `npm run check:network` | UI 페이지가 외부 요청을 못 하는지 검사 (빌드 후 실행). RPC는 background만 |
| `npm run check` | typecheck, lint, build, check:network를 차례로 실행 |
| `npm run screens` | 데모 빌드를 Chromium에 올려 모든 화면을 클릭으로 돌고 `docs/screens/`에 스크린샷 저장 |

`npm run screens`는 Playwright와 Chromium이 따로 설치되어 있어야 합니다(프로젝트 의존성에는 일부러 넣지 않았습니다).

## 지갑 본체 (background)

| 파일 | 내용 |
| --- | --- |
| `src/entrypoints/background.ts` | 서비스 워커. extension 자기 페이지에서 온 메시지만 받아 지갑에 넘김. 저장소로 `chrome.storage.local/session`을 연결 |
| `packages/wallet-core/src/service/service.ts` | `WalletService` — `WalletClient` 인터페이스를 실제로 구현 |
| `packages/wallet-core/src/service/vault.ts` | 복구 구문 암호화(PBKDF2-SHA256 60만 회 + AES-256-GCM, Web Crypto) |
| `packages/wallet-core/src/service/networks.ts` | 기본 네트워크(Mustree, Sepolia, 로컬 체인)와 네트워크별 토큰 목록 |
| `packages/wallet-core/src/messages.ts` | UI ↔ background 메시지 형식. 화면 쪽 `WalletClient`는 메서드마다 메시지 하나 |

**키 보관 방식**
- 새 지갑은 `@scure/bip39`로 12단어(128비트) 복구 구문을 만들고, 계정은 표준 경로 `m/44'/60'/0'/0/0`으로 만듭니다. MetaMask 등 다른 지갑에 같은 구문을 넣으면 같은 주소가 나옵니다.
- 디스크(`storage.local`)에는 **비밀번호로 암호화한 구문만** 저장합니다. 비밀번호 자체는 어디에도 저장하지 않습니다. 비밀번호가 틀리면 AES-GCM 복호화가 실패하는 것으로 알아냅니다.
- 잠금 해제 중에는 비밀번호에서 만든 AES 키를 `storage.session`(메모리 전용, 브라우저를 닫으면 사라짐, 확장 페이지만 접근)에 둡니다. 서비스 워커가 쉬었다 다시 떠도 다시 묻지 않기 위해서입니다. 잠금·자동 잠금(마지막 사용 후 설정 시간)·브라우저 종료 때 지웁니다.
- 구문은 서명할 때와 "복구 구문 보기"(비밀번호 재입력) 때만 복호화하고, 서명용 지갑은 전송 한 번마다 만들고 버립니다.
- 새 지갑 만들기 중(백업 확인 전)의 구문은 `storage.session`에만 있고, 확인이 끝나야 디스크에 암호화본이 저장됩니다.
- 지갑이 이미 있으면 새로 만들기·불러오기를 거부합니다(덮어쓰면 키를 잃기 때문). 지갑을 지우려면 확장 프로그램을 삭제하세요.

**네트워크 경계**
- MV3는 모든 확장 페이지에 CSP가 하나라서 `connect-src https: http://127.0.0.1:8545`로 열었습니다(사용자가 HTTPS 네트워크를 추가할 수 있으므로).
- 대신 UI 페이지는 여전히 요청하지 않습니다. lint가 소스에서 네트워크 API를 막고, `check:network`가 빌드된 UI 파일(팝업·온보딩)에 네트워크 코드와 실제 호스트가 없는지 검사합니다. viem은 `background.js`에만 들어갑니다.
- `host_permissions`, 콘텐츠 스크립트, `externally_connectable`이 없어서 웹사이트는 background에 메시지를 보낼 수 없습니다. RPC 노드는 CORS를 허용하는 노드여야 합니다(publicnode, hardhat 모두 허용).

## 폴더 구조

```
src/                       (지갑 로직은 없음: WalletClient·타입·mock은 @mustree/wallet-core에서 import)
├─ entrypoints/            WXT 진입점
│  ├─ popup/               팝업 (360×600) — PopupApp.tsx에 라우트 표
│  ├─ onboarding/          전체 탭 온보딩 — OnboardingApp.tsx
│  └─ background.ts        ★ 지갑 서비스 워커 (메시지 수신, 저장소 연결)
├─ app/AppProviders.tsx    ★ 구성 루트: 실제 지갑(메시지) 또는 mock(데모 빌드)을 고름
├─ wallet/context.tsx      useWalletClient(), useDevControls()
├─ platform/               ★ UI에서 chrome.* / browser.* 를 쓰는 유일한 곳 (탭 열기, 창 닫기, 복사, 설정 저장소, background로 메시지)
├─ i18n/                   ko.ts(기준), en.ts(같은 모양이어야 타입 검사 통과), provider
├─ router/                 작은 hash 라우터
├─ components/
│  ├─ ui/                  shadcn/ui 방식 기본 부품 (button, dialog, input, badge …)
│  ├─ review/              승인 화면 섹션과 거부/승인 버튼(DecisionBar)
│  └─ …                    공통 상태(로딩/빈 목록/오류), 주소 표시, QR, 복구 구문 그리드
├─ screens/                onboarding / popup / approval / settings / dev
└─ styles/globals.css      Tailwind v4 + 테마 토큰
public/                    아이콘, _locales(확장 프로그램 이름·설명 ko/en)
scripts/                   check-no-network.mjs, capture-screens.cjs
docs/screens/              스크린샷 (ko 전체, en 일부)
```

## WalletClient 인터페이스

`packages/wallet-core/src/client.ts`(`@mustree/wallet-core`). 화면은 이 인터페이스만 씁니다. 모든 메서드는 `Promise`를 돌려줍니다.

| 묶음 | 메서드 |
| --- | --- |
| 상태·잠금 | `getStatus()`, `unlock(password)`, `lock()`, `resetWallet(password)` (로그아웃: 이 기기에서 지갑 지움) |
| 온보딩 | `createWallet({password})` → 표시할 단어, `getBackupChallenge(draftId)`, `verifyBackup(draftId, answers)`, `completeWalletCreation(draftId)`, `importWallet({words, password})` |
| 계정·네트워크 | `getAccounts()` → `{accounts, selected}`, `selectAccount(id)`, `addAccount()` (복구 구문의 다음 계정, 메타마스크와 같은 순서), `discoverAccounts()` → `{added, complete}` (불러온 뒤 쓰던 계정 찾기), `getNetworks()` → `{networks, selected}`, `selectNetwork(chainId)`, `addNetwork(input)`, `removeNetwork(chainId)` |
| 자산 | `getPortfolio(accountId, chainId)`, `getActivity(accountId, chainId)` → `{items, receivedUnavailable}` (보낸 것 + 받은 토큰 + 인덱서가 있는 체인에서 받은 코인), `lookupToken(accountId, chainId, contract)`, `addToken(chainId, contract)`, `getCustomTokens(chainId)`, `removeToken(chainId, contract)` |
| 보내기 | `reviewSend(draft)` → `TransactionReview`, `submitSend(draft)` → `{txId, hash}`, `getTransactionStatus(txId)` → `{state, hash}` |
| dApp 요청 | `getPendingRequests()` (오래된 순), `resolveRequest(id, decision)` |
| 연결 사이트 | `getConnectedSites()`, `disconnectSite(origin)` |
| 설정 | `getSettings()`, `updateSettings(patch)`, `revealRecoveryPhrase(password)` |

설계 원칙
- **해석은 클라이언트 쪽, 화면은 표시만.** 거래를 디코딩하고 "하려는 일·자산 변화·권한·상대·경고"를 만드는 일은 클라이언트(다음 단계에서는 백그라운드)가 하고, 화면은 `TransactionReview`를 받아 그립니다. 거래 승인 화면에 노드나 디코더 코드가 들어가지 않습니다.
- **문구는 화면이 만듭니다.** 클라이언트는 코드(`WarningCode`, `ActionSummary.type`, `WalletErrorCode`)만 돌려주고, 화면이 현재 언어로 바꿉니다. 그래서 언어를 바꿔도 다시 요청할 필요가 없습니다.
- **오류에는 입력값이 들어가지 않습니다.** `WalletError`는 코드와 개발용 메시지만 가집니다.
- Permit 같은 서명은 `type: 'permit'` 요청으로 오고, 거래와 같은 `TransactionReview`를 담고 있어서 "토큰 승인"으로 그려집니다.

## 다음 단계

1. **dApp 연결** — 콘텐츠 스크립트로 provider를 주입하고, 사이트 요청을 background의 요청 큐(`getPendingRequests`)에 넣어 별도 팝업 창의 `/approval` 화면을 엽니다. 추가하면 `check-no-network`의 manifest 검사(`content_scripts` 금지)를 함께 고쳐야 합니다.
2. **받은 코인 내역** — 인덱서(`packages/indexer`)는 만들었습니다. Mustree 인덱서를 https로 배포하고 `packages/wallet-core/src/service/networks.ts`의 `KNOWN_INDEXERS`에 주소를 넣으면 받은 MST도 활동에 나옵니다. CSP `connect-src https:`가 이미 허용하므로 extension 쪽 변경은 없습니다.
3. **시세** — 법정화폐 가격이 없어 테스트넷이 아닌 네트워크의 총액은 $0.00으로 나옵니다.
4. **계정 추가** — 지금은 구문 하나에 계정 하나(인덱스 0)입니다. `WalletClient`에 계정 추가 메서드를 넣고 다음 인덱스로 만들면 됩니다.
5. **출시 전** — mock 폴더와 `/dev` 라우트를 실제 빌드에서 빼고, 키 보관과 background를 보안 검토합니다.

## 화면 목록과 경로

| 화면 | 위치 |
| --- | --- |
| 온보딩 시작 | `onboarding.html#/` |
| 새 지갑: 비밀번호 → 복구 구문 → 백업 확인 → 완료 | `onboarding.html#/create` (단계는 화면 안에서 이동, 구문이 URL에 남지 않음) |
| 불러오기: 복구 구문 → 비밀번호 → 완료 | `onboarding.html#/import` |
| 지갑 없음 안내 | `popup.html#/welcome` |
| 잠금 해제 | `#/unlock` |
| 홈 (계정 전환, 네트워크 전환, 잔액, 토큰, 활동) | `#/home` |
| 받기 (주소, QR) | `#/receive` |
| 토큰 추가: 컨트랙트 주소 → 체인에서 읽은 심볼·자릿수·잔액 확인 → 추가, 추가한 토큰 빼기 | `#/tokens/add` |
| 보내기: 입력 → 수수료 포함 확인 → 결과(대기·성공·실패, 거래 해시) | `#/send`, `#/send/result/:txId` |
| dApp 요청 (연결 / 거래 / Permit / 메시지 / EIP-712 / 체인 추가·전환) | `#/approval` |
| 설정, 연결된 사이트, 네트워크, 네트워크 추가, 자동 잠금, 언어, 복구 구문 보기 | `#/settings…` |
| 로그아웃 (복구 구문 보관 확인 + 비밀번호) | `#/settings/logout` |
| 개발 도구 | `#/dev` |

공통 상태(로딩·빈 목록·오류)는 `/dev`에서 "응답 지연 3000ms", "자산 불러오기 실패시키기"를 켜거나 계정 3(빈 계정), Sepolia(빈 네트워크)로 바꿔 볼 수 있습니다.

## 거래 승인 화면

위에서부터 **① 요청한 사이트 ② 하려는 일 ③ 예상 자산 변화(+주는 권한) ④ 상대 주소 ⑤ 수수료 ⑥ 경고 ⑦ 거부/승인** 순서입니다 (`src/components/review/transaction-review.tsx`). 계정과 네트워크는 머리글 부제목에 있습니다.

- 승인 버튼에 기본 포커스가 없고, 폼이 아니라서 Enter로 승인되지 않습니다.
- 경고가 하나라도 있으면 버튼 문구가 "경고 확인 후 승인"으로 바뀌고, 누르면 경고 목록과 체크박스가 있는 확인 창이 뜹니다. 확인 창의 첫 포커스는 "돌아가기"입니다.
- Permit은 "토큰 승인 (서명 요청)" 제목으로 토큰·한도·상대·만료일을 보여 주고, "수수료 없는 서명이지만 승인과 같다"는 경고를 붙입니다.
- 해석하지 못한 요청은 하려는 일과 자산 변화를 빨간 "내용을 확인할 수 없음 / 예상할 수 없음"으로 표시하고 원본 데이터를 펼쳐 볼 수 있게 합니다.
- 요청이 여러 개면 하나씩, "요청 3개 중 1번째"로 보여 주고 "모두 거부"를 둡니다.
- 사이트 주소는 줄이지(…) 않고 줄바꿈해서 전부 보여 줍니다. 상대 주소도 4글자씩 나눠 전체를 보여 줍니다.

## 보안 규칙을 어떻게 지켰는지

- **키 보관**: 위 "지갑 본체" 참고. 디스크에는 암호화한 구문, 주소, 선택 계정·네트워크, 추가한 네트워크, 설정, 보낸 거래 기록만 있습니다. background 테스트가 생성 후 저장소에 구문(연속한 두 단어라도)과 비밀번호가 없는지 확인합니다.
- **데모 빌드의 가짜 복구 구문**: `demo sample phrase only never store real funds with these fake words`. BIP-39 단어 목록에 없는 단어("demo", "phrase" 등)가 섞여 있어 실제 지갑으로 불러올 수 없습니다. 보여 주는 곳마다 "데모 데이터" 표시가 있습니다.
- **mock은 입력값을 저장하지 않음**: mock은 비밀번호·복구 구문의 형식만 보고 버립니다.
- **복구 구문 입력 칸**: 단어마다 칸을 나누고, 기본으로 `type="password"`(세션 복원에 저장되지 않음), `autocomplete/autocorrect/autocapitalize="off"`, `spellcheck=false`, 비밀번호 관리자 무시 속성을 붙였습니다. 붙여 넣으면 칸에 나눠 채웁니다. 입력값은 컴포넌트 상태에만 있고 URL에 들어가지 않습니다.
- **lint로 강제**(`eslint.config.js`): 모든 코드에서 `console.*`, `localStorage`/`sessionStorage`/`indexedDB`, `fetch`/`XMLHttpRequest`/`WebSocket`/`EventSource`/`sendBeacon` 금지. `src/platform`과 `background.ts` 밖에서는 `chrome`/`browser` 사용과 `wxt/browser` import 금지.
- **UI는 외부 요청 없음**: 빌드 CSP의 `img-src 'self' data:`, `font-src 'self'`로 원격 이미지·폰트를 막습니다. `connect-src`는 background의 RPC 때문에 HTTPS와 로컬 체인만 엽니다(위 "네트워크 경계"). 폰트는 시스템 폰트, 아이콘은 번들된 lucide, 토큰·사이트 아이콘은 글자 아바타(원격 이미지 없음). `npm run check:network`가 소스·빌드된 UI 파일·manifest를 검사합니다. UI 빌드에 남는 URL 문자열은 SVG 네임스페이스(w3.org), React 오류 안내 링크(react.dev), Tailwind 라이선스 주석뿐이며 요청되지 않습니다.
- **소스의 URL**은 예약된 이름(`*.example`, `example.com/org/net`)만 씁니다. RPC·익스플로러 주소는 `packages/wallet-core/src/service/networks.ts`에만 있고, 빌드에서는 `background.js`에만 들어갑니다.

## 추가한 패키지와 이유

| 패키지 | 이유 |
| --- | --- |
| `wxt`, `@wxt-dev/module-react` | 요청한 확장 프로그램 프레임워크와 React 연동 |
| `react`, `react-dom` | 요청한 UI 라이브러리 |
| `tailwindcss`, `@tailwindcss/vite` | 요청한 스타일 도구 (v4, Vite 플러그인) |
| `@radix-ui/react-dialog` | 다이얼로그(계정·네트워크 선택, 경고 재확인)의 포커스 가두기·접근성 |
| `@radix-ui/react-slot` | shadcn/ui Button의 `asChild` |
| `class-variance-authority`, `clsx`, `tailwind-merge` | shadcn/ui 방식 부품의 변형 클래스와 클래스 병합 |
| `lucide-react` | 아이콘을 번들에 포함 (외부 요청 없음) |
| `uqr` | 받기 화면 QR 코드를 로컬에서 생성 (의존성 없음, MIT) |
| `@mustree/wallet-core` | 지갑 로직 (workspace 패키지). viem·@scure/bip39는 그쪽 의존성 |
| `typescript` | 타입 검사. typescript-eslint가 아직 TS 7을 지원하지 않아 6.0.3 사용 |
| `eslint`, `@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`, `globals` | 린트와 위 보안 규칙 강제 |

라우터·i18n·체크박스·라벨은 패키지 없이 직접 작게 만들었습니다. 버전은 모두 고정(`.npmrc`의 `save-exact=true`)이고 `package-lock.json`을 커밋했습니다. 공급망 위험을 줄이려고 **2026-11-11 이전(2주 이상 지난) 안정 버전**만 골랐습니다.

## 가정

- **잠금 해제**: 실제 빌드는 온보딩에서 정한 비밀번호(8자 이상)로 풉니다. 지갑을 만들거나 불러오면 바로 잠금이 풀린 상태가 되고, 자동 잠금 시간(기본 15분) 동안 쓰지 않으면 잠깁니다. 데모 빌드는 `demo1234`로 고정이고 팝업을 열 때마다 잠깁니다.
- **보내기 확인 화면의 수수료는 최대값**입니다(가스 한도 × 최대 가스 가격). 실제로 나가는 수수료는 보통 더 적습니다.
- **대기 중인 dApp 요청**: 실제 빌드에서는 늘 비어 있습니다(provider 없음). 데모 빌드에서는 메모리에만 있어 팝업을 닫으면 사라집니다.
- 비수탁 지갑의 기본 동작을 따라, 설치 직후에는 "지갑 없음" 상태로 시작하고 온보딩 탭이 열립니다.
- 언어 기본값은 브라우저 언어(한국어면 ko, 아니면 en). 팝업과 온보딩 탭은 따로 떠 있는 페이지라서, 한쪽에서 언어를 바꾸면 다른 쪽은 새로고침해야 바뀝니다.
- 화면은 주소를 `0x`+40자리 16진수 형식만 보고, background(wallet-core)가 EIP-55 체크섬과 0 주소를 다시 검사합니다.
- 금액 계산과 검증은 background가 bigint로 합니다. 화면 표시는 아직 `Number`로 소수 6자리까지 반올림하므로 아주 큰 값이나 긴 소수는 표시만 근사치입니다.
- 체인 추가 요청은 경고 대신 "RPC 주소를 확인하세요" 안내로 표시했습니다(거래 승인의 재확인 규칙은 거래·서명에만 적용).
- 일반 전송에서 처음 보는 주소는 경고가 아니라 상대 주소 섹션의 "처음 보는 주소" 배지로 표시합니다(경고가 너무 많으면 사람들이 경고를 무시하게 되기 때문).
- 디자인: 색은 자체 청록색, 라이트·다크(시스템 설정 따름) 지원, 다른 지갑의 이름·로고·색은 쓰지 않았습니다.
- 메시지 서명·EIP-712 화면도 거래 승인과 같은 순서(사이트 → 하려는 일 → 자산 영향 → 계정 → 내용 → 경고 → 버튼)를 따릅니다.

## 스크린샷

`docs/screens/ko/`에 59장(전체 화면, 승인 화면은 전체 길이), `docs/screens/en/`에 영어 일부가 있습니다. `npm run screens`로 다시 만들 수 있습니다.
