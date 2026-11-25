import { FlaskConical } from 'lucide-react';
import { useI18n } from '@/i18n';
import { Badge } from './ui/badge';

export function DemoBadge({ className }: { className?: string }) {
  const { m } = useI18n();
  return (
    <Badge variant="demo" className={className}>
      <FlaskConical aria-hidden />
      {m.common.demoData}
    </Badge>
  );
}
