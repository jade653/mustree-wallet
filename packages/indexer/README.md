# @mustree/indexer — 받은 코인 목록 서버

지갑 활동의 "받음"에 코인(MST)을 보이게 하는 작은 서버입니다.

토큰은 전송할 때 `Transfer` 로그가 남아서 지갑이 노드에 바로 물어볼 수 있습니다. 코인을 그냥 보내면 로그가 남지 않고, Geth에는 "이 주소로 들어온 거래" API도 없습니다. 그래서 이 서버가 블록을 처음부터 전부 읽어 코인이 오간 거래만 SQLite에 저장해 두고, 지갑은 주소별로 받은 목록을 물어봅니다.

- 노드에는 표준 `eth_` 메서드만 있으면 됩니다. trace·debug·archive가 필요 없습니다(Mustree 노드는 이것들을 막아 둠).
- 실행 의존성은 `viem`과 `tsx`이고, DB는 Node 내장 `node:sqlite`입니다. Node 22.13 이상이 필요합니다.

## 실행

```bash
npm install                 # 저장소 루트에서 한 번
cd packages/indexer
npm start                   # Mustree(7601)를 읽고 http://127.0.0.1:8580 에서 API를 엽니다
```

처음에는 0번 블록부터 읽습니다. 2026-12 기준으로 블록 1,559만 개에 약 20분 걸렸습니다(초당 약 1만 5천 블록). 따라잡은 뒤에는 2초마다 새 블록만 읽습니다. 끄고 다시 켜면 멈춘 곳부터 이어서 읽습니다.

## 설정

환경 변수로 줍니다. 실행 폴더에 `.env`가 있으면 그 파일도 읽습니다.

| 이름 | 기본값 | 뜻 |
| --- | --- | --- |
| `RPC_URL` | `https://block.mustree.kr` | 읽을 노드 |
| `CHAIN_ID` | `7601` | 노드가 다른 체인이면 시작하지 않습니다 |
| `DB_PATH` | `data/indexer.sqlite` | DB 파일. 서버의 로컬 디스크에 둡니다(아래 "DB"). 처음 쓴 체인 ID가 기록되어 다른 체인과 섞이지 않습니다 |
| `HOST`, `PORT` | `127.0.0.1`, `8580` | API 주소. 밖에서는 아래처럼 https 프록시를 거칩니다 |
| `CONFIRMATIONS` | `5` | 머리 블록에서 이만큼 깊어진 블록만 읽습니다(약 10초). 체인이 바뀔 때를 대비합니다 |
| `START_BLOCK` | `0` | 빈 DB가 읽기 시작할 블록 |
| `BATCH_SIZE`, `CONCURRENCY` | `100`, `4` | 한 요청에 묶는 블록 수와 동시에 보내는 요청 수. Mustree 노드는 100개 넘는 묶음을 거절합니다 |
| `POLL_MS` | `2000` | 따라잡은 뒤 새 블록을 확인하는 간격 |

## API

읽기 전용입니다. 계정·쿠키가 없고 모든 출처에서 부를 수 있습니다(`Access-Control-Allow-Origin: *`).

```
GET /v1/status
→ {"chainId":7601,"indexedBlock":15589500}

GET /v1/addresses/<주소>/received?limit=50        (limit 1~100, 기본 50)
→ {"chainId":7601,"indexedBlock":15589500,
   "transfers":[{"hash":"0x…","blockNumber":15588172,"timestamp":1797216000,"from":"0x…","value":"1000000000000000000"}]}
```

- `transfers`는 최신순입니다. `timestamp`는 블록 시간(유닉스 초), `value`는 wei 단위 10진수 문자열입니다.
- 성공한 거래만 들어갑니다. 실패한 거래, 0 코인 거래, 컨트랙트 배포는 빠집니다.
- 읽던 블록이 체인에서 빠지면(재구성) 마지막 64블록을 지우고 다시 읽습니다.

## DB

블록을 통째로 저장하지 않습니다. 코인이 오간 성공 거래만 한 건에 한 줄씩 저장합니다(해시, 블록 번호, 블록 안 순서, 시간, 보낸·받은 주소, 금액). 색인까지 합쳐 한 건에 약 400바이트입니다.

- **로컬 디스크에 둡니다.** SQLite의 잠금과 WAL은 같은 컴퓨터의 로컬 파일시스템에서만 제대로 동작합니다. NAS(NFS·SMB)에 두면 잠금이 깨져 DB가 손상될 수 있습니다. iSCSI처럼 블록 장치로 붙인 디스크는 로컬 디스크와 같아서 괜찮습니다.
- **백업은 필요 없습니다.** 지워지면 다시 켜서 약 20분이면 새로 만들어집니다. NAS에 사본을 두고 싶으면, 실행 중에도 안전하게 복사되는 `sqlite3 indexer.sqlite ".backup '/mnt/nas/indexer.sqlite'"`를 씁니다(파일을 `cp`로 복사하면 쓰는 중인 내용이 깨질 수 있음).
- **한 DB에는 인덱서 하나만 씁니다.** 시작할 때 `indexer.sqlite.lock`을 만들고, 이미 다른 인덱서가 실행 중이면 `not starting: another indexer …`를 남기고 종료합니다. 비정상 종료로 남은 잠금 파일은 다음 시작 때 넘겨받습니다. 다른 서버 이름이 적힌 잠금은 그 서버에서 아직 도는지 알 수 없어 건드리지 않습니다.
- **sqlite3로 들여다보는 것은 괜찮습니다.** WAL이라 읽기는 인덱서를 막지 않습니다. 다만 쓰기 트랜잭션을 열어 두면 인덱서 저장이 5초 기다린 뒤 실패하고, 10초 뒤 다시 시도합니다(데이터는 깨지지 않음).

## 배포

1. 서버에 Node 22.13 이상을 설치하고 저장소를 받아 루트에서 `npm ci`를 실행합니다.
2. `packages/indexer`에서 `node --import tsx src/main.ts`를 서비스로 띄웁니다(systemd 등). `npm start`와 같지만 npm이 로그를 쓸 홈 폴더가 없는 시스템 계정에서도 돕니다. `DB_PATH`는 로컬 디스크(예: `/var/lib/mustree-indexer/indexer.sqlite`)로 정합니다.
3. Caddy나 nginx로 https 주소(예: `https://<인덱서 도메인>`)를 `127.0.0.1:8580`에 연결합니다. 프록시 접근 로그에는 요청 경로(주소)를 남기지 않습니다.
4. `packages/wallet-core/src/service/networks.ts`의 `KNOWN_INDEXERS`에 `[MUSTREE.chainId]: 'https://<인덱서 도메인>'`을 넣습니다. 웹 지갑 CSP는 이 목록을 읽어 자동으로 허용하고, extension은 `connect-src https:`라 바꿀 것이 없습니다.

## 한계

- 거래가 직접 보낸 코인만 잡습니다. 컨트랙트가 안에서 보낸 코인(예: wMST를 MST로 바꿀 때, 멀티시그 출금)은 로그도 거래도 따로 없어서 빠집니다. 잡으려면 노드 옆에서 `debug_traceBlockByNumber`를 켜고 이 서버가 그것을 읽어야 합니다.
- 받은 코인은 블록에 들어가고 약 10초(`CONFIRMATIONS`) 뒤에 보입니다.
- 서버는 지갑이 어떤 주소를 묻는지 봅니다(같은 회사의 RPC 노드도 잔액 조회로 이미 봄). 이 서버는 요청을 기록하지 않습니다.

## 테스트

```bash
npm test     # 로컬 체인(hardhat)을 띄워 실제 전송·실패 거래·확인 수·체인 재구성·잠금을 검증
```

응답은 wallet-core의 `fetchReceivedCoins`(지갑이 실제로 쓰는 코드)로 읽어 확인하므로, 서버와 지갑이 API를 다르게 알 수 없습니다.
