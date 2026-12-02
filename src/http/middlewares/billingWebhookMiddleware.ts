import { BadRequestError } from '@/errors'
import { NextFunction, Request, RequestHandler, Response } from 'express'

/**
 * Middleware for handling Stripe billing webhooks. Validates the presence of the raw request body and ensures the job middleware has been executed.
 * @returns Express request handler for processing Stripe billing webhooks.
 */
export const billingWebhookMiddleware = (): RequestHandler => {
	return (req: Request, res: Response, next: NextFunction) => {
		try {
			const rawBody = req.rawBody
			if (!rawBody) {
				throw new BadRequestError('Missing raw Stripe webhook body')
			}

			const { job } = res.locals
			if (!job) {
				throw new BadRequestError(
					'Billing webhook middleware requires jobMiddleware'
				)
			}

			job.setData({
				rawBody: rawBody.toString('utf8'),
				signature: String(req.headers['stripe-signature'] ?? '')
			})

			next()
		} catch (error: unknown) {
			next(error)
		}
	}
}
