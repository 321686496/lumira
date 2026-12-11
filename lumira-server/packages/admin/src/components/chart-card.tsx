// src/components/chart-card.tsx
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export function ChartCard({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn('p-5 md:p-6', className)}>
      <div className="mb-4">
        <h3 className="text-left text-sm font-semibold text-foreground">{title}</h3>
        {description && (
          <p className="mt-1 text-left text-[11px] text-subtle">{description}</p>
        )}
      </div>
      {children}
    </Card>
  );
}
