// src/app/(auth)/login/login-form.tsx
'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { loginAction } from '@/actions/login';
import { useT } from '@/lib/i18n/provider';
import { ArrowRight } from '@phosphor-icons/react/dist/csr/ArrowRight';
import { LockKey } from '@phosphor-icons/react/dist/csr/LockKey';
import { SpinnerGap } from '@phosphor-icons/react/dist/csr/SpinnerGap';
import { cn } from '@/lib/utils';

export default function LoginForm({ redirectTo }: { redirectTo?: string }) {
  const t = useT();
  const [token, setToken] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!token.trim()) {
      setError(t('login.required'));
      return;
    }
    startTransition(async () => {
      const result = await loginAction(token, redirectTo);
      if (result?.error) {
        setError(result.error);
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="adminToken" className="block text-left text-sm font-medium">
          {t('login.token')}
        </Label>
        <div className="relative">
          <LockKey
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-subtle"
            aria-hidden
          />
          <Input
            id="adminToken"
            type="password"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder={t('login.placeholder')}
            autoComplete="current-password"
            required
            autoFocus
            className="h-11 pl-9"
          />
        </div>
      </div>
      {error && (
        <p
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          role="alert"
        >
          {error}
        </p>
      )}
      <Button
        type="submit"
        disabled={isPending || !token}
        className={cn('h-11 w-full gap-2 text-sm font-medium')}
      >
        {isPending ? (
          <>
            <SpinnerGap size={16} className="animate-spin" aria-hidden />
            {t('login.submitting')}
          </>
        ) : (
          <>
            {t('login.submit')}
            <ArrowRight size={16} aria-hidden />
          </>
        )}
      </Button>
    </form>
  );
}
