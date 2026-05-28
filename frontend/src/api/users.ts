import apiClient from './axios';

export interface User {
  _id: string;
  name: string;
  email: string;
  phone: string;
  address?: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserListParams {
  search?: string;
  page?: number;
  limit?: number;
  sortField?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export const getUserList = async (params: UserListParams): Promise<PaginatedResponse<User>> => {
  const res = await apiClient.get('/users/getUserList', { params });
  return res.data;
};
