import type { MockRequestKind } from './requests';

export interface MockDevState {
  latencyMs: number;
  failLoads: boolean;
  failNextSend: boolean;
  pendingCount: number;
}

/**
 * Knobs for the /dev screen. Only MockWalletClient implements this; the real
 * client will not, and the /dev screen hides itself when it is missing.
 */
export interface MockDevControls {
  /** Unlock password accepted by the mock, shown as a hint on demo screens. */
  readonly demoPassword: string;
  /** The fixed fake phrase, for the "fill demo phrase" button on the import screen. */
  readonly demoWords: readonly string[];
  enqueueRequest(kind: MockRequestKind): Promise<void>;
  /** Adds several requests at once to check the "1 of N" queue UI. */
  enqueueBatch(kinds: MockRequestKind[]): Promise<void>;
  clearRequests(): Promise<void>;
  setLatency(ms: number): Promise<void>;
  /** Portfolio and activity loads throw NETWORK_UNAVAILABLE while on. */
  setFailLoads(on: boolean): Promise<void>;
  /** The next submitted send ends in "failed". */
  setFailNextSend(on: boolean): Promise<void>;
  /** "noWallet": onboarding is needed. "freshWallet": wallet exists with default data. */
  resetState(preset: 'noWallet' | 'freshWallet'): Promise<void>;
  getDevState(): Promise<MockDevState>;
}
