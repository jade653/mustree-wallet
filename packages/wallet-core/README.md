# @mustree/wallet-core — 비수탁 EVM 지갑 로직 (UI 없음)

지갑 로직 전부가 이 패키지에 있습니다. 앱(`apps/mobile`)과 extension(`apps/extension`)은 화면만 갖고, 이 패키지를 가져다 씁니다.

| 가져오는 경로 | 내용 | 누가 씀 |
| --- | --- | --- |
| `@mustree/wallet-core` | **화면과 지갑 사이의 약속**: `WalletClient` 인터페이스(`src/client.ts`), 데이터 모양(`src/types.ts`), 오류 코드(`src/errors.ts`), 저장소 모양(`src/store.ts`), 메시지 전달(`src/messages.ts`), 입력 모양 검사 `isAddressShape`·`isAmountShape`(`src/validate.ts`, 입력 중 버튼 켜기용이고 최종 검사는 지갑이 함). 키·네트워크·암호화 코드가 없어 화면 코드에서 써도 안전 | 화면(UI) |
| `@mustree/wallet-core/mock` | `MockWalletClient`: 체인 없이 가짜 데이터로 동작하는 지갑. 화면 개발·테스트용 | 화면(UI) |
| `@mustree/wallet-core/service` | `WalletService`: 실제 지갑. 12단어 생성·불러오기, 비밀번호 암호화 보관(`vault.ts`), 잠금·자동 잠금, 로그아웃(`resetWallet`), 잔액, 토큰 추가, 보내기(거래 해시 돌려줌), 거래 상태, 활동(보낸 것 + 받은 토큰 + 인덱서가 있는 체인에서 받은 코인). 기본 네트워크·토큰·인덱서 목록(`networks.ts`) | 앱의 지갑 쪽, extension background. **화면 코드에서 import 금지** |
| `@mustree/wallet-core/chain` | 체인 접근(`src/chain.ts`): 체인 ID 확인, 주소·수량 검사, 잔액, 수수료 견적, 코인·토큰 전송, 거래 상태 | `WalletService`, CLI |

- 비수탁: 키는 이용자 기기에서만 만들어지고, 비밀번호로 암호화해 `Store`에 저장됩니다. 서버로 보내는 것은 서명된 거래뿐입니다.
- 체인: EVM 전용. 기본 네트워크는 Mustree(7601).
- 실행 의존성: `viem`, `@scure/bip39`. 나머지는 개발·테스트용입니다.
- `WalletService`는 Web Crypto(`crypto.subtle`, `crypto.getRandomValues`)를 씁니다. React Native에서 돌리려면 이를 제공하는 네이티브 모듈과 휴대폰 보안 저장소용 `Store`를 붙여야 합니다(지갑 담당 작업).

## CLI (개인키 하나로 직접 보내기)

`src/cli.ts`는 `WalletService`와 별개인 간단한 명령줄 지갑입니다. 키를 평문 `.env`에 두므로 테스트용으로만 씁니다.

```bash
npm install                     # 저장소 루트에서
cd packages/wallet-core
npm run wallet -- init          # .env 생성 (새 개인키, 기본값은 Sepolia 테스트넷)
npm run wallet -- address
npm run wallet -- balance
npm run wallet -- balance <토큰 주소>
npm run wallet -- send <받는 주소> <수량>                    # 예: send 0xabc... 0.01
npm run wallet -- send-token <토큰 주소> <받는 주소> <수량>   # 예: send-token 0xtok... 0xabc... 25
npm run wallet -- status <거래 해시>
```

수량은 사람이 읽는 단위입니다(코인은 ETH 단위, 토큰은 그 토큰의 decimals 기준). `send`와 `send-token`은 거래가 블록에 들어갈 때까지 기다린 뒤 성공·실패와 수수료를 출력합니다.

`.env`는 git에 올라가지 않습니다. 이 파일의 개인키가 유일한 사본이니 따로 백업하세요. 메인넷에서 쓰려면 `RPC_URL`과 `CHAIN_ID`를 바꿉니다(예: 이더리움 메인넷은 `CHAIN_ID=1`).

## 구조

| 파일 | 내용 |
| --- | --- |
| `src/client.ts`, `types.ts`, `errors.ts`, `store.ts`, `messages.ts`, `validate.ts` | 화면과 지갑 사이의 약속 (`src/index.ts`가 내보냄) |
| `src/service/` | `WalletService`(실제 지갑), `vault.ts`(암호화), `networks.ts`(기본 네트워크·토큰·인덱서), `indexer.ts`(인덱서에서 받은 코인 읽기, 응답을 항목마다 검사) |
| `src/mock/` | `MockWalletClient`와 가짜 데이터, 가짜 dApp 요청, 개발 도구 |
| `src/chain.ts` | 체인 접근. `createWallet()`이 `getBalance`, `getTokenBalance`, `quoteCoin`·`quoteToken`(보내지 않고 검사와 최대 수수료만), `sendCoin`, `sendToken`, `waitForTx`, `checkTx`(기다리지 않고 상태만), `getTokenInfo`, `getIncomingTokenTransfers`(노드 로그에서 받은 토큰 읽기)를 돌려줍니다 |
| `src/cli.ts` | 명령줄 창구. `.env`를 읽어 지갑을 만들고 위 함수를 부릅니다 |
| `test/chain.test.ts` | `chain.ts`를 로컬 체인(hardhat node)에서 실제 전송으로 검증 |
| `test/service.test.ts` | `WalletService`를 로컬 체인에서 검증: 생성·백업 확인, 저장소에 구문·비밀번호 없음, 잠금·자동 잠금, 로그아웃, 보내기, 토큰 추가, 활동(보낸 것·받은 토큰·인덱서의 받은 코인, 인덱서가 틀리게 답하거나 꺼졌을 때), 메시지 계층 |
| `test/local-chain.ts` | 체인 실행과 테스트 토큰 배포 도우미 |
| `scripts/devchain.ts` | extension을 직접 써 볼 때 쓰는 로컬 체인(8545 포트) |

전송 전에 확인하는 것:

- RPC 노드의 체인 ID가 `CHAIN_ID`와 같은지 (다른 네트워크로 잘못 보내는 것을 막음)
- 주소 형식과 EIP-55 체크섬, 영(0) 주소 거부
- 수량 형식과 소수 자릿수, 잔액(코인은 수수료 포함)
- 토큰 주소가 실제로 ERC-20으로 응답하는지 (컨트랙트가 아닌 주소로의 "토큰 전송"은 성공으로 끝나지만 아무것도 옮기지 않음)

`transfer()`가 값을 돌려주지 않는 토큰(USDT 방식)도 보낼 수 있습니다.

받은 내역:

- 토큰: 서버 없이 노드의 `Transfer` 로그(`eth_getLogs`, 받는 사람 = 내 주소)로 읽습니다. 목록에 있는 토큰만 보입니다.
- 코인(MST 등): 그냥 보낸 코인은 로그를 남기지 않아 노드에 물어볼 수 없습니다. 인덱서([`packages/indexer`](../indexer/README.md))가 블록을 전부 읽어 두고, `networks.ts`의 `KNOWN_INDEXERS`에 주소가 있는 체인에서만 활동에 나옵니다. 아직 비어 있습니다(Mustree 인덱서 배포 후 추가).
- 둘 중 하나라도 못 읽으면 `receivedUnavailable: true`가 되고 화면은 안내 문구를 띄웁니다. 보낸 것과 읽은 것은 그대로 나옵니다.

## 테스트

```bash
npm test                 # chain + service 테스트 19개 (로컬 체인을 직접 띄움, 외부 네트워크 불필요)
npm run typecheck
```

`WalletClient`(메서드 이름·인자·돌려주는 모양)를 바꾸면 앱 화면 코드도 바뀌어야 합니다. 바꾸기 전에 앱 담당과 맞추고, `MockWalletClient`도 같이 고칩니다(타입 검사가 빠뜨린 곳을 알려 줍니다).

## extension을 로컬 체인에서 써 보기

```bash
npm run devchain -- <extension에 보이는 내 주소>
```

127.0.0.1:8545에 로컬 체인을 띄우고, 테스트 토큰(TST)을 배포한 뒤 그 주소로 10 ETH와 500 TST를 보냅니다. extension에서 네트워크를 "Local chain (8545)"로 바꾸면 보입니다. Ctrl+C로 끄면 체인의 모든 내용이 사라집니다(다음에 다시 실행하면 처음부터).

## 아직 없는 것 (나중에 붙일 자리)

- **CLI 키 보관 강화**: CLI는 지금도 평문 `.env`입니다(`WalletService`는 비밀번호로 암호화해 보관). `createWallet`은 viem `Account`를 받으므로, 암호화 키 파일이나 AWS KMS 서명기를 `toAccount`로 만들어 넘기면 나머지 코드는 그대로입니다.
- **여러 주소 / 이용자별 지갑**: 지금은 키 하나, 주소 하나입니다.
- **동시 전송**: 논스를 노드의 대기 중 거래 수에서 가져옵니다. 한 번에 하나씩 보내는 CLI에서는 문제없지만, 같은 주소로 동시에 여러 건을 보내는 서버가 되면 논스 직렬화가 필요합니다.
- **막힌 거래 재전송(수수료 올리기), 한도·허용 목록, HTTP API**.
