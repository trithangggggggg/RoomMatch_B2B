export interface User {
  id: number;
  fullName: string;
  email: string;
  phoneNumber: string;
  role: 'ADMIN' | 'LANDLORD' | 'TENANT';
  avatar?: string | null;
  ekycStatus?: string;
  dob?: string;
  hktt?: string;
  idCardNumber?: string;
  idCardDate?: string;
  idCardPlace?: string;
}

export interface RoomImage {
  id: number;
  imageUrl: string;
  isCover: boolean;
}

export interface Amenity {
  id: number;
  amenityName: string;
  amenityIcon?: string;
}

export interface Room {
  id: number;
  landlordId: number;
  landlordName: string;
  landlordPhone: string | null;
  landlordContactUnlocked: boolean;
  roomName: string;
  address: string;
  area: number;
  price: number;
  description: string;
  latitude: number;
  longitude: number;
  roomType?: string;
  maxCapacity?: number;
  floorNumber?: number;
  roomNumber?: string;
  depositAmount?: number;
  electricityPrice?: number;
  waterPrice?: number;
  internetPrice?: number;
  cleaningFee?: number;
  parkingFee?: number;
  status: 'DRAFT' | 'PENDING' | 'DISPLAYING' | 'RENTED' | 'INACTIVE' | 'TEMPORARILY_HIDDEN';
  amenities: Amenity[];
  images: RoomImage[];
  ratingAverage: number;
  ratingCount: number;
  createdAt: string;
}

export interface Review {
  id: number;
  tenant: {
    fullName: string;
    email: string;
    avatar?: string;
  };
  rating: number;
  comment: string;
  replyContent?: string;
  createdAt: string;
  repliedAt?: string;
}

export interface RentalRequest {
  id: number;
  room: {
    id: number;
    roomName: string;
    price: number;
    address: string;
  };
  tenant: {
    fullName: string;
    phoneNumber: string;
    email: string;
    avatar?: string;
  };
  message?: string;
  preferredViewingTime?: string;
  status: string;
  rejectReason?: string;
  createdAt: string;
}

export interface Notification {
  id: number;
  title: string;
  content: string;
  isRead: boolean;
  createdAt: string;
}

export interface Report {
  id: number;
  reporter: {
    fullName: string;
    email: string;
  };
  room: {
    id: number;
    roomName: string;
    address: string;
  };
  reason: string;
  status: string;
  processingNote?: string;
  createdAt: string;
}
