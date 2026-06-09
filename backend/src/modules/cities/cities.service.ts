import { prisma } from '../../lib/prisma'

export class CitiesService {
  async findAll() {
    return prisma.city.findMany({
      orderBy: { name: 'asc' },
      select: { id: true, name: true, country: true },
    })
  }
}

export const citiesService = new CitiesService()
