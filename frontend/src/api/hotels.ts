import apiClient from './axios';
import type { PaginatedResponse } from './users';

export interface Hotel {
  _id: string;
  name: string;
  location: string;
  cityId: { _id: string; name: string } | string;
  stateId: { _id: string; name: string } | string;
  rating: number;
  amenities: string[];
  pricePerNight: number;
  description?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface HotelListParams {
  search?: string;
  stateId?: string;
  cityId?: string;
  rating?: number | string;
  isActive?: string;
  page?: number;
  limit?: number;
  sortField?: string;
  sortOrder?: 'asc' | 'desc';
}

export const getHotelList = async (params: HotelListParams): Promise<PaginatedResponse<Hotel>> => {
  const res = await apiClient.get('/hotels/getHotelList', { params });
  return res.data;
};
