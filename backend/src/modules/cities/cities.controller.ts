import type { Request, Response, NextFunction } from 'express'
import { citiesService } from './cities.service'

export class CitiesController {
  async list(_req: Request, res: Response, next: NextFunction) {
    try {
      const cities = await citiesService.findAll()
      res.status(200).json(cities)
    } catch (err) {
      next(err)
    }
  }
}

export const citiesController = new CitiesController()
