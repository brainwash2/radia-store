'use client';

import React from 'react';
import { AuthProvider, type AuthUser } from '@/components/auth/auth-provider';
import { QueryProvider } from '@/components/query-provider';

export function StoreProvider({
  user,
  children,
}: {
  user: AuthUser | null;
  children: React.ReactNode;
}) {
  return (
    <QueryProvider>
      <AuthProvider user={user}>{children}</AuthProvider>
    </QueryProvider>
  );
}
