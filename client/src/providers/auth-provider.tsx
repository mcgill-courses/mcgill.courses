import { useQuery } from '@tanstack/react-query';
import { PropsWithChildren, createContext, useEffect } from 'react';
import { toast } from 'sonner';

import { api } from '../lib/api';
import type { User } from '../lib/types';

export const AuthContext = createContext<User | undefined>(undefined);

const AuthProvider = ({ children }: PropsWithChildren) => {
  const { data, isError, isPending } = useQuery({
    queryKey: ['user'],
    queryFn: ({ signal }) => api.getUser(signal),
    networkMode: 'always',
    retry: false,
    staleTime: Infinity,
  });

  useEffect(() => {
    if (isError) toast.error('Failed to fetch user');
  }, [isError]);

  if (isPending) return null;

  return (
    <AuthContext.Provider value={data?.user ?? undefined}>
      {children}
    </AuthContext.Provider>
  );
};

export default AuthProvider;
