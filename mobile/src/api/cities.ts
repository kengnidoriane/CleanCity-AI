import { apiClient } from './client'

export interface City {
  id: string
  name: string
  country: string
}

export async function getCities(): Promise<City[]> {
  const res = await apiClient.get<City[]>('/api/cities')
  return res.data
}
