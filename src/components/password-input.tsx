import { Eye, EyeOff } from 'lucide-react';
import { useState, type ComponentProps } from 'react';
import { useI18n } from '@/i18n';
import { Button } from './ui/button';
import { Input } from './ui/input';

/** Password field with a show/hide toggle. Value stays in React state only. */
export function PasswordInput({
  autoComplete = 'current-password',
  ...props
}: Omit<ComponentProps<typeof Input>, 'type'>) {
  const { m } = useI18n();
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Input
        {...props}
        type={visible ? 'text' : 'password'}
        autoComplete={autoComplete}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        className="pr-10"
      />
      <Button
        variant="ghost"
        size="icon-sm"
        className="absolute top-1 right-1"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? m.common.hide : m.common.show}
        aria-pressed={visible}
      >
        {visible ? <EyeOff /> : <Eye />}
      </Button>
    </div>
  );
}
