import { Wallet } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { PasswordInput } from '@/components/password-input';
import { errorText, FormError } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { useI18n } from '@/i18n';
import { useRouter } from '@/router';
import { useDevControls, useWalletClient } from '@/wallet/context';
import { useSession } from './session';

export function UnlockScreen() {
  const { m } = useI18n();
  const client = useWalletClient();
  const dev = useDevControls();
  const { refresh } = useSession();
  const { navigate, query } = useRouter();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    setError(null);
    try {
      await client.unlock(password);
      setPassword('');
      await refresh();
      const next = query.get('next');
      navigate(next && next.startsWith('/') && next !== '/unlock' ? next : '/', { replace: true });
    } catch (err) {
      setError(errorText(m, err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex h-full flex-col px-6 pt-16 pb-6">
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
          <Wallet className="size-7" aria-hidden />
        </span>
        <h1 className="text-lg font-semibold">{m.unlock.title}</h1>
        <p className="text-sm text-muted-foreground">{m.unlock.desc}</p>
      </div>
      <form onSubmit={submit} className="mt-8 flex flex-col gap-3">
        <Label htmlFor="unlock-password">{m.common.password}</Label>
        <PasswordInput
          id="unlock-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-invalid={Boolean(error)}
          autoFocus
          data-testid="unlock-password"
        />
        <FormError>{error}</FormError>
        <Button type="submit" size="lg" disabled={!password || busy} data-testid="unlock-submit">
          {m.unlock.unlock}
        </Button>
        {dev && <p className="text-center text-xs text-muted-foreground">{m.unlock.demoHint(dev.demoPassword)}</p>}
      </form>
      <div className="mt-auto text-center">
        <Button variant="link" size="sm" onClick={() => navigate('/dev')}>
          {m.settings.dev}
        </Button>
      </div>
    </div>
  );
}
