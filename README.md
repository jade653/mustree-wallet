# Demo Wallet — EVM 지갑 확장 프로그램 UI 껍데기

EVM 체인용 비수탁 지갑 크롬 확장 프로그램(MV3)의 **첫 단계**입니다.
실제 지갑 로직 없이 화면과 화면 사이 이동만 있고, 데이터는 모두 `MockWalletClient`가 돌려주는 가짜 값입니다.

> 키 보관, 서명, 노드(RPC) 통신, dApp 연결(provider 주입)은 **들어 있지 않습니다.**
> 암호·지갑 라이브러리(viem, ethers, bip39 등)도 설치하지 않았습니다.

## 실행 방법

```bash
npm install
npm run build
```

크롬에서 `chrome://extensions` → 개발자 모드 켜기 → **압축해제된 확장 프로그램을 로드합니다** → `.output/chrome-mv3` 폴더를 고릅니다.
설치하면 온보딩 탭이 자동으로 열립니다. 툴바의 Demo Wallet 아이콘을 누르면 팝업이 열립니다.

- 잠금 해제 비밀번호(데모): `demo1234`
- 개발 도구: 팝업의 잠금 화면 아래 "개발 도구" 링크, 또는 설정 → 개발 도구 (`popup.html#/dev`)

| 명령 | 하는 일 |
| --- | --- |
| `npm run dev` | WXT 개발 서버 (자동 새로고침) |
| `npm run build` | 프로덕션 빌드 → `.output/chrome-mv3` |
| `npm run typecheck` | TypeScript 타입 검사 |
| `npm run lint` | ESLint (보안 규칙 포함, 아래 참고) |
| `npm run check:network` | 소스와 빌드 결과에 외부 요청이 없는지 검사 (빌드 후 실행) |
| `npm run check` | 위 네 가지를 차례로 실행 |
| `npm run screens` | 빌드된 확장 프로그램을 Chromium에 올려 모든 화면을 클릭으로 돌고 `docs/screens/`에 스크린샷 저장. 콘솔 오류가 있거나 영어 모드에 한국어가 남아 있으면 실패 |

`npm run screens`는 Playwright와 Chromium이 따로 설치되어 있어야 합니다(프로젝트 의존성에는 일부러 넣지 않았습니다).

## 폴더 구조

```
src/
├─ entrypoints/            WXT 진입점
│  ├─ popup/               팝업 (360×600) — PopupApp.tsx에 라우트 표
│  ├─ onboarding/          전체 탭 온보딩 — OnboardingApp.tsx
│  └─ background.ts        설치 시 온보딩 탭 열기만 함 (다음 단계의 지갑 본체 자리)
├─ app/AppProviders.tsx    ★ 구성 루트: 어떤 WalletClient를 쓸지 여기서 정함
├─ wallet/
│  ├─ client.ts            ★ WalletClient 인터페이스
│  ├─ types.ts             화면과 클라이언트가 주고받는 데이터 모양
│  ├─ errors.ts            WalletError (코드만, 입력값 없음)
│  ├─ context.tsx          useWalletClient(), useDevControls()
│  └─ mock/                MockWalletClient, 가짜 데이터, mock dApp 요청, 개발 도구 인터페이스
├─ platform/               ★ chrome.* / browser.* 를 쓰는 유일한 곳 (탭 열기, 창 닫기, 복사, 설정 저장소)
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

`src/wallet/client.ts`. 화면은 이 인터페이스만 씁니다. 모든 메서드는 `Promise`를 돌려줍니다.

| 묶음 | 메서드 |
| --- | --- |
| 상태·잠금 | `getStatus()`, `unlock(password)`, `lock()` |
| 온보딩 | `createWallet({password})` → 표시할 단어, `getBackupChallenge(draftId)`, `verifyBackup(draftId, answers)`, `completeWalletCreation(draftId)`, `importWallet({words, password})` |
| 계정·네트워크 | `getAccounts()` → `{accounts, selected}`, `selectAccount(id)`, `getNetworks()` → `{networks, selected}`, `selectNetwork(chainId)`, `addNetwork(input)`, `removeNetwork(chainId)` |
| 자산 | `getPortfolio(accountId, chainId)`, `getActivity(accountId, chainId)` |
| 보내기 | `reviewSend(draft)` → `TransactionReview`, `submitSend(draft)` → `{txId}`, `getTransactionStatus(txId)` |
| dApp 요청 | `getPendingRequests()` (오래된 순), `resolveRequest(id, decision)` |
| 연결 사이트 | `getConnectedSites()`, `disconnectSite(origin)` |
| 설정 | `getSettings()`, `updateSettings(patch)`, `revealRecoveryPhrase(password)` |

설계 원칙
- **해석은 클라이언트 쪽, 화면은 표시만.** 거래를 디코딩하고 "하려는 일·자산 변화·권한·상대·경고"를 만드는 일은 클라이언트(다음 단계에서는 백그라운드)가 하고, 화면은 `TransactionReview`를 받아 그립니다. 거래 승인 화면에 노드나 디코더 코드가 들어가지 않습니다.
- **문구는 화면이 만듭니다.** 클라이언트는 코드(`WarningCode`, `ActionSummary.type`, `WalletErrorCode`)만 돌려주고, 화면이 현재 언어로 바꿉니다. 그래서 언어를 바꿔도 다시 요청할 필요가 없습니다.
- **오류에는 입력값이 들어가지 않습니다.** `WalletError`는 코드와 개발용 메시지만 가집니다.
- Permit 같은 서명은 `type: 'permit'` 요청으로 오고, 거래와 같은 `TransactionReview`를 담고 있어서 "토큰 승인"으로 그려집니다.

## 다음 단계에서 바꿔 끼울 지점

1. **`src/app/AppProviders.tsx`** — `new MockWalletClient(...)`를 백그라운드와 메시지를 주고받는 클라이언트(예: `BackgroundWalletClient`)로 바꾸고 `dev={null}`을 넘깁니다. 화면 코드는 바꿀 필요가 없습니다.
2. **`src/platform/`** — 메시지 전송(`runtime.sendMessage`/포트)을 여기에 추가합니다. 화면에서 `chrome.*`를 직접 부르지 않는 규칙은 lint가 막습니다.
3. **`src/entrypoints/background.ts`** — 지갑 본체(볼트 암호화, 서명, RPC, 요청 큐, 거래 해석)를 둡니다.
4. **`wxt.config.ts`의 CSP** — 지금은 `connect-src 'none'`이라 확장 페이지 전체가 어떤 요청도 못 보냅니다. 백그라운드가 RPC를 부르게 되면 그 주소만 열어 주고, UI 페이지는 계속 막아 두는 구성을 검토하세요.
5. **dApp 요청 창** — 지금은 팝업 안의 `/approval` 화면입니다. 실제로는 사이트가 요청할 때 백그라운드가 별도 팝업 창으로 이 화면을 엽니다.
6. **`/dev` 화면과 `src/wallet/mock/`** — 실제 클라이언트로 바꾸면 `useDevControls()`가 `null`이 되어 개발 도구 링크가 사라집니다. 출시 빌드에서는 라우트와 mock 폴더를 빼면 됩니다.
7. 콘텐츠 스크립트 / provider 주입 — 이번 단계에는 없습니다. 추가하면 `check-no-network`의 manifest 검사(`content_scripts` 금지)를 함께 고쳐야 합니다.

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
| 보내기: 입력 → 수수료 포함 확인 → 결과(대기·성공·실패) | `#/send`, `#/send/result/:txId` |
| dApp 요청 (연결 / 거래 / Permit / 메시지 / EIP-712 / 체인 추가·전환) | `#/approval` |
| 설정, 연결된 사이트, 네트워크, 네트워크 추가, 자동 잠금, 언어, 복구 구문 보기 | `#/settings…` |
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

- **가짜 복구 구문**: `demo sample phrase only never store real funds with these fake words`. BIP-39 단어 목록에 없는 단어("demo", "phrase" 등)가 섞여 있어 실제 지갑으로 불러올 수 없습니다. 보여 주는 곳마다 "데모 데이터" 표시가 있습니다.
- **입력값을 저장하지 않음**: mock은 비밀번호·복구 구문의 형식만 보고 버립니다. 설정 저장소(`browser.storage.local`)에는 언어, 자동 잠금, 선택 계정/네트워크, 직접 추가한 네트워크, 연결 사이트만 저장합니다.
- **복구 구문 입력 칸**: 단어마다 칸을 나누고, 기본으로 `type="password"`(세션 복원에 저장되지 않음), `autocomplete/autocorrect/autocapitalize="off"`, `spellcheck=false`, 비밀번호 관리자 무시 속성을 붙였습니다. 붙여 넣으면 칸에 나눠 채웁니다. 입력값은 컴포넌트 상태에만 있고 URL에 들어가지 않습니다.
- **lint로 강제**(`eslint.config.js`): 모든 코드에서 `console.*`, `localStorage`/`sessionStorage`/`indexedDB`, `fetch`/`XMLHttpRequest`/`WebSocket`/`EventSource`/`sendBeacon` 금지. `src/platform`과 `background.ts` 밖에서는 `chrome`/`browser` 사용과 `wxt/browser` import 금지.
- **외부 요청 없음**: 빌드 CSP에 `connect-src 'none'`, `img-src 'self' data:`, `font-src 'self'`를 넣어 브라우저가 직접 막습니다. 폰트는 시스템 폰트, 아이콘은 번들된 lucide, 토큰·사이트 아이콘은 글자 아바타(원격 이미지 없음). `npm run check:network`가 소스·빌드·manifest를 검사합니다. 빌드에 남는 URL 문자열은 SVG 네임스페이스(w3.org), React 오류 안내 링크(react.dev), Tailwind 라이선스 주석뿐이며 요청되지 않습니다.
- **mock 데이터의 URL**은 모두 예약된 이름(`*.example`, `example.com/org/net`)만 씁니다.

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
| `typescript` | 타입 검사. typescript-eslint가 아직 TS 7을 지원하지 않아 6.0.3 사용 |
| `eslint`, `@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`, `globals` | 린트와 위 보안 규칙 강제 |

라우터·i18n·체크박스·라벨은 패키지 없이 직접 작게 만들었습니다. 버전은 모두 고정(`.npmrc`의 `save-exact=true`)이고 `package-lock.json`을 커밋했습니다. 공급망 위험을 줄이려고 **2026-11-11 이전(2주 이상 지난) 안정 버전**만 골랐습니다.

## 가정

- **잠금 해제 비밀번호는 `demo1234`로 고정**입니다. 온보딩에서 정한 비밀번호는 저장하지 않기 때문입니다. 화면에 데모 힌트로 표시됩니다.
- **잠금 상태는 팝업을 열 때마다 초기화**됩니다(mock은 팝업 안에서만 살아 있음). 실제 지갑에서는 백그라운드가 자동 잠금 시간까지 잠금 해제 상태를 유지합니다. 자동 잠금은 값만 저장합니다.
- **대기 중인 dApp 요청은 메모리에만** 있어 팝업을 닫으면 사라집니다. `/dev`에서 다시 띄우면 됩니다.
- 비수탁 지갑의 기본 동작을 따라, 설치 직후에는 "지갑 없음" 상태로 시작하고 온보딩 탭이 열립니다. `/dev`의 "지갑 있는 상태로 초기화"로 바로 건너뛸 수 있습니다.
- 언어 기본값은 브라우저 언어(한국어면 ko, 아니면 en). 팝업과 온보딩 탭은 따로 떠 있는 페이지라서, 한쪽에서 언어를 바꾸면 다른 쪽은 새로고침해야 바뀝니다.
- 주소 검증은 `0x`+40자리 16진수 형식만 봅니다. 체크섬(EIP-55)은 keccak이 필요해 실제 지갑 단계에서 넣습니다.
- 금액은 mock이 작은 수만 쓰므로 `Number`로 표시합니다. 실제 단계에서는 bigint 단위로 바꿔야 합니다.
- 체인 추가 요청은 경고 대신 "RPC 주소를 확인하세요" 안내로 표시했습니다(거래 승인의 재확인 규칙은 거래·서명에만 적용).
- 일반 전송에서 처음 보는 주소는 경고가 아니라 상대 주소 섹션의 "처음 보는 주소" 배지로 표시합니다(경고가 너무 많으면 사람들이 경고를 무시하게 되기 때문).
- 디자인: 색은 자체 청록색, 라이트·다크(시스템 설정 따름) 지원, 다른 지갑의 이름·로고·색은 쓰지 않았습니다.
- 메시지 서명·EIP-712 화면도 거래 승인과 같은 순서(사이트 → 하려는 일 → 자산 영향 → 계정 → 내용 → 경고 → 버튼)를 따릅니다.

## 스크린샷

`docs/screens/ko/`에 59장(전체 화면, 승인 화면은 전체 길이), `docs/screens/en/`에 영어 일부가 있습니다. `npm run screens`로 다시 만들 수 있습니다.
