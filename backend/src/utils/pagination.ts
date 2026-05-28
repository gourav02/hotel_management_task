import { Request } from 'express';

export interface PaginationParams {
  page: number;
  limit: number;
  skip: number;
  sortField: string;
  sortOrder: 1 | -1;
}

export const getPaginationParams = (req: Request, defaultSort = 'createdAt'): PaginationParams => {
  const page = Math.max(1, parseInt(req.query.page as string) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 10));
  const skip = (page - 1) * limit;
  const sortField = (req.query.sortField as string) || defaultSort;
  const sortOrder: 1 | -1 = (req.query.sortOrder as string) === 'asc' ? 1 : -1;
  return { page, limit, skip, sortField, sortOrder };
};

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export const buildPaginatedResponse = <T>(
  data: T[],
  total: number,
  page: number,
  limit: number
): PaginatedResponse<T> => ({
  data,
  pagination: {
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  },
});
