import { queryOptions } from '@tanstack/react-query';
import api from './axiosClient';
import { queryKeys } from './queryClient';

interface RoomImage {
  id: number;
  imageUrl: string;
  isCover: boolean;
}

interface Amenity {
  id: number;
  amenityName: string;
  amenityIcon: string;
}

interface Room {
  id: number;
  landlordId: number;
  landlordName: string;
  landlordAvatar?: string;
  landlordPhone: string | null;
  landlordContactUnlocked: boolean;
  landlordVerified: boolean;
  landlordReputationScore: number;
  roomName: string;
  sampleListing?: boolean;
  address: string;
  area: number;
  price: number;
  description: string;
  status: string;
  amenities: Amenity[];
  images: RoomImage[];
  ratingAverage: number;
  ratingCount: number;
  latitude?: number;
  longitude?: number;
  roomType?: string;
  maxCapacity?: number;
  floorNumber?: number;
  depositAmount?: number;
  electricityPrice?: number;
  waterPrice?: number;
  internetPrice?: number;
  cleaningFee?: number;
  parkingFee?: number;
  createdAt: string;
}

export function roomDetailOptions(id: string | number, viewerId?: number) {
  return queryOptions({
    queryKey: [...queryKeys.roomDetail(id), viewerId ?? 'guest'],
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    queryFn: ({ signal }) => api.get<Room>(`/rooms/${id}`, { signal }).then(r => r.data),
  });
}
