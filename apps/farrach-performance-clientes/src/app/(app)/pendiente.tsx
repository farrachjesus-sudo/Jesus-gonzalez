import { PendingAccount } from '@/components/PendingAccount';
import { useClient } from '@/lib/clientContext';

export default function Pendiente() {
  const { client, reload } = useClient();
  return <PendingAccount client={client} onRefresh={reload} />;
}
