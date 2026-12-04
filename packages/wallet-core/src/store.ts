/**
 * Where the wallet keeps its state. Values must survive a JSON round trip.
 * The extension passes chrome.storage; a mobile app passes its own secure storage.
 */
export interface Store {
  get<T>(key: string): Promise<T | undefined>;
  set<T>(key: string, value: T): Promise<void>;
}
