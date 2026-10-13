import * as React from 'react';
import { cn } from '@/lib/utils';

export function Badge({ className, style, ...props }: React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn('inline-flex max-w-full items-center truncate rounded-full border border-ink-600 bg-ink-800 px-2 py-0.5 text-[10px] font-medium text-ink-200', className)}
      style={style}
      {...props}
    />
  );
}
