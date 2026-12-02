import { AppError, ForbiddenError, HttpStatusCode } from '@/errors'
import { NextFunction, Request, RequestHandler, Response } from 'express'

export const planEnforcement = (requiredPlanKey: string): RequestHandler => {
	return async (_req: Request, res: Response, next: NextFunction) => {
		try {
			const { job } = res.locals
			if (!job) {
				throw new AppError(
					'`planEnforcement` requires `jobMiddleware`',
					HttpStatusCode.INTERNAL_SERVER_ERROR
				)
			}

			const membership = job.getUser().membership
			if (!membership) {
				throw new ForbiddenError('An active membership is required')
			}
			if (membership.organization.scope === 'SYSTEM') {
				return next()
			}

			const { getContainer } = await import('@/core/dependencyContainer')
			const container = getContainer()
			const organization = await container.repositoryManager
				.get('organization')
				.findById(membership.organization.id)
			if (!organization) {
				throw new ForbiddenError('Organization not found')
			}

			const billingRepository =
				container.repositoryManager.get('billing')
			const requiredPlan =
				await billingRepository.findPlanByKey(requiredPlanKey)
			const currentPlan =
				organization.planType
					? await billingRepository.findPlanByKey(organization.planType)
					: await billingRepository.findPlanByKey('free')

			if (!requiredPlan) {
				throw new AppError(
					`Required plan "${requiredPlanKey}" is not configured`,
					HttpStatusCode.INTERNAL_SERVER_ERROR
				)
			}
			if (!currentPlan || currentPlan.rank < requiredPlan.rank) {
				throw new ForbiddenError(
					`Plan "${requiredPlanKey}" is required for this operation`
				)
			}

			next()
		} catch (error: unknown) {
			next(error)
		}
	}
}
