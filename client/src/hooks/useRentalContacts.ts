import { useQuery } from '@tanstack/react-query';
import api from '../apis/axiosClient';
import { useAuth } from '../store/AuthContext';

export interface RentalContact {
  contractId: number;
  roomId: number;
  roomName: string;
  monthlyRent: number;
  partnerId: number;
  partnerName: string;
  nickname?: string;
}

export const contactsPath = '/v1/contracts/active-contacts';

export function useRentalContacts(enabled = true) {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: ['portal', 'contracts', user?.id, contactsPath],
    enabled: enabled && (user?.role === 'TENANT' || user?.role === 'LANDLORD'),
    queryFn: async ({ signal }) => (await api.get<RentalContact[]>(contactsPath, { signal })).data,
    staleTime: 30_000,
  });
  const contacts = Array.isArray(query.data) ? query.data : [];
  const names = new Map(contacts.map(c => [c.partnerId, c.nickname]));
  return { contacts, names, failed: query.isError, retry: query.refetch };
}
