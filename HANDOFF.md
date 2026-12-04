# 로컬 작업 인수인계

2026-12-04 기준. 이 저장소를 로컬에서 이어서 작업할 때 필요한 것만 적었습니다.

## 준비물

- Node.js 22 이상 (`wallet-core`의 CLI가 `process.loadEnvFile`을 씁니다. 22.23에서 확인)
- npm 10 이상, git
- 인터넷 접속: `npm install`과 RPC 노드 호출에 필요

## 처음 한 번

받기:

```bash
git clone https://github.com/jade653/mustree-wallet.git
```

설치와 확인 (저장소 루트에서):

```bash
npm install
npm test
```

테스트 19개가 통과하면 정상입니다. 테스트는 로컬 체인을 직접 띄우므로 외부 네트워크나 코인이 필요 없습니다.

## 저장소 구성

npm workspaces 모노레포입니다. 루트에서 `npm install` 한 번이면 됩니다.

| 위치 | 내용 | 상태 |
| --- | --- | --- |
| `packages/wallet-core/` | 지갑 로직 전부: `WalletService`(키 생성·암호화 보관·서명·보내기·토큰 추가), 체인 접근, 화면과의 약속(`WalletClient`), mock, CLI | 동작함. 기본 네트워크는 회사 메인넷 Mustree(7601). 보안 검토 전이라 소액만 |
| `apps/extension/` | Chrome extension. 지갑 로직 확인용 화면 | 동작함 |
| `apps/mobile/` | 모바일 앱 자리 (비어 있음) | 앱 담당이 만들 예정 |

각 폴더의 `README.md`에 상세 설명이 있습니다.

## 테스트넷에서 실제로 보내 보기

Mustree 메인넷 전송은 extension으로 확인했습니다(아래 '다음 작업 후보' 1). CLI로 테스트넷에서 직접 보내 보려면:

1. `packages/wallet-core`에서 `npm run wallet -- init` → `.env`가 생기고 주소가 출력됩니다.
2. 그 주소로 Sepolia 테스트 코인을 받습니다(Sepolia faucet 검색).
3. `npm run wallet -- balance`로 입금 확인.
4. `npm run wallet -- send <받는 주소> 0.001`
5. 토큰은 Sepolia에 배포된 테스트 ERC-20 주소로 `send-token`을 실행합니다.

`.env`의 기본 `RPC_URL`은 공개 노드라 느리거나 끊길 수 있습니다. Alchemy·Infura 등에서 받은 URL로 바꾸면 안정적입니다.

## 반드시 지킬 것

- **`.env`는 커밋하지 않습니다.** 루트와 `packages/wallet-core`의 `.gitignore`에 들어 있습니다. 개인키가 평문으로 들어 있고 그것이 유일한 사본입니다.
- **지금 키 보관 방식으로 실제 자금을 넣지 않습니다.** 테스트넷과 잃어도 되는 소액까지만.
- 패키지 버전은 고정입니다(`.npmrc`의 `save-exact=true`). 새 패키지는 나온 지 2주 이상 된 안정 버전을 고릅니다.

## 지금까지 정한 것

- EVM 체인만 지원합니다.
- 우선 회사 운영 지갑(키 하나, 주소 하나)으로 쓰고, 나중에 일반 이용자용으로 넓힙니다.
- AWS는 지금 쓰지 않습니다. 필요해지면 키 보관에 AWS KMS를 붙입니다. `createWallet`이 viem `Account`를 받으므로 서명기만 바꿔 끼우면 됩니다.
- 핵심 기능만 빠르게, 스택을 늘리지 않습니다. 실행 의존성은 `viem`과 `@scure/bip39`(12단어) 둘입니다.

## 다음 작업 후보

1. ~~실제 전송 확인~~ 완료: extension으로 Mustree 메인넷에서 토큰(wMST) 전송 성공 (2026-12-03)
2. CLI 키 보관 강화: 비밀번호로 암호화한 키 파일, 또는 AWS KMS 서명 (`WalletService`는 이미 비밀번호 암호화)
3. ~~UI 연결~~ 완료: HTTP API 대신 extension의 background가 `WalletService`를 직접 씁니다. 키는 서버가 아니라 이용자 기기에 있습니다(비수탁). 모바일 앱도 같은 방식으로 앱 안에서 `WalletService`를 돌립니다. 회사 운영 지갑을 서버에서 돌릴 계획이면 CLI/서버 쪽은 별도로 진행합니다.
4. 서버로 돌릴 때: 주소별 논스 직렬화, 거래 기록 저장, 막힌 거래 재전송, 한도·수신 주소 허용 목록
5. 일반 이용자용 설계: 키를 누가 갖는지(수탁 여부)를 먼저 정합니다. 서버가 이용자 키를 쥐면 수탁형이라 특금법 신고 검토가 필요합니다.
