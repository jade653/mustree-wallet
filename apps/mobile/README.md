# apps/mobile — Mustree Wallet 모바일 앱

여기에 React Native 앱을 만들어 주세요. 지갑 기능은 이미 `packages/wallet-core`에 있고, 앱은 **화면만** 만들면 됩니다. 직관적이고 깔끔하게 부탁드립니다.

## 알아 두면 좋은 것: 비수탁 지갑

MetaMask와 같은 방식입니다.

- 이용자의 키(복구 구문 12단어)는 **폰 안에서만** 만들어지고 비밀번호로 암호화해 보관합니다. 회사 서버에는 없습니다.
- 그래서 비밀번호나 12단어를 잃어버리면 **회사도 되찾아 줄 수 없습니다.** 화면 문구에서 이 점을 분명히 알려야 합니다.
- 비밀번호를 잊으면 12단어로 지갑을 다시 불러와야 합니다.

## 시작

1. 저장소 루트에서 `npm install`.
2. 이 폴더에 React Native 프로젝트를 만듭니다. 도구가 빈 폴더를 요구하면 이 README를 잠시 옮겼다가 되돌려 주세요. `package.json`이 생기면 루트 workspaces(`apps/*`)에 자동으로 들어갑니다.
3. 앱 `package.json`에 `"name": "@mustree/mobile"`, 의존성 `"@mustree/wallet-core": "0.0.1"`을 넣고 루트에서 다시 `npm install`.
4. 패키지 버전은 고정이고(`.npmrc`), 나온 지 2주 넘은 안정 버전만 씁니다. `package-lock.json`을 커밋합니다.

`@mustree/wallet-core`는 TypeScript 원본을 그대로 내보냅니다. 번들러(Metro) 설정에서 막히면 지갑 담당에게 말해 주세요.

## 지갑과 대화하는 법

화면은 `WalletClient` 인터페이스 하나만 씁니다. 메서드와 설명: [`packages/wallet-core/src/client.ts`](../../packages/wallet-core/src/client.ts), 데이터 모양: [`types.ts`](../../packages/wallet-core/src/types.ts).

처음에는 가짜 지갑으로 만듭니다. 블록체인·코인 없이 모든 화면이 돌아갑니다.

```ts
import type { WalletClient, Store } from '@mustree/wallet-core';
import { MockWalletClient } from '@mustree/wallet-core/mock';

const store: Store = { get: async (key) => …, set: async (key, value) => … }; // AsyncStorage 등
const client: WalletClient = new MockWalletClient(store);
// 데모 비밀번호: demo1234
// client.dev 로 응답 지연, 불러오기 실패, 보내기 실패, 초기 상태를 바꿔 볼 수 있습니다.
```

나중에 지갑 담당이 이 `client`를 실제 지갑으로 바꿔 끼웁니다. 화면 코드는 바꿀 필요가 없습니다.

import 규칙: `@mustree/wallet-core`와 `@mustree/wallet-core/mock`만 씁니다. `/service`, `/chain`은 화면에서 쓰지 않습니다.

## 만들 화면

Chrome extension에 같은 기능이 다 있습니다. 화면 목록은 [`apps/extension/README.md`](../extension/README.md)의 "화면 목록과 경로", 스크린샷은 [`apps/extension/docs/screens`](../extension/docs/screens)에 있습니다. 흐름 참고용이고 디자인은 자유입니다.

- 시작: 새 지갑 만들기(비밀번호 → 12단어 보여 주기 → 백업 확인), 12단어로 불러오기
- 잠금 해제
- 홈: 계정·네트워크 선택, 잔액, 토큰 목록, 활동(보낸 것·받은 토큰·받은 코인)
- 받기: 내 주소와 QR
- 보내기: 입력 → 확인(수수료 포함) → 결과(대기·성공·실패, 거래 해시)
- 토큰 추가: 컨트랙트 주소 입력 → 체인에서 읽은 정보 확인 → 추가
- 설정: 네트워크, 자동 잠금, 언어, 복구 구문 보기, 로그아웃

지금은 만들지 않는 것: 생체 인증 잠금 해제, dApp(사이트) 연결과 승인 화면, 비밀번호 변경, 법정화폐 시세.

## 꼭 지킬 것

- **12단어 화면:** "종이에 적고, 캡처·사진·메모 앱에 저장하지 마세요" 안내를 넣습니다. 캡처 차단까지는 하지 않아도 됩니다.
- **로그아웃:** 폰에서 지갑이 지워집니다. 12단어를 적어 두었는지 체크받고 비밀번호를 다시 받습니다. "회사도 되찾아 줄 수 없음"을 알립니다.
- **금액은 문자열**("1.25")로 다룹니다. JS 숫자로 바꾸면 소수 오차가 생깁니다.
- **오류는 코드로 옵니다**(`WalletError.code`, 예: `WRONG_PASSWORD`). 화면이 코드를 보고 문구를 고릅니다. 목록: [`errors.ts`](../../packages/wallet-core/src/errors.ts).
- 비밀번호·12단어를 저장하거나 로그·분석 도구·서버로 보내지 않습니다.
- `WalletClient`에서 바꾸거나 더하고 싶은 게 있으면 지갑 담당에게 먼저 말해 주세요.

## 폰에서 실행

진짜 지갑은 12단어를 암호화할 때 Web Crypto(`crypto.subtle`)를 씁니다. 폰에는 이게 없어서 `react-native-quick-crypto`(네이티브, MetaMask 모바일도 사용)로 채웁니다([`webCrypto.native.ts`](src/wallet/webCrypto.native.ts)). 네이티브 모듈이라 **Expo Go에는 없고, 이 앱을 직접 빌드한 개발 빌드**에서만 진짜 지갑이 열립니다.

| 실행 | 명령 | 지갑 |
| --- | --- | --- |
| 웹 | `npm run web` | 진짜 (브라우저의 Web Crypto) |
| Android 개발 빌드 | `npm run android` (Android Studio·SDK 필요) | 진짜 |
| iOS 개발 빌드 | `npm run ios` (Mac·Xcode 필요) | 진짜 |
| 개발 빌드 설치 후 | `npm start` → 폰의 개발 빌드 앱으로 연결 | 진짜 |
| Expo Go | `npm run start:go` | 데모 (demo1234) |

- 개발 빌드는 네이티브 패키지를 더하거나 바꿀 때만 다시 빌드합니다. 화면 코드는 `npm start`로 바로 반영됩니다.
- `android/`, `ios/` 폴더는 빌드할 때 만들어지는 것이라 커밋하지 않습니다.
- 앱 ID는 `kr.mustree.wallet`(Android `package`, iOS `bundleIdentifier`)입니다. 스토어에 올린 뒤에는 바꿀 수 없으니, 다른 ID를 쓰려면 그 전에 [`app.json`](app.json)에서 바꿉니다.
