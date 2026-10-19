'use client';
import { createContext, useContext } from 'react';
import type { Role } from '@/lib/types';

export type AuthUser = { id: string; email: string | null; role: Role };
const AuthContext = createContext<AuthUser | null>(null);

export function AuthProvider({ user, children }: { user: AuthUser | null; children: React.ReactNode }) {
  return <AuthContext.Provider value={user}>{children}</AuthContext.Provider>;
}

export function useAuthUser(): AuthUser | null {
  return useContext(AuthContext);
}