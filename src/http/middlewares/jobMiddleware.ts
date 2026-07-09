import { AppError, HttpStatusCode } from '@/errors'
import { Job } from '@/lib/Job'
import logger from '@/services/logger'
import { NextFunction, Request, Response } from 'express'

/**
 * Middleware to create and initialize the Job instance.
 * It reads the consolidated request data from `req.requestData`
 * and populates a new Job instance, which is then attached to `res.locals`.
 */
export const jobMiddleware = (
	req: Request,
	res: Response,
	next: NextFunction
) => {
	// We'll need the requestData from the previous middleware.
	// If it's missing, something went wrong in the middleware chain.
	if (!req.requestData) {
		return next(
			new AppError(
				'`requestDataMiddleware` must be run before `jobMiddleware`.',
				HttpStatusCode.INTERNAL_SERVER_ERROR
			)
		)
	}

	const { id, attempts, meta } = req.requestData

	// Create a child logger with job-specific data.
	const jobLogger = logger.child({
		jobId: id,
		attempts,
		meta: {
			ip: meta.ip,
			url: meta.url
		}
	})

	// Create a new Job instance with basic request data.
	const job = new Job({
		id,
		attempts,
		meta,
		logger: jobLogger
	})

	// Attach the Job to res.locals so it's accessible by the next middlewares
	res.locals.job = job

	// Set response headers for traceability.
	res.set({
		'x-job-id': job.getId(),
		'x-job-attempts': job.getAttempts(),
		'x-job-progress': job.getProgress()
	})

	return next()
}
