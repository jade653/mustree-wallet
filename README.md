# Mustree Wallet

비수탁(non-custodial) EVM 지갑입니다. MetaMask처럼 키(12단어 복구 구문)는 이용자 기기 안에서만 만들어지고 암호화해 보관합니다. 회사 서버는 이용자의 키를 볼 수 없고, 체인 노드로는 서명이 끝난 거래만 나갑니다.

> 기본 네트워크는 회사 메인넷 **Mustree**(체인 ID 7601, MST, `https://block.mustree.kr`)입니다.
> 보안 검토 전입니다. 잃어도 괜찮은 소액만 넣으세요.

## 구성과 담당

```
packages/wallet-core/   지갑 로직 전부 (키·암호화·서명·체인·토큰) + 화면과의 약속(WalletClient) + mock   ← 지갑 담당
apps/mobile/            모바일 앱 (React Native, 시작: apps/mobile/README.md)                                ← 앱 담당
apps/extension/         Chrome extension. 지갑 로직을 직접 눌러 보며 확인하는 용도                         ← 지갑 담당
packages/indexer/       받은 코인(MST) 목록을 만드는 작은 서버 (노드가 직접 답할 수 없어서)                 ← 지갑 담당
```

화면은 `@mustree/wallet-core`의 **`WalletClient` 인터페이스만** 부릅니다("잔액 줘", "보내기 확인해 줘", "보내 줘"). 키·체인·암호화 코드는 화면에 들어가지 않습니다.

- 화면을 만들 때는 `@mustree/wallet-core/mock`의 `MockWalletClient`로 시작합니다. 체인·코인 없이 모든 화면을 만들고 테스트할 수 있습니다.
- 실제 지갑(`@mustree/wallet-core/service`의 `WalletService`)으로 바꿔도 화면 코드는 그대로입니다. 같은 인터페이스를 구현하기 때문입니다.
- `WalletClient`를 바꿀 때는 지갑 담당과 앱 담당이 먼저 맞춥니다.

자세한 내용: [packages/wallet-core/README.md](packages/wallet-core/README.md), [packages/indexer/README.md](packages/indexer/README.md), [apps/extension/README.md](apps/extension/README.md)

## 시작

Node.js 22 이상, npm 10 이상.

```bash
npm install      # 루트에서 한 번. npm workspaces라 모든 패키지가 함께 설치됩니다
npm test         # 지갑 로직·인덱서 테스트 (로컬 체인을 직접 띄움, 코인·외부 네트워크 불필요)
npm run check    # 타입 검사 + extension lint·빌드·네트워크 검사
npm run build    # extension 빌드 → apps/extension/.output/chrome-mv3
```

## 규칙

- 패키지 버전은 고정입니다(`.npmrc`의 `save-exact=true`). 새 패키지는 나온 지 2주 이상 된 안정 버전을 고르고, `package-lock.json`을 커밋합니다.
- 화면 코드는 `@mustree/wallet-core/service`나 `/chain`을 import하지 않습니다.
- 복구 구문·비밀번호는 저장·로그·서버 전송·분석 도구 어디에도 남기지 않습니다.
- 금액은 숫자가 아니라 문자열("1.25")로 다룹니다. JS 숫자는 소수 오차가 있습니다.
