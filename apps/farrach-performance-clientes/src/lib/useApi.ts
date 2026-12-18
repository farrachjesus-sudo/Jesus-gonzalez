import { useMemo } from 'react';
import { useSessionUser } from '@farrach/shared';
import { clientApi } from './api';

export function useApi() {
  const { client, userId } = useSessionUser();
  return useMemo(() => clientApi(client, userId), [client, userId]);
}
