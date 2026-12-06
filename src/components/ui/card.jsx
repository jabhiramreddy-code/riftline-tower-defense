import { cn } from '@/lib/utils';

export function Card({ className, as: Component = 'section', ...props }) {
  return <Component data-slot="card" className={cn('rounded-xl border border-border bg-card text-card-foreground', className)} {...props} />;
}
