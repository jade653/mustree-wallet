import { ChevronRight, Clock, Globe, KeyRound, Languages, Link2, Lock, LogOut, Network as NetworkIcon, Trash2, Wrench } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { SiteAvatar } from '@/components/avatar';
import { Notice } from '@/components/notice';
import { PasswordInput } from '@/components/password-input';
import { Screen, ScreenHeader } from '@/components/screen';
import { EmptyState, ErrorState, errorText, FormError, ListSkeleton, LoadingState } from '@/components/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { WordGrid } from '@/components/word-grid';
import { useI18n } from '@/i18n';
import { formatDate, hostOf } from '@/lib/format';
import { useAsync } from '@/lib/use-async';
import { cn } from '@/lib/utils';
import { useRouter } from '@/router';
import { useDevControls, useWalletClient } from '@/wallet/context';
import { AUTO_LOCK_OPTIONS, type Language, type RecoveryPhraseReveal } from '@mustree/wallet-core';
import { useSession } from '../popup/session';

const APP_VERSION = '0.0.1';

function MenuItem({
  icon,
  label,
  value,
  onClick,
  testId,
}: {
  icon: ReactNode;
  label: string;
  value?: string;
  onClick: () => void;
  testId?: string;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        data-testid={testId}
        className="flex w-full items-center gap-3 px-3 py-3 text-left text-sm hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
      >
        <span className="text-muted-foreground">{icon}</span>
        <span className="flex-1 font-medium">{label}</span>
        {value && <span className="text-xs text-muted-foreground">{value}</span>}
        <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
      </button>
    </li>
  );
}

export function SettingsScreen() {
  const { m, lang } = useI18n();
  const client = useWalletClient();
  const dev = useDevControls();
  const { refresh } = useSession();
  const { navigate } = useRouter();
  const settings = useAsync(() => client.getSettings(), [client]);

  const lock = async () => {
    await client.lock();
    await refresh();
    navigate('/unlock', { replace: true });
  };

  return (
    <Screen header={<ScreenHeader title={m.settings.title} onBack={() => navigate('/home')} />}>
      <ul className="divide-y overflow-hidden rounded-lg border bg-card">
        <MenuItem icon={<Link2 className="size-4" />} label={m.settings.sites} onClick={() => navigate('/settings/sites')} testId="settings-sites" />
        <MenuItem icon={<NetworkIcon className="size-4" />} label={m.settings.networks} onClick={() => navigate('/settings/networks')} testId="settings-networks" />
        <MenuItem
          icon={<Clock className="size-4" />}
          label={m.settings.autoLock}
          value={settings.status === 'success' ? m.settings.minutes(settings.data.autoLockMinutes) : undefined}
          onClick={() => navigate('/settings/auto-lock')}
          testId="settings-autolock"
        />
        <MenuItem
          icon={<Languages className="size-4" />}
          label={m.settings.language}
          value={lang === 'ko' ? '한국어' : 'English'}
          onClick={() => navigate('/settings/language')}
          testId="settings-language"
        />
        <MenuItem icon={<KeyRound className="size-4" />} label={m.settings.recovery} onClick={() => navigate('/settings/recovery')} testId="settings-recovery" />
      </ul>
      <ul className="mt-3 divide-y overflow-hidden rounded-lg border bg-card">
        <MenuItem icon={<Lock className="size-4" />} label={m.settings.lockNow} onClick={lock} />
        <MenuItem icon={<LogOut className="size-4" />} label={m.settings.logout} onClick={() => navigate('/settings/logout')} testId="settings-logout" />
        {dev && <MenuItem icon={<Wrench className="size-4" />} label={m.settings.dev} onClick={() => navigate('/dev')} testId="settings-dev" />}
      </ul>
      <p className="mt-4 text-center text-xs text-muted-foreground">{(dev ? m.settings.versionDemo : m.settings.version)(APP_VERSION)}</p>
    </Screen>
  );
}

// ---------------------------------------------------------------------------

export function ConnectedSitesScreen() {
  const { m, lang } = useI18n();
  const client = useWalletClient();
  const { navigate } = useRouter();
  const sites = useAsync(() => client.getConnectedSites(), [client]);
  const [target, setTarget] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const disconnect = async () => {
    if (!target) return;
    setBusy(true);
    try {
      await client.disconnectSite(target);
      setTarget(null);
      sites.reload();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen header={<ScreenHeader title={m.settings.sites} onBack={() => navigate('/settings')} />}>
      {sites.status === 'loading' && <ListSkeleton />}
      {sites.status === 'error' && <ErrorState error={sites.error} onRetry={sites.reload} />}
      {sites.status === 'success' &&
        (sites.data.length === 0 ? (
          <EmptyState
            icon={<Globe className="size-5" aria-hidden />}
            title={m.settings.sitesPage.emptyTitle}
            description={m.settings.sitesPage.emptyDesc}
          />
        ) : (
          <ul className="divide-y rounded-lg border bg-card" data-testid="site-list">
            {sites.data.map((s) => (
              <li key={s.origin} className="flex items-center gap-3 p-3">
                <SiteAvatar origin={s.origin} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium" translate="no">
                    {hostOf(s.origin)}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {m.settings.sitesPage.accounts(s.accountIds.length)} ·{' '}
                    {m.settings.sitesPage.connectedAt(formatDate(s.connectedAt, lang))}
                  </p>
                </div>
                <Button variant="outline" size="sm" onClick={() => setTarget(s.origin)}>
                  {m.settings.sitesPage.disconnect}
                </Button>
              </li>
            ))}
          </ul>
        ))}

      <Dialog open={target !== null} onOpenChange={(open) => !open && setTarget(null)}>
        <DialogContent closeLabel={m.common.close}>
          <DialogHeader>
            <DialogTitle>{m.settings.sitesPage.confirmTitle}</DialogTitle>
            <DialogDescription>{target && m.settings.sitesPage.confirmDesc(hostOf(target))}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">{m.common.cancel}</Button>
            </DialogClose>
            <Button variant="destructive" onClick={disconnect} disabled={busy}>
              {m.settings.sitesPage.disconnect}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Screen>
  );
}

// ---------------------------------------------------------------------------

export function NetworksScreen() {
  const { m } = useI18n();
  const client = useWalletClient();
  const { navigate } = useRouter();
  const networks = useAsync(() => client.getNetworks(), [client]);
  const [target, setTarget] = useState<{ chainId: number; name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const remove = async () => {
    if (!target) return;
    try {
      await client.removeNetwork(target.chainId);
      setTarget(null);
      networks.reload();
    } catch (err) {
      setError(errorText(m, err));
    }
  };

  return (
    <Screen
      header={<ScreenHeader title={m.settings.networks} onBack={() => navigate('/settings')} />}
      footer={
        <Button className="w-full" onClick={() => navigate('/settings/networks/add')} data-testid="network-add">
          {m.settings.networksPage.add}
        </Button>
      }
    >
      {networks.status === 'loading' && <ListSkeleton />}
      {networks.status === 'error' && <ErrorState error={networks.error} onRetry={networks.reload} />}
      {networks.status === 'success' && (
        <ul className="divide-y rounded-lg border bg-card">
          {networks.data.networks.map((n) => (
            <li key={n.chainId} className="flex items-center gap-2 p-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{n.name}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {m.chain.chainId} {n.chainId} · {n.nativeSymbol}
                </p>
              </div>
              {n.chainId === networks.data.selected.chainId && <Badge variant="success">{m.settings.networksPage.current}</Badge>}
              {n.isTestnet && <Badge variant="caution">{m.common.testnet}</Badge>}
              <Badge variant="outline">{n.isCustom ? m.settings.networksPage.custom : m.settings.networksPage.builtin}</Badge>
              {n.isCustom && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={m.settings.networksPage.remove}
                  onClick={() => setTarget({ chainId: n.chainId, name: n.name })}
                >
                  <Trash2 />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      <Dialog open={target !== null} onOpenChange={(open) => !open && setTarget(null)}>
        <DialogContent closeLabel={m.common.close}>
          <DialogHeader>
            <DialogTitle>{m.settings.networksPage.removeTitle}</DialogTitle>
            <DialogDescription>{target && m.settings.networksPage.removeDesc(target.name)}</DialogDescription>
          </DialogHeader>
          <FormError>{error}</FormError>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">{m.common.cancel}</Button>
            </DialogClose>
            <Button variant="destructive" onClick={remove}>
              {m.settings.networksPage.remove}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Screen>
  );
}

export function AddNetworkScreen() {
  const { m } = useI18n();
  const dev = useDevControls();
  const client = useWalletClient();
  const { navigate } = useRouter();
  const [form, setForm] = useState({ name: '', rpcUrl: '', chainId: '', nativeSymbol: '', explorerUrl: '' });
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const p = m.settings.networksPage;

  const errors = {
    name: form.name.trim() ? null : p.invalidName,
    rpcUrl: /^https:\/\/\S+$/.test(form.rpcUrl.trim()) ? null : p.invalidRpc,
    chainId: /^[1-9]\d*$/.test(form.chainId.trim()) ? null : p.invalidChainId,
    nativeSymbol: form.nativeSymbol.trim() ? null : p.invalidSymbol,
  };
  const valid = Object.values(errors).every((e) => e === null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!valid) return;
    setBusy(true);
    setError(null);
    try {
      await client.addNetwork({
        name: form.name.trim(),
        rpcUrl: form.rpcUrl.trim(),
        chainId: Number(form.chainId.trim()),
        nativeSymbol: form.nativeSymbol.trim(),
        explorerUrl: form.explorerUrl.trim() || null,
      });
      navigate('/settings/networks', { replace: true });
    } catch (err) {
      setError(errorText(m, err));
    } finally {
      setBusy(false);
    }
  };

  const field = (key: keyof typeof form, label: string, extra?: { hint?: string; inputMode?: 'numeric' | 'url' }) => {
    const fieldError = touched && key in errors ? errors[key as keyof typeof errors] : null;
    return (
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`net-${key}`}>{label}</Label>
        <Input
          id={`net-${key}`}
          value={form[key]}
          onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
          autoComplete="off"
          spellCheck={false}
          inputMode={extra?.inputMode}
          aria-invalid={Boolean(fieldError)}
        />
        {extra?.hint && !fieldError && <p className="text-xs text-muted-foreground">{extra.hint}</p>}
        <FormError>{fieldError}</FormError>
      </div>
    );
  };

  return (
    <Screen header={<ScreenHeader title={p.addTitle} onBack={() => navigate('/settings/networks')} />}>
      <form onSubmit={submit} className="flex flex-col gap-3 pt-1">
        {field('name', p.name)}
        {field('rpcUrl', p.rpc, { hint: p.rpcHint, inputMode: 'url' })}
        {field('chainId', p.chainId, { inputMode: 'numeric' })}
        {field('nativeSymbol', p.symbol)}
        {field('explorerUrl', p.explorer, { inputMode: 'url' })}
        {dev && <Notice>{p.demoNote}</Notice>}
        <FormError>{error}</FormError>
        <Button type="submit" disabled={busy}>
          {p.save}
        </Button>
      </form>
    </Screen>
  );
}

// ---------------------------------------------------------------------------

function OptionList<T extends string | number>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="divide-y overflow-hidden rounded-lg border bg-card">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            'flex w-full items-center justify-between px-3 py-3 text-left text-sm hover:bg-accent focus-visible:bg-accent focus-visible:outline-none',
            o.value === value && 'font-semibold',
          )}
        >
          {o.label}
          <span
            aria-hidden
            className={cn('size-4 rounded-full border', o.value === value && 'border-[5px] border-primary')}
          />
        </button>
      ))}
    </div>
  );
}

export function AutoLockScreen() {
  const { m } = useI18n();
  const dev = useDevControls();
  const client = useWalletClient();
  const { navigate } = useRouter();
  const settings = useAsync(() => client.getSettings(), [client]);

  return (
    <Screen header={<ScreenHeader title={m.settings.autoLock} onBack={() => navigate('/settings')} />}>
      <p className="mb-3 text-sm text-muted-foreground">{m.settings.autoLockPage.desc}</p>
      {settings.status === 'loading' && <LoadingState />}
      {settings.status === 'error' && <ErrorState error={settings.error} onRetry={settings.reload} />}
      {settings.status === 'success' && (
        <OptionList
          label={m.settings.autoLock}
          value={settings.data.autoLockMinutes}
          options={AUTO_LOCK_OPTIONS.map((v) => ({ value: v, label: m.settings.minutes(v) }))}
          onChange={async (v) => {
            await client.updateSettings({ autoLockMinutes: v });
            settings.reload();
          }}
        />
      )}
      {dev && <Notice className="mt-3">{m.settings.autoLockPage.demoNote}</Notice>}
    </Screen>
  );
}

export function LanguageScreen() {
  const { m, lang, setLanguage } = useI18n();
  const { navigate } = useRouter();
  return (
    <Screen header={<ScreenHeader title={m.settings.language} onBack={() => navigate('/settings')} />}>
      <p className="mb-3 text-sm text-muted-foreground">{m.settings.languagePage.desc}</p>
      <OptionList<Language>
        label={m.settings.language}
        value={lang}
        options={[
          { value: 'ko', label: '한국어' },
          { value: 'en', label: 'English' },
        ]}
        onChange={(v) => void setLanguage(v)}
      />
    </Screen>
  );
}

// ---------------------------------------------------------------------------

export function RecoveryPhraseScreen() {
  const { m } = useI18n();
  const client = useWalletClient();
  const dev = useDevControls();
  const { navigate } = useRouter();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [reveal, setReveal] = useState<RecoveryPhraseReveal | null>(null);
  const p = m.settings.recoveryPage;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    setError(null);
    try {
      setReveal(await client.revealRecoveryPhrase(password));
      setPassword('');
    } catch (err) {
      setError(errorText(m, err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen header={<ScreenHeader title={m.settings.recovery} onBack={() => navigate('/settings')} />}>
      <div className="flex flex-col gap-3">
        {p.warnings.map((w) => (
          <Notice key={w} tone="danger">
            {w}
          </Notice>
        ))}
        {reveal ? (
          <WordGrid words={reveal.words} isDemo={reveal.isDemo} revealLabel={p.tapToShow} revealHint={m.onboarding.phrase.revealHint} />
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-2">
            <p className="text-sm text-muted-foreground">{p.desc}</p>
            <Label htmlFor="reveal-password">{m.common.password}</Label>
            <PasswordInput
              id="reveal-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={Boolean(error)}
              data-testid="reveal-password"
            />
            <FormError>{error}</FormError>
            {dev && <p className="text-xs text-muted-foreground">{m.unlock.demoHint(dev.demoPassword)}</p>}
            <Button type="submit" variant="destructive" disabled={!password || busy} data-testid="reveal-submit">
              {p.reveal}
            </Button>
          </form>
        )}
      </div>
    </Screen>
  );
}

// ---------------------------------------------------------------------------

export function LogoutScreen() {
  const { m } = useI18n();
  const client = useWalletClient();
  const dev = useDevControls();
  const { refresh } = useSession();
  const { navigate } = useRouter();
  const [understood, setUnderstood] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const p = m.settings.logoutPage;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!understood || !password || busy) return;
    setBusy(true);
    setError(null);
    try {
      await client.resetWallet(password);
      await refresh();
      navigate('/welcome', { replace: true });
    } catch (err) {
      setError(errorText(m, err));
      setBusy(false);
    }
  };

  return (
    <Screen header={<ScreenHeader title={m.settings.logout} onBack={() => navigate('/settings')} />}>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <Notice tone="danger">{p.warning}</Notice>
        <Notice>{p.keep}</Notice>
        <label className="flex items-start gap-2 text-sm">
          <Checkbox checked={understood} onChange={(e) => setUnderstood(e.target.checked)} data-testid="logout-understood" />
          <span>{p.confirm}</span>
        </label>
        <p className="text-sm text-muted-foreground">{p.passwordDesc}</p>
        <Label htmlFor="logout-password">{m.common.password}</Label>
        <PasswordInput
          id="logout-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-invalid={Boolean(error)}
          autoComplete="current-password"
          data-testid="logout-password"
        />
        <FormError>{error}</FormError>
        {dev && <p className="text-xs text-muted-foreground">{m.unlock.demoHint(dev.demoPassword)}</p>}
        <Button type="submit" variant="destructive" disabled={!understood || !password || busy} data-testid="logout-submit">
          {p.submit}
        </Button>
      </form>
    </Screen>
  );
}
