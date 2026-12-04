import { Wallet } from 'lucide-react';
import { Notice } from '@/components/notice';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/i18n';
import { usePlatform } from '@/platform/context';
import { useRouter } from '@/router';
import { useDevControls } from '@/wallet/context';

export function WelcomeScreen() {
  const { m } = useI18n();
  const dev = useDevControls();
  const platform = usePlatform();
  const { navigate } = useRouter();

  const start = async () => {
    await platform.openOnboarding();
    await platform.closeCurrentPage();
  };

  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 px-6 text-center">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
        <Wallet className="size-7" aria-hidden />
      </span>
      <h1 className="text-lg font-semibold">{m.welcome.title}</h1>
      <p className="text-sm text-muted-foreground">{m.welcome.body}</p>
      <Notice tone="caution" className="text-left">
        {dev ? m.onboarding.demoNotice : m.onboarding.realNotice}
      </Notice>
      <Button size="lg" className="w-full" onClick={start} data-testid="welcome-start">
        {m.welcome.start}
      </Button>
      <Button variant="link" size="sm" onClick={() => navigate('/dev')}>
        {m.settings.dev}
      </Button>
    </div>
  );
}
