/**
 * Mock site (dApp) requests for the /dev screen.
 *
 * Each builder returns a request that is ALREADY interpreted, the way the real
 * background will hand it to the UI after decoding calldata / typed data.
 */
import type {
  Account,
  Hex,
  Network,
  PendingRequest,
  SiteInfo,
  TransactionReview,
  TypedDataView,
} from '../types';
import { ADDRESSES, ARBITRUM, DEFAULT_NETWORK, ETH_PRICE, KNOWN_COUNTERPARTIES, SWAP_ROUTER_LABEL, TOKENS } from './fixtures';

export const MOCK_REQUEST_KINDS = [
  'nativeTransfer',
  'tokenApprovalLimited',
  'tokenApprovalUnlimited',
  'nftApprovalForAll',
  'permit',
  'undecodable',
  'loginMessage',
  // Not in the required list, but needed to reach the other approval screens:
  'connect',
  'plainMessage',
  'typedDataGeneric',
  'addChain',
  'switchChain',
] as const;

export type MockRequestKind = (typeof MOCK_REQUEST_KINDS)[number];

export interface RequestContext {
  account: Account;
  accounts: Account[];
  network: Network;
  connectedOrigins: Set<string>;
  networks: Network[];
  now: number;
}

const MAX_UINT256 = 'f'.repeat(64);

const pad32 = (hexNoPrefix: string): string => hexNoPrefix.toLowerCase().padStart(64, '0');
const addrArg = (address: string): string => pad32(address.slice(2));
const uintArg = (value: bigint): string => pad32(value.toString(16));

function site(origin: string, ctx: RequestContext): SiteInfo {
  return { origin, isConnected: ctx.connectedOrigins.has(origin) };
}

function fee(ctx: RequestContext, ethAmount: number): TransactionReview['fee'] {
  const symbol = ctx.network.nativeSymbol;
  const price = ctx.network.isTestnet ? null : ETH_PRICE;
  return {
    amount: ethAmount.toString(),
    symbol,
    fiat: price === null ? null : (ethAmount * price).toFixed(2),
  };
}

function baseReview(ctx: RequestContext, origin: string): Omit<TransactionReview, 'action' | 'assetChanges'> {
  return {
    site: site(origin, ctx),
    account: ctx.account,
    network: ctx.network,
    permissions: [],
    counterparty: null,
    fee: fee(ctx, 0.00042),
    warnings: [],
    rawData: null,
  };
}

let sequence = 0;
const nextId = (): string => `req-${Date.now().toString(36)}-${(sequence++).toString(36)}`;

export function buildMockRequest(kind: MockRequestKind, ctx: RequestContext): PendingRequest {
  const id = nextId();
  const receivedAt = ctx.now;
  const symbol = ctx.network.nativeSymbol;

  switch (kind) {
    case 'connect':
      return {
        id,
        receivedAt,
        type: 'connect',
        site: site('https://app.example.org', ctx),
        accounts: ctx.accounts,
        suggestedAccountIds: [ctx.account.id],
      };

    case 'nativeTransfer':
      return {
        id,
        receivedAt,
        type: 'transaction',
        review: {
          ...baseReview(ctx, 'https://pay.example.com'),
          action: { type: 'nativeTransfer', amount: '0.05', symbol },
          assetChanges: {
            status: 'known',
            changes: [{ direction: 'out', symbol, amount: '0.05', fiat: (0.05 * ETH_PRICE).toFixed(2) }],
          },
          counterparty: {
            address: ADDRESSES.payee,
            role: 'recipient',
            label: null,
            kind: 'account',
            verified: false,
            firstInteraction: !KNOWN_COUNTERPARTIES.has(ADDRESSES.payee),
          },
          fee: fee(ctx, 0.00021),
          rawData: { selector: null, data: '0x' },
        },
      };

    case 'tokenApprovalLimited':
      return {
        id,
        receivedAt,
        type: 'transaction',
        review: {
          ...baseReview(ctx, 'https://swap.example.com'),
          action: { type: 'tokenApproval', token: TOKENS.USDC, allowance: { kind: 'limited', amount: '100' } },
          assetChanges: { status: 'known', changes: [] },
          permissions: [
            {
              kind: 'token',
              token: TOKENS.USDC,
              allowance: { kind: 'limited', amount: '100' },
              spender: ADDRESSES.swapRouter,
              expiresAt: null,
            },
          ],
          counterparty: {
            address: ADDRESSES.swapRouter,
            role: 'spender',
            label: SWAP_ROUTER_LABEL,
            kind: 'contract',
            verified: true,
            firstInteraction: false,
          },
          rawData: {
            selector: '0x095ea7b3',
            data: `0x095ea7b3${addrArg(ADDRESSES.swapRouter)}${uintArg(100_000_000n)}` as Hex,
          },
        },
      };

    case 'tokenApprovalUnlimited':
      return {
        id,
        receivedAt,
        type: 'transaction',
        review: {
          ...baseReview(ctx, 'https://airdrop-claim.example.net'),
          action: { type: 'tokenApproval', token: TOKENS.USDC, allowance: { kind: 'unlimited' } },
          assetChanges: { status: 'known', changes: [] },
          permissions: [
            {
              kind: 'token',
              token: TOKENS.USDC,
              allowance: { kind: 'unlimited' },
              spender: ADDRESSES.unknownSpender,
              expiresAt: null,
            },
          ],
          counterparty: {
            address: ADDRESSES.unknownSpender,
            role: 'spender',
            label: null,
            kind: 'contract',
            verified: false,
            firstInteraction: true,
          },
          warnings: [
            { code: 'unlimitedApproval', severity: 'danger' },
            { code: 'unverifiedContract', severity: 'caution' },
          ],
          rawData: {
            selector: '0x095ea7b3',
            data: `0x095ea7b3${addrArg(ADDRESSES.unknownSpender)}${MAX_UINT256}` as Hex,
          },
        },
      };

    case 'nftApprovalForAll':
      return {
        id,
        receivedAt,
        type: 'transaction',
        review: {
          ...baseReview(ctx, 'https://nft-market.example.net'),
          action: { type: 'nftApprovalForAll', collection: 'Demo Collectibles' },
          assetChanges: { status: 'known', changes: [] },
          permissions: [{ kind: 'nftCollection', collection: 'Demo Collectibles', operator: ADDRESSES.nftOperator }],
          counterparty: {
            address: ADDRESSES.nftOperator,
            role: 'operator',
            label: null,
            kind: 'contract',
            verified: false,
            firstInteraction: true,
          },
          warnings: [
            { code: 'nftApprovalForAll', severity: 'danger' },
            { code: 'unverifiedContract', severity: 'caution' },
          ],
          rawData: {
            selector: '0xa22cb465',
            data: `0xa22cb465${addrArg(ADDRESSES.nftOperator)}${uintArg(1n)}` as Hex,
          },
        },
      };

    case 'permit': {
      const deadline = ctx.now + 30 * 24 * 60 * 60 * 1000;
      const typedData: TypedDataView = {
        domain: { name: 'Dai Stablecoin', version: '1', chainId: ctx.network.chainId, verifyingContract: TOKENS.DAI.contract },
        primaryType: 'Permit',
        message: [
          { key: 'owner', value: ctx.account.address },
          { key: 'spender', value: ADDRESSES.permitSpender },
          { key: 'value', value: '1000000000000000000000' },
          { key: 'nonce', value: '0' },
          { key: 'deadline', value: Math.floor(deadline / 1000).toString() },
        ],
      };
      return {
        id,
        receivedAt,
        type: 'permit',
        typedData,
        review: {
          ...baseReview(ctx, 'https://airdrop-claim.example.net'),
          action: { type: 'tokenApproval', token: TOKENS.DAI, allowance: { kind: 'limited', amount: '1000' } },
          assetChanges: { status: 'known', changes: [] },
          permissions: [
            {
              kind: 'token',
              token: TOKENS.DAI,
              allowance: { kind: 'limited', amount: '1000' },
              spender: ADDRESSES.permitSpender,
              expiresAt: deadline,
            },
          ],
          counterparty: {
            address: ADDRESSES.permitSpender,
            role: 'spender',
            label: null,
            kind: 'unknown',
            verified: false,
            firstInteraction: true,
          },
          // A permit costs no fee now, but the spender can use it later.
          fee: null,
          warnings: [{ code: 'permitSignature', severity: 'danger' }],
        },
      };
    }

    case 'undecodable':
      return {
        id,
        receivedAt,
        type: 'transaction',
        review: {
          ...baseReview(ctx, 'https://mint.example.org'),
          action: { type: 'unknown' },
          assetChanges: { status: 'unknown' },
          counterparty: {
            address: ADDRESSES.unknownContract,
            role: 'contract',
            label: null,
            kind: 'contract',
            verified: false,
            firstInteraction: true,
          },
          fee: fee(ctx, 0.0011),
          warnings: [
            { code: 'undecodableData', severity: 'danger' },
            { code: 'unverifiedContract', severity: 'caution' },
          ],
          rawData: {
            selector: '0x5f2b9c31',
            data: `0x5f2b9c31${addrArg(ctx.account.address)}${uintArg(3n)}${pad32('7e9d3b21c4')}` as Hex,
          },
        },
      };

    case 'loginMessage': {
      const host = 'app.example.org';
      const text = [
        `${host} wants you to sign in with your Ethereum account:`,
        ctx.account.address,
        '',
        'Sign in to Example App. This request will not trigger a transaction or cost any fees.',
        '',
        `URI: https://${host}`,
        'Version: 1',
        `Chain ID: ${ctx.network.chainId}`,
        'Nonce: 8f3k2m9q',
        `Issued At: ${new Date(ctx.now).toISOString()}`,
      ].join('\n');
      return {
        id,
        receivedAt,
        type: 'personalSign',
        site: site(`https://${host}`, ctx),
        account: ctx.account,
        message: { kind: 'text', text },
        login: { domain: host, matchesOrigin: true },
        warnings: [],
      };
    }

    case 'plainMessage':
      return {
        id,
        receivedAt,
        type: 'personalSign',
        site: site('https://pay.example.com', ctx),
        account: ctx.account,
        message: { kind: 'text', text: 'Please sign this message to confirm you own this address.\n\nID: 4471-2290' },
        login: null,
        warnings: [],
      };

    case 'typedDataGeneric':
      return {
        id,
        receivedAt,
        type: 'typedData',
        site: site('https://nft-market.example.net', ctx),
        account: ctx.account,
        network: ctx.network,
        warnings: [{ code: 'uninterpretedTypedData', severity: 'caution' }],
        typedData: {
          domain: {
            name: 'Example Market',
            version: '2',
            chainId: ctx.network.chainId,
            verifyingContract: ADDRESSES.nftOperator,
          },
          primaryType: 'Order',
          message: [
            { key: 'maker', value: ctx.account.address },
            {
              key: 'offer',
              children: [
                { key: 'token', value: ADDRESSES.nftCollection },
                { key: 'identifier', value: '1042' },
              ],
            },
            {
              key: 'consideration',
              children: [
                { key: 'token', value: '0x0000000000000000000000000000000000000000' },
                { key: 'amount', value: '250000000000000000' },
                { key: 'recipient', value: ctx.account.address },
              ],
            },
            { key: 'endTime', value: Math.floor((ctx.now + 7 * 86_400_000) / 1000).toString() },
          ],
        },
      };

    case 'addChain': {
      const chainId = 777777;
      return {
        id,
        receivedAt,
        type: 'addChain',
        site: site('https://bridge.example.net', ctx),
        network: {
          chainId,
          name: 'Example Chain',
          nativeSymbol: 'EXC',
          rpcUrl: 'https://rpc.example-chain.example',
          explorerUrl: 'https://scan.example-chain.example',
        },
        alreadyAdded: ctx.networks.some((n) => n.chainId === chainId),
      };
    }

    case 'switchChain': {
      const target = ctx.network.chainId === ARBITRUM.chainId ? DEFAULT_NETWORK : ARBITRUM;
      return {
        id,
        receivedAt,
        type: 'switchChain',
        site: site('https://swap.example.com', ctx),
        from: ctx.network,
        to: target,
      };
    }
  }
}
