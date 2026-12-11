import { CircleCheck, Download, Eye, EyeOff, Plus, ShieldAlert, Wallet } from 'lucide-react';
import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type ReactNode } from 'react';
import { DemoBadge } from '@/components/demo-badge';
import { Notice } from '@/components/notice';
import { PasswordInput } from '@/components/password-input';
import { errorText, FormError, LoadingState } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { WordGrid } from '@/components/word-grid';
import { useI18n } from '@/i18n';
import { cn } from '@/lib/utils';
import { usePlatform } from '@/platform/context';
import { useRouter } from '@/router';
import { useDevControls, useWalletClient } from '@/wallet/context';
import type { AccountDiscovery, BackupChallenge, NewWalletDraft } from '@mustree/wallet-core';

const MIN_PASSWORD = 8;
const WORD_RE = /^[a-z]+$/;

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------

export function OnboardingLayout({ children }: { children: ReactNode }) {
  const { m, lang, setLanguage } = useI18n();
  return (
    <div className="min-h-screen bg-muted/50">
      <header className="mx-auto flex max-w-3xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2 font-semibold">
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Wallet className="size-4" aria-hidden />
          </span>
          {m.common.appName}
        </div>
        <label className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">{m.common.language}</span>
          <select
            value={lang}
            onChange={(e) => void setLanguage(e.target.value === 'ko' ? 'ko' : 'en')}
            className="h-8 rounded-md border border-input bg-card px-2 text-sm"
            data-testid="onboarding-language"
          >
            <option value="ko">한국어</option>
            <option value="en">English</option>
          </select>
        </label>
      </header>
      <main className="mx-auto max-w-xl px-6 pb-16">{children}</main>
    </div>
  );
}

function Card({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl border bg-card p-8 shadow-sm">{children}</div>;
}

function Steps({ labels, current }: { labels: string[]; current: number }) {
  const { m } = useI18n();
  return (
    <div className="mb-6">
      <p className="sr-only">{m.common.step(current + 1, labels.length)}</p>
      <ol className="flex gap-2" aria-hidden>
        {labels.map((label, i) => (
          <li key={label} className="flex-1">
            <div className={cn('h-1 rounded-full bg-border', i <= current && 'bg-primary')} />
            <p className={cn('mt-1.5 text-xs text-muted-foreground', i === current && 'font-medium text-foreground')}>{label}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Heading({ title, desc }: { title: string; desc?: string }) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-semibold">{title}</h1>
      {desc && <p className="mt-2 text-sm text-muted-foreground">{desc}</p>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------

export function OnboardingStart() {
  const { m } = useI18n();
  const dev = useDevControls();
  const { navigate } = useRouter();
  return (
    <Card>
      <Heading title={m.onboarding.start.title} desc={m.onboarding.start.subtitle} />
      <Notice tone="caution" className="mb-6">
        {dev ? m.onboarding.demoNotice : m.onboarding.realNotice}
      </Notice>
      <div className="grid gap-3">
        <ChoiceButton
          icon={<Plus className="size-5" aria-hidden />}
          title={m.onboarding.start.create}
          desc={m.onboarding.start.createDesc}
          onClick={() => navigate('/create')}
          primary
          testId="onboarding-create"
        />
        <ChoiceButton
          icon={<Download className="size-5" aria-hidden />}
          title={m.onboarding.start.import}
          desc={m.onboarding.start.importDesc}
          onClick={() => navigate('/import')}
          testId="onboarding-import"
        />
      </div>
    </Card>
  );
}

function ChoiceButton({
  icon,
  title,
  desc,
  onClick,
  primary,
  testId,
}: {
  icon: ReactNode;
  title: string;
  desc: string;
  onClick: () => void;
  primary?: boolean;
  testId: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-testid={testId}
      className={cn(
        'flex items-center gap-4 rounded-xl border p-4 text-left transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
        primary ? 'border-primary bg-primary text-primary-foreground hover:bg-primary/90' : 'bg-card hover:bg-accent',
      )}
    >
      <span className={cn('flex size-10 items-center justify-center rounded-lg', primary ? 'bg-primary-foreground/15' : 'bg-muted')}>
        {icon}
      </span>
      <span>
        <span className="block font-semibold">{title}</span>
        <span className={cn('block text-sm', primary ? 'text-primary-foreground/80' : 'text-muted-foreground')}>{desc}</span>
      </span>
    </button>
  );
}

// ---------------------------------------------------------------------------
// Password step (shared)
// ---------------------------------------------------------------------------

function PasswordStep({ onSubmit, busy, error }: { onSubmit: (password: string) => void; busy: boolean; error: string | null }) {
  const { m } = useI18n();
  const dev = useDevControls();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [ack, setAck] = useState(false);
  const [touched, setTouched] = useState(false);
  const p = m.onboarding.password;

  const tooShort = password.length < MIN_PASSWORD;
  const mismatch = password !== confirm;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (tooShort || mismatch || !ack) return;
    onSubmit(password);
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Heading title={p.title} desc={p.desc} />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="new-password">{p.newPassword}</Label>
        <PasswordInput
          id="new-password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-invalid={touched && tooShort}
          aria-describedby="password-rule"
          data-testid="new-password"
        />
        <p id="password-rule" className="text-xs text-muted-foreground">
          {p.rule}
        </p>
        <FormError>{touched && tooShort ? p.tooShort : null}</FormError>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="confirm-password">{p.confirmPassword}</Label>
        <PasswordInput
          id="confirm-password"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          aria-invalid={touched && mismatch}
          data-testid="confirm-password"
        />
        <FormError>{touched && !tooShort && mismatch ? p.mismatch : null}</FormError>
      </div>
      <label className="flex items-start gap-2 text-sm">
        <Checkbox checked={ack} onChange={(e) => setAck(e.target.checked)} data-testid="password-ack" />
        <span>{p.ack}</span>
      </label>
      {dev && <Notice>{p.demoHint(dev.demoPassword)}</Notice>}
      <FormError>{error}</FormError>
      <Button type="submit" size="lg" disabled={busy || !ack} data-testid="password-next">
        {m.common.next}
      </Button>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Create flow: password -> phrase -> verify -> done
// ---------------------------------------------------------------------------

type CreateStep = 'password' | 'phrase' | 'verify' | 'done';

export function CreateWalletFlow() {
  const { m } = useI18n();
  const client = useWalletClient();
  const { navigate } = useRouter();
  const [step, setStep] = useState<CreateStep>('password');
  const [draft, setDraft] = useState<NewWalletDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const stepIndex = { password: 0, phrase: 1, verify: 2, done: 3 }[step];

  const create = async (password: string) => {
    setBusy(true);
    setError(null);
    try {
      setDraft(await client.createWallet({ password }));
      setStep('phrase');
    } catch (err) {
      setError(errorText(m, err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <Steps labels={m.onboarding.stepsCreate} current={stepIndex} />
      {step === 'password' && <PasswordStep onSubmit={create} busy={busy} error={error} />}
      {step === 'phrase' && draft && <PhraseStep draft={draft} onNext={() => setStep('verify')} />}
      {step === 'verify' && draft && (
        <VerifyStep
          draftId={draft.draftId}
          onBack={() => setStep('phrase')}
          onDone={async () => {
            await client.completeWalletCreation(draft.draftId);
            setDraft(null);
            setStep('done');
          }}
        />
      )}
      {step === 'done' && <DoneStep title={m.onboarding.done.createdTitle} />}
      {step === 'password' && (
        <Button variant="link" className="mt-2 px-0" onClick={() => navigate('/')}>
          {m.common.back}
        </Button>
      )}
    </Card>
  );
}

function PhraseStep({ draft, onNext }: { draft: NewWalletDraft; onNext: () => void }) {
  const { m } = useI18n();
  const [revealed, setRevealed] = useState(false);
  const [ack, setAck] = useState(false);
  const p = m.onboarding.phrase;
  return (
    <div className="flex flex-col gap-4">
      <Heading title={p.title} desc={p.desc} />
      {draft.isDemo && (
        <Notice tone="caution" title={<DemoBadge />}>
          {p.demoBanner}
        </Notice>
      )}
      <WordGrid words={draft.words} isDemo={draft.isDemo} revealLabel={p.reveal} revealHint={p.revealHint} onReveal={() => setRevealed(true)} />
      <ul className="space-y-1.5 text-sm">
        {p.tips.map((tip) => (
          <li key={tip} className="flex gap-2">
            <ShieldAlert className="mt-0.5 size-4 shrink-0 text-danger-strong" aria-hidden />
            {tip}
          </li>
        ))}
      </ul>
      <label className="flex items-start gap-2 text-sm">
        <Checkbox checked={ack} onChange={(e) => setAck(e.target.checked)} disabled={!revealed} data-testid="phrase-ack" />
        <span className={cn(!revealed && 'text-muted-foreground')}>{p.ack}</span>
      </label>
      <Button size="lg" onClick={onNext} disabled={!revealed || !ack} data-testid="phrase-next">
        {m.common.next}
      </Button>
    </div>
  );
}

function VerifyStep({ draftId, onBack, onDone }: { draftId: string; onBack: () => void; onDone: () => Promise<void> }) {
  const { m } = useI18n();
  const client = useWalletClient();
  const [challenge, setChallenge] = useState<BackupChallenge | null>(null);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const v = m.onboarding.verify;

  useEffect(() => {
    let cancelled = false;
    client.getBackupChallenge(draftId).then(
      (c) => !cancelled && setChallenge(c),
      (err: unknown) => !cancelled && setError(errorText(m, err)),
    );
    return () => {
      cancelled = true;
    };
  }, [client, draftId, m]);

  if (!challenge) return error ? <FormError>{error}</FormError> : <LoadingState />;
  const complete = challenge.questions.every((q) => answers[q.position]);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const ok = await client.verifyBackup(
        draftId,
        challenge.questions.map((q) => ({ position: q.position, word: answers[q.position] ?? '' })),
      );
      if (!ok) {
        setError(v.wrong);
        setAnswers({});
        return;
      }
      await onDone();
    } catch (err) {
      setError(errorText(m, err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <Heading title={v.title} desc={v.desc} />
      {challenge.questions.map((q) => (
        <fieldset key={q.position} className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-medium">{v.question(q.position)}</legend>
          <div className="grid grid-cols-3 gap-2" role="radiogroup">
            {q.options.map((word) => {
              const selected = answers[q.position] === word;
              return (
                <button
                  key={word}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setAnswers((a) => ({ ...a, [q.position]: word }))}
                  className={cn(
                    'rounded-md border px-3 py-2 font-mono text-sm hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
                    selected && 'border-primary bg-accent font-semibold',
                  )}
                  data-testid={`verify-${q.position}-${word}`}
                >
                  {word}
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}
      <FormError>{error}</FormError>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" size="lg" onClick={onBack}>
          {v.showAgain}
        </Button>
        <Button size="lg" onClick={submit} disabled={!complete || busy} data-testid="verify-submit">
          {m.common.confirm}
        </Button>
      </div>
    </div>
  );
}

function DoneStep({ title, note }: { title: string; note?: ReactNode }) {
  const { m } = useI18n();
  const platform = usePlatform();
  return (
    <div className="flex flex-col items-center gap-3 py-6 text-center" data-testid="onboarding-done">
      <CircleCheck className="size-12 text-success" aria-hidden />
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="text-sm text-muted-foreground">{m.onboarding.done.desc}</p>
      {note && (
        <p className="text-sm" aria-live="polite" data-testid="account-discovery">
          {note}
        </p>
      )}
      <Button size="lg" className="mt-4" onClick={() => void platform.closeCurrentPage()}>
        {m.onboarding.done.closeTab}
      </Button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Import flow: phrase -> password -> done
// ---------------------------------------------------------------------------

type ImportStep = 'phrase' | 'password' | 'done';

export function ImportWalletFlow() {
  const { m } = useI18n();
  const client = useWalletClient();
  const { navigate } = useRouter();
  const [step, setStep] = useState<ImportStep>('phrase');
  // Held only in component state while the flow is open; never put in the URL or storage.
  const [words, setWords] = useState<string[]>(() => Array(12).fill(''));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Other accounts this phrase already used, found after the import. */
  const [discovery, setDiscovery] = useState<'searching' | AccountDiscovery | null>(null);
  const stepIndex = { phrase: 0, password: 1, done: 2 }[step];

  const finish = async (password: string) => {
    setBusy(true);
    setError(null);
    try {
      await client.importWallet({ words, password });
      setWords(Array(12).fill(''));
      setStep('done');
      setDiscovery('searching');
      client.discoverAccounts().then(setDiscovery, () => setDiscovery(null));
    } catch (err) {
      setError(errorText(m, err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <Steps labels={m.onboarding.stepsImport} current={stepIndex} />
      {step === 'phrase' && (
        <>
          <PhraseInputStep words={words} onChange={setWords} onNext={() => setStep('password')} />
          <Button variant="link" className="mt-2 px-0" onClick={() => navigate('/')}>
            {m.common.back}
          </Button>
        </>
      )}
      {step === 'password' && (
        <>
          <PasswordStep onSubmit={finish} busy={busy} error={error} />
          <Button variant="link" className="mt-2 px-0" onClick={() => setStep('phrase')}>
            {m.common.back}
          </Button>
        </>
      )}
      {step === 'done' && (
        <DoneStep
          title={m.onboarding.done.importedTitle}
          note={
            discovery === 'searching'
              ? m.onboarding.done.searching
              : discovery && discovery.added.length > 0
                ? m.onboarding.done.found(discovery.added.length)
                : discovery && !discovery.complete
                  ? m.onboarding.done.searchIncomplete
                  : null
          }
        />
      )}
    </Card>
  );
}

/**
 * Recovery phrase entry.
 * One box per word, masked by default (password inputs are not saved for session
 * restore the way text inputs are), with autocomplete, spellcheck, autocorrect and
 * autocapitalize off, and password-manager hints off.
 */
function PhraseInputStep({ words, onChange, onNext }: { words: string[]; onChange: (w: string[]) => void; onNext: () => void }) {
  const { m } = useI18n();
  const dev = useDevControls();
  const [visible, setVisible] = useState(false);
  const [touched, setTouched] = useState(false);
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const i = m.onboarding.import;
  const valid = words.every((w) => WORD_RE.test(w));

  const setCount = (n: number) => onChange(Array.from({ length: n }, (_, k) => words[k] ?? ''));

  const setWord = (index: number, value: string) => {
    const next = [...words];
    next[index] = value.trim().toLowerCase();
    onChange(next);
  };

  const onPaste = (index: number, e: ClipboardEvent<HTMLInputElement>) => {
    const parts = e.clipboardData.getData('text').trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (parts.length < 2) return;
    e.preventDefault();
    const size = parts.length > 12 ? 24 : words.length;
    const next = Array.from({ length: size }, (_, k) => words[k] ?? '');
    parts.slice(0, size - index).forEach((word, k) => (next[index + k] = word));
    onChange(next);
  };

  const next = () => {
    setTouched(true);
    if (valid) onNext();
  };

  return (
    <div className="flex flex-col gap-4">
      <Heading title={i.title} desc={i.desc} />
      <Notice tone="danger">{dev ? i.demoWarning : i.realWarning}</Notice>
      <div className="flex flex-wrap items-center gap-2">
        <div role="radiogroup" className="inline-flex rounded-md border p-0.5">
          {[12, 24].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={words.length === n}
              onClick={() => setCount(n)}
              className={cn('rounded px-3 py-1 text-sm', words.length === n && 'bg-primary text-primary-foreground')}
            >
              {i.wordCount(n)}
            </button>
          ))}
        </div>
        <div className="flex-1" />
        <Button variant="ghost" size="sm" onClick={() => setVisible((v) => !v)} aria-pressed={visible}>
          {visible ? <EyeOff /> : <Eye />}
          {visible ? i.hideWords : i.showWords}
        </Button>
      </div>
      <form
        autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault();
          next();
        }}
        className="grid grid-cols-3 gap-2"
        data-testid="phrase-inputs"
      >
        {words.map((word, k) => (
          <label key={k} className="flex items-center gap-1.5 rounded-md border border-input bg-card px-2 focus-within:ring-[3px] focus-within:ring-ring/40">
            <span className="w-5 text-right text-xs text-muted-foreground">{k + 1}</span>
            <input
              ref={(el) => {
                refs.current[k] = el;
              }}
              type={visible ? 'text' : 'password'}
              value={word}
              onChange={(e) => setWord(k, e.target.value)}
              onPaste={(e) => onPaste(k, e)}
              aria-label={i.word(k + 1)}
              aria-invalid={touched && !WORD_RE.test(word)}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              data-1p-ignore="true"
              data-lpignore="true"
              data-form-type="other"
              className="h-9 w-full min-w-0 bg-transparent font-mono text-sm outline-none"
            />
          </label>
        ))}
      </form>
      <FormError>{touched && !valid ? i.invalid : null}</FormError>
      <div className="flex flex-wrap gap-2">
        {dev && (
          <Button variant="outline" size="sm" onClick={() => onChange([...dev.demoWords])} data-testid="fill-demo">
            {i.fillDemo}
          </Button>
        )}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            onChange(Array(words.length).fill(''));
            refs.current[0]?.focus();
          }}
        >
          {i.clear}
        </Button>
      </div>
      <Button size="lg" onClick={next} data-testid="phrase-input-next">
        {m.common.next}
      </Button>
    </div>
  );
}
