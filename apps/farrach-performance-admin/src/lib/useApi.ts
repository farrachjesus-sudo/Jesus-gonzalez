import { useMemo } from 'react';
import { useSessionUser } from '@farrach/shared';
import { adminApi } from './api';

export function useApi() {
  const { client, userId } = useSessionUser();
  return useMemo(() => adminApi(client, userId), [client, userId]);
}
