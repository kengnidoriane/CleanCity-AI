import { prisma } from '../../lib/prisma'
import { callOptimizeRoute } from '../../lib/ai-client'
import { sendPushNotification } from '../../lib/notifications'
import type { OptimizeRouteInput, AssignRouteInput } from './routes.schema'

export class RoutesService {
  async optimize(input: OptimizeRouteInput, companyId: string) {
    const result = await callOptimizeRoute(input.stops)

    return prisma.collectionRoute.create({
      data: {
        companyId,
        // Initialize collected:false on each stop — updated as driver completes them
        stopSequence: result.orderedStops.map((s: Record<string, unknown>) => ({ ...s, collected: false })),
        totalDistanceKm: result.totalDistanceKm,
        estimatedDurationMin: result.estimatedDurationMin,
        status: 'DRAFT',
      },
    })
  }

  async assign(routeId: string, input: AssignRouteInput, companyId: string) {
    const route = await prisma.collectionRoute.findUnique({ where: { id: routeId } })
    if (!route) throw { status: 404, message: 'Route not found' }

    const truck = await prisma.truck.findUnique({ where: { id: input.truckId } })
    if (!truck) throw { status: 404, message: 'Truck not found' }
    if (truck.companyId !== companyId) throw { status: 403, message: 'Truck does not belong to your company' }

    const stops = route.stopSequence as Array<{ reportId: string; reportIds: string[] }>
    const allReportIds = stops.flatMap(s => s.reportIds ?? [s.reportId])

    // Atomic: route + truck + all reports updated together or not at all
    return prisma.$transaction(async (tx) => {
      const updatedRoute = await tx.collectionRoute.update({
        where: { id: routeId },
        data: { truckId: input.truckId, status: 'ACTIVE' },
      })

      await tx.truck.update({
        where: { id: input.truckId },
        data: { activeRouteId: routeId, isActive: true, completionPercent: 0 },
      })

      await tx.wasteReport.updateMany({
        where: { id: { in: allReportIds } },
        data: { status: 'ASSIGNED', companyId },
      })

      return updatedRoute
    })
  }

  async completeStop(routeId: string, stopIndex: number) {
    const route = await prisma.collectionRoute.findUnique({ where: { id: routeId } })
    if (!route) throw { status: 404, message: 'Route not found' }

    const stops = route.stopSequence as Array<{
      reportId: string
      reportIds: string[]
      lat: number
      lng: number
      severity: string
      collected: boolean
    }>

    if (stopIndex < 0 || stopIndex >= stops.length) {
      throw { status: 400, message: `Stop index ${stopIndex} is out of range (0-${stops.length - 1})` }
    }

    stops[stopIndex]!.collected = true

    const collectedCount = stops.filter(s => s.collected).length
    const completionPercent = Math.round((collectedCount / stops.length) * 100)
    const allCollected = collectedCount === stops.length
    const reportIds = stops[stopIndex]!.reportIds ?? [stops[stopIndex]!.reportId]

    // Atomic: report status + route progress + truck state updated together
    const { report, updatedRoute } = await prisma.$transaction(async (tx) => {
      const report = await tx.wasteReport.update({
        where: { id: reportIds[0] },
        data: { status: 'COLLECTED', collectedAt: new Date() },
      })

      const updatedRoute = await tx.collectionRoute.update({
        where: { id: routeId },
        data: {
          stopSequence: stops,
          ...(allCollected && { status: 'COMPLETED' }),
        },
      })

      if (route.truckId) {
        await tx.truck.update({
          where: { id: route.truckId },
          data: {
            completionPercent,
            ...(allCollected && { isActive: false, activeRouteId: null }),
          },
        })
      }

      return { report, updatedRoute }
    })

    // Push notification is fire-and-forget — failure must not affect the collection result
    prisma.user.findUnique({
      where: { id: report.userId },
      select: { pushToken: true },
    }).then((citizen: { pushToken: string | null } | null) => {
      if (citizen?.pushToken) {
        const date = report.createdAt.toLocaleDateString('en-GB')
        sendPushNotification(
          citizen.pushToken,
          `Your waste report from ${date} has been collected. Thank you!`
        ).catch((_err: unknown) => { /* non-blocking */ })
      }
    }).catch(() => { /* non-blocking */ })

    return { ...updatedRoute, completionPercent }
  }

  async findById(routeId: string) {
    const route = await prisma.collectionRoute.findUnique({ where: { id: routeId } })
    if (!route) throw { status: 404, message: 'Route not found' }
    return route
  }
}

export const routesService = new RoutesService()
