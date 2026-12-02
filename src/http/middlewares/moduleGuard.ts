import { AppError, ForbiddenError, HttpStatusCode } from '@/errors'
import { NextFunction, Request, RequestHandler, Response } from 'express'

/** Narrows an unknown value to a plain record. */
const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === 'object' && value !== null

/**
 * Returns whether a single membership-module entry grants active access to
 * `moduleKey`, tolerating both string and nested object shapes and rejecting
 * disabled or soft-deleted entries.
 * @param entry - The membership-module entry to check.
 * @param moduleKey - The key of the module to verify.
 * @returns `true` if the entry grants active access to the module, `false` otherwise.
 */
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

/**
 * Returns whether the membership's `modules` collection (array or keyed map)
 * contains an active entry for `moduleKey`.
 * @param membership - The membership object to check.
 * @param moduleKey - The key of the module to verify.
 * @returns `true` if the membership has an active entry for the module, `false` otherwise.
 */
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
 * @param moduleKey - The key of the module to verify.
 * @returns Express middleware that rejects access if the module is not active.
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
