import { AppError, ForbiddenError, HttpStatusCode } from '@/errors'
import { NextFunction, Request, RequestHandler, Response } from 'express'

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === 'object' && value !== null

const isActiveModuleEntry = (entry: unknown, moduleKey: string): boolean => {
	if (typeof entry === 'string') {
		return entry === moduleKey
	}

	if (!isRecord(entry)) {
		return false
	}

	if (typeof entry.enabled === 'boolean' && !entry.enabled) {
		return false
	}
	if (entry.deletedAt !== undefined && entry.deletedAt !== null) {
		return false
	}

	const nestedModule = isRecord(entry.module) ? entry.module : entry
	if (
		isRecord(entry.module) &&
		entry.module.deletedAt !== undefined &&
		entry.module.deletedAt !== null
	) {
		return false
	}
	const key =
		typeof nestedModule.key === 'string'
			? nestedModule.key
			: typeof entry.moduleKey === 'string'
				? entry.moduleKey
				: undefined

	if (key !== moduleKey) {
		return false
	}

	if (typeof nestedModule.active === 'boolean' && !nestedModule.active) {
		return false
	}

	return true
}

const membershipHasActiveModule = (
	membership: unknown,
	moduleKey: string
): boolean => {
	if (!isRecord(membership)) {
		return false
	}

	const modules = membership.modules

	if (Array.isArray(modules)) {
		return modules.some(entry => isActiveModuleEntry(entry, moduleKey))
	}

	if (isRecord(modules)) {
		const enabled = modules[moduleKey]
		return (
			enabled === true ||
			(isRecord(enabled) && isActiveModuleEntry(enabled, moduleKey))
		)
	}

	return false
}

/**
 * Rejects access when the active membership does not have the required module enabled.
 */
export const moduleGuard = (moduleKey: string): RequestHandler => {
	return (_req: Request, res: Response, next: NextFunction) => {
		try {
			const { job } = res.locals

			if (!job) {
				throw new AppError(
					'`moduleGuard` requires `jobMiddleware` and `authMiddleware` to run first',
					HttpStatusCode.INTERNAL_SERVER_ERROR
				)
			}

			const membership = job.getUser().membership
			if (!membershipHasActiveModule(membership, moduleKey)) {
				throw new ForbiddenError(
					`Module "${moduleKey}" is not active for the current membership`
				)
			}

			next()
		} catch (error: unknown) {
			next(error)
		}
	}
}
