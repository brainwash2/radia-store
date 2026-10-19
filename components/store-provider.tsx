'use client';

import React from 'react';
import { AuthProvider, type AuthUser } from '@/components/auth/auth-provider';

export function StoreProvider({
  user,
  children,
}: {
  user: AuthUser | null;
  children: React.ReactNode;
}) {
  return <AuthProvider user={user}>{children}</AuthProvider>;
}