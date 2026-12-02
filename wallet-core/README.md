# wallet-core — 최소 EVM 지갑 (UI 없음)

코인 전송과 ERC-20 토큰 전송만 하는 지갑 본체입니다. 루트의 확장 프로그램 UI와는 독립된 패키지이고, 지금은 CLI로만 씁니다.

- 체인: EVM 전용. `.env`의 `RPC_URL`과 `CHAIN_ID`로 정합니다.
- 키: `.env`의 `PRIVATE_KEY` 하나(주소 하나). AWS 등 외부 서비스는 쓰지 않습니다.
- 의존성: `viem` 하나. 나머지는 개발·테스트용입니다.

## 사용법

```bash
npm install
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
| `src/wallet.ts` | 지갑 본체. `createWallet()`이 `getBalance`, `getTokenBalance`, `sendCoin`, `sendToken`, `waitForTx`를 돌려줍니다 |
| `src/cli.ts` | 명령줄 창구. `.env`를 읽어 지갑을 만들고 위 함수를 부릅니다 |
| `test/` | 로컬 체인(hardhat node)을 띄워 실제 전송을 검증하는 테스트 |

전송 전에 확인하는 것:

- RPC 노드의 체인 ID가 `CHAIN_ID`와 같은지 (다른 네트워크로 잘못 보내는 것을 막음)
- 주소 형식과 EIP-55 체크섬, 영(0) 주소 거부
- 수량 형식과 소수 자릿수, 잔액(코인은 수수료 포함)
- 토큰 주소가 실제로 ERC-20으로 응답하는지 (컨트랙트가 아닌 주소로의 "토큰 전송"은 성공으로 끝나지만 아무것도 옮기지 않음)

`transfer()`가 값을 돌려주지 않는 토큰(USDT 방식)도 보낼 수 있습니다.

## 테스트

```bash
npm test          # 로컬 체인에서 코인·토큰 전송과 거부 케이스 검증
npm run typecheck
```

## 아직 없는 것 (나중에 붙일 자리)

- **키 보관 강화**: 지금은 평문 `.env`입니다. `createWallet`은 viem `Account`를 받으므로, 암호화 키 파일이나 AWS KMS 서명기를 `toAccount`로 만들어 넘기면 나머지 코드는 그대로입니다.
- **여러 주소 / 이용자별 지갑**: 지금은 키 하나, 주소 하나입니다.
- **동시 전송**: 논스를 노드의 대기 중 거래 수에서 가져옵니다. 한 번에 하나씩 보내는 CLI에서는 문제없지만, 같은 주소로 동시에 여러 건을 보내는 서버가 되면 논스 직렬화가 필요합니다.
- **막힌 거래 재전송(수수료 올리기), 거래 기록 저장, 한도·허용 목록, HTTP API, UI 연결**.
