import { Router, type IRouter } from 'express'
import { citiesController } from './cities.controller'

export const citiesRouter: IRouter = Router()

/**
 * @swagger
 * /api/cities:
 *   get:
 *     summary: Get all available cities
 *     tags: [Cities]
 *     responses:
 *       200:
 *         description: List of cities ordered by name
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   id:
 *                     type: string
 *                     format: uuid
 *                   name:
 *                     type: string
 *                     example: Dakar
 *                   country:
 *                     type: string
 *                     example: Senegal
 */
citiesRouter.get(
  '/',
  (req, res, next) => citiesController.list(req, res, next)
)
