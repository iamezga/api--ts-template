import { NextFunction, Request, Response } from 'express'
import { vi } from 'vitest'
import { AppError, ForbiddenError, HttpStatusCode } from '../../errors'
import { JobInterface } from '../../types/job/JobInterface'
import { moduleGuard } from './moduleGuard'

describe('moduleGuard', () => {
	let req: Partial<Request>
	let res: Partial<Response>
	let next: ReturnType<typeof vi.fn>

	const setMembership = (membership: unknown) => {
		res.locals = {
			job: {
				getUser: () => ({ membership })
			} as unknown as JobInterface
		} as Response['locals']
	}

	const run = (moduleKey = 'users') =>
		moduleGuard(moduleKey)(
			req as Request,
			res as Response,
			next as NextFunction
		)

	beforeEach(() => {
		req = {}
		res = { locals: {} as Response['locals'] }
		next = vi.fn()
	})

	it('should call next with an AppError when job is missing', async () => {
		await run()

		const errorArg = next.mock.calls[0][0]
		expect(errorArg).toBeInstanceOf(AppError)
		expect(errorArg.statusCode).toBe(HttpStatusCode.INTERNAL_SERVER_ERROR)
	})

	it('should call next with ForbiddenError when membership is missing', async () => {
		setMembership(undefined)
		await run()

		expect(next).toHaveBeenCalledWith(expect.any(ForbiddenError))
		expect(next.mock.calls[0][0].message).toBe(
			'Module "users" is not active for the current membership'
		)
	})

	it('should call next with ForbiddenError when membership is not an object', async () => {
		setMembership('not-an-object')
		await run()

		expect(next).toHaveBeenCalledWith(expect.any(ForbiddenError))
	})

	it('should call next with ForbiddenError when modules is missing', async () => {
		setMembership({ id: 'm1' })
		await run()

		expect(next).toHaveBeenCalledWith(expect.any(ForbiddenError))
	})

	it('should call next with ForbiddenError when modules is not an array or object', async () => {
		setMembership({ modules: 'users' })
		await run()

		expect(next).toHaveBeenCalledWith(expect.any(ForbiddenError))
	})

	it('should call next when modules record enables the module with true', async () => {
		setMembership({ modules: { users: true } })
		await run()

		expect(next).toHaveBeenCalledWith()
	})

	it('should call next when modules record entry is an active module entry', async () => {
		setMembership({
			modules: { users: { moduleKey: 'users', active: true } }
		})
		await run()

		expect(next).toHaveBeenCalledWith()
	})

	it('should call next with ForbiddenError when modules record disables the module', async () => {
		setMembership({ modules: { users: false } })
		await run()

		expect(next).toHaveBeenCalledWith(expect.any(ForbiddenError))
	})

	it('should call next with ForbiddenError when modules record value is not a valid entry', async () => {
		setMembership({ modules: { users: 'yes' } })
		await run()

		expect(next).toHaveBeenCalledWith(expect.any(ForbiddenError))
	})

	it('should call next when modules array contains a matching string', async () => {
		setMembership({ modules: ['billing', 'users'] })
		await run()

		expect(next).toHaveBeenCalledWith()
	})

	it('should call next with ForbiddenError when modules array has no matching string', async () => {
		setMembership({ modules: ['billing'] })
		await run()

		expect(next).toHaveBeenCalledWith(expect.any(ForbiddenError))
	})

	it('should call next when modules array contains an enabled active module entry', async () => {
		setMembership({
			modules: [
				{ enabled: false, module: { key: 'billing', active: true } },
				{
					enabled: true,
					config: {},
					module: { key: 'users', active: true, deletedAt: null }
				}
			]
		})
		await run()

		expect(next).toHaveBeenCalledWith()
	})

	it('should call next with ForbiddenError when module entry is disabled', async () => {
		setMembership({
			modules: [{ enabled: false, module: { key: 'users', active: true } }]
		})
		await run()

		expect(next).toHaveBeenCalledWith(expect.any(ForbiddenError))
	})

	it('should call next with ForbiddenError when module entry is soft-deleted', async () => {
		setMembership({
			modules: [
				{
					module: { key: 'users', active: true },
					deletedAt: new Date()
				}
			]
		})
		await run()

		expect(next).toHaveBeenCalledWith(expect.any(ForbiddenError))
	})

	it('should call next with ForbiddenError when nested module is soft-deleted', async () => {
		setMembership({
			modules: [
				{
					module: { key: 'users', active: true, deletedAt: new Date() }
				}
			]
		})
		await run()

		expect(next).toHaveBeenCalledWith(expect.any(ForbiddenError))
	})

	it('should call next when module entry uses moduleKey fallback', async () => {
		setMembership({ modules: [{ moduleKey: 'users' }] })
		await run()

		expect(next).toHaveBeenCalledWith()
	})

	it('should call next with ForbiddenError when module entry key does not match', async () => {
		setMembership({ modules: [{ module: { key: 'billing' } }] })
		await run()

		expect(next).toHaveBeenCalledWith(expect.any(ForbiddenError))
	})

	it('should call next with ForbiddenError when nested module is inactive', async () => {
		setMembership({
			modules: [{ module: { key: 'users', active: false } }]
		})
		await run()

		expect(next).toHaveBeenCalledWith(expect.any(ForbiddenError))
	})

	it('should call next with ForbiddenError when module entry is not a string or object', async () => {
		setMembership({ modules: [42] })
		await run()

		expect(next).toHaveBeenCalledWith(expect.any(ForbiddenError))
	})

	it('should call next with ForbiddenError when module entry has no key', async () => {
		setMembership({ modules: [{}] })
		await run()

		expect(next).toHaveBeenCalledWith(expect.any(ForbiddenError))
	})
})
