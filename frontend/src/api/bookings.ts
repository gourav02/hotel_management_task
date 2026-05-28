import apiClient from './axios';
import type { PaginatedResponse } from './users';
import type { User } from './users';
import type { Hotel } from './hotels';

export const BookingStatus = {
  CONFIRMED: 0,
  CANCELLED: 1,
  COMPLETED: 2,
} as const;

export type BookingStatusType = (typeof BookingStatus)[keyof typeof BookingStatus];

export const BookingStatusLabel: Record<number, string> = {
  [BookingStatus.CONFIRMED]: 'Confirmed',
  [BookingStatus.CANCELLED]: 'Cancelled',
  [BookingStatus.COMPLETED]: 'Completed',
};

export interface Booking {
  _id: string;
  userId: User | string;
  hotelId: Hotel | string;
  checkInDate: string;
  numberOfGuests: number;
  status: BookingStatusType;
  bookingDate: string;
  specialRequests?: string;
  createdAt: string;
  updatedAt: string;
}

export interface BookingListParams {
  userId?: string;
  hotelId?: string;
  status?: string;
  checkInFrom?: string;
  checkInTo?: string;
  download?: boolean;
  page?: number;
  limit?: number;
  sortField?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface CreateBookingPayload {
  userId: string;
  hotelId: string;
  checkInDate: string;
  guestCount: number;
  requirements?: string;
}

export const getBookings = async (
  params: BookingListParams
): Promise<PaginatedResponse<Booking> | { data: Booking[] }> => {
  const res = await apiClient.get('/bookings/getBookings', { params });
  return res.data;
};

export const createBooking = async (payload: CreateBookingPayload): Promise<{ data: Booking }> => {
  const res = await apiClient.post('/bookings/createBooking', payload);
  return res.data;
};

export const cancelBooking = async (bookingId: string): Promise<{ message: string; data: Booking }> => {
  const res = await apiClient.post(`/bookings/${bookingId}/cancel`);
  return res.data;
};
