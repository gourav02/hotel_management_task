import apiClient from './axios';

export interface StateItem {
  _id: string;
  name: string;
}

export interface CityItem {
  _id: string;
  name: string;
  state?: string;
}

export const getStates = async (): Promise<StateItem[]> => {
  const res = await apiClient.get('/state');
  return res.data.data;
};

export const getCities = async (stateId?: string): Promise<CityItem[]> => {
  const res = await apiClient.get('/city', { params: stateId ? { stateId } : {} });
  return res.data.data;
};
