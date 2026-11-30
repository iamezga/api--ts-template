import { getContainer } from '@/core/dependencyContainer'
import { UseCaseDescriptor } from '@/core/registry'
import {
	AppError,
	BadRequestError,
	HttpStatusCode,
	UnauthorizedError
} from '@/errors'
import { validator } from '@/services/validationService'
import { NextFunction, Request, Response } from 'express'

/**
 * Middleware responsible for validating the Job's data, user, and other properties.
 * It takes the name of the use case rule as an argument to fetch the correct rules.
 */
export const validationMiddleware = (descriptor: UseCaseDescriptor) => {
	return async (_req: Request, res: Response, next: NextFunction) => {
		try {
			const { job } = res.locals
			if (!job) {
				throw new AppError(
					'ValidationMiddleware: `jobMiddleware` must be run before `validationMiddleware`.',
					HttpStatusCode.INTERNAL_SERVER_ERROR
				)
			}

			// to extend validator meta
			const extendedMeta = {
				job,
				container: getContainer()
			}

			// Get rules by use case rule name
			const useCaseRules = descriptor.rules
			if (!useCaseRules) {
				throw new AppError(
					`ValidationMiddleware: Validation rules for use case "${descriptor.id}" not found.`,
					HttpStatusCode.INTERNAL_SERVER_ERROR
				)
			}

			// Validate de job.user
			if (useCaseRules.user) {
				const userErrors = await validator.validate(
					job.getUser() || {},
					useCaseRules.user,
					extendedMeta
				)
				if (userErrors.length) {
					throw new UnauthorizedError('User Validation failed.')
				}
			}

			// Validate job.attempts
			if (useCaseRules.attempts) {
				const attemptsErrors = await validator.validate(
					{ attempts: job.getAttempts() },
					useCaseRules.attempts,
					extendedMeta
				)
				if (attemptsErrors.length) {
					throw new BadRequestError(
						'Attempts Validation failed.',
						attemptsErrors
					)
				}
			}

			// Validate job.data
			if (useCaseRules.data) {
				const data = job.getData()
				const dataErrors = await validator.validate(
					data,
					useCaseRules.data,
					extendedMeta
				)
				if (dataErrors.length) {
					throw new BadRequestError('Data Validation failed.', dataErrors)
				}
				job.setData(data) // Set the (potentially) transformed data back to the job
			}

			// Validate job.recaptchaResponses
			if (useCaseRules.recaptchaResponse) {
				const recaptchaErrors = await validator.validate(
					{ recaptchaResponse: job.getRecaptchaResponse() || '' },
					useCaseRules.recaptchaResponse,
					extendedMeta
				)
				if (recaptchaErrors.length) {
					throw new BadRequestError(
						'Recaptcha Validation failed.',
						recaptchaErrors
					)
				}
			}

			// everything ok
			return next()
		} catch (error: unknown) {
			next(error)
		}
	}
}
