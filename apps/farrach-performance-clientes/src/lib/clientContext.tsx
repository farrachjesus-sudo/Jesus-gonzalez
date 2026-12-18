import { createContext, useContext } from 'react';
import type { BusinessSettings, Client } from '@farrach/shared';

export type ClientCtx = { client: Client | null; settings: BusinessSettings | null; reload: () => void };
export const ClientContext = createContext<ClientCtx>({ client: null, settings: null, reload: () => {} });
export const useClient = () => useContext(ClientContext);
