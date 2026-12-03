import { BadRequestError } from '@/errors'
import { NextFunction, Request, Response } from 'express'
import { vi } from 'vitest'
import { billingWebhookMiddleware } from './billingWebhookMiddleware'

describe('billingWebhookMiddleware', () => {
	let req: Partial<Request>
	let res: Partial<Response>
	let next: ReturnType<typeof vi.fn>
	let job: { setData: ReturnType<typeof vi.fn> }

	beforeEach(() => {
		req = {
			headers: { 'stripe-signature': 'stripe-signature' }
		} as unknown as Partial<Request>
		job = { setData: vi.fn() }
		res = { locals: { job } } as unknown as Partial<Response>
		next = vi.fn()
	})

	it('stores the raw body and Stripe signature in the job', () => {
		req.rawBody = Buffer.from('{"type":"customer.subscription.updated"}')

		billingWebhookMiddleware()(
			req as Request,
			res as Response,
			next as NextFunction
		)

		expect(job.setData).toHaveBeenCalledWith({
			rawBody: '{"type":"customer.subscription.updated"}',
			signature: 'stripe-signature'
		})
		expect(next).toHaveBeenCalledWith()
	})

	it('stores an empty signature when the Stripe header is missing', () => {
		req.rawBody = Buffer.from('{}')
		req.headers = {}

		billingWebhookMiddleware()(
			req as Request,
			res as Response,
			next as NextFunction
		)

		expect(job.setData).toHaveBeenCalledWith({
			rawBody: '{}',
			signature: ''
		})
		expect(next).toHaveBeenCalledWith()
	})

	it('returns BadRequestError when the raw body is missing', () => {
		billingWebhookMiddleware()(
			req as Request,
			res as Response,
			next as NextFunction
		)

		expect(next.mock.calls[0][0]).toBeInstanceOf(BadRequestError)
	})

	it('returns BadRequestError when the job is missing', () => {
		req.rawBody = Buffer.from('{}')
		res.locals = {} as Response['locals']

		billingWebhookMiddleware()(
			req as Request,
			res as Response,
			next as NextFunction
		)

		expect(next.mock.calls[0][0]).toBeInstanceOf(BadRequestError)
	})
})
