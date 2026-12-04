import { FullAddress } from '@/components/address';
import { CopyButton } from '@/components/copy-button';
import { Notice } from '@/components/notice';
import { QrCode } from '@/components/qr-code';
import { Screen, ScreenHeader } from '@/components/screen';
import { ErrorState, LoadingState } from '@/components/states';
import { useI18n } from '@/i18n';
import { accountName } from '@/lib/names';
import { useAsync } from '@/lib/use-async';
import { useRouter } from '@/router';
import { useWalletClient } from '@/wallet/context';

export function ReceiveScreen() {
  const { m } = useI18n();
  const client = useWalletClient();
  const { navigate } = useRouter();
  const data = useAsync(async () => {
    const [accounts, networks] = await Promise.all([client.getAccounts(), client.getNetworks()]);
    const account = accounts.selected;
    const network = networks.selected;
    return { account, network };
  }, [client]);

  return (
    <Screen header={<ScreenHeader title={m.receive.title} onBack={() => navigate('/home')} />}>
      {data.status === 'loading' && <LoadingState />}
      {data.status === 'error' && <ErrorState error={data.error} onRetry={data.reload} />}
      {data.status === 'success' && (
        <div className="flex flex-col items-center gap-4 pt-2">
          <p className="text-sm font-semibold">{accountName(m, data.data.account)}</p>
          <div className="rounded-xl border bg-white p-3">
            <QrCode value={data.data.account.address} label={m.receive.qrLabel} />
          </div>
          <div className="w-full rounded-lg border bg-card p-3">
            <FullAddress address={data.data.account.address} copy={false} />
          </div>
          <div className="w-full">
            <CopyButton text={data.data.account.address} label={m.receive.copy} />
          </div>
          <Notice tone="caution">{m.receive.desc(data.data.network.name)}</Notice>
        </div>
      )}
    </Screen>
  );
}
