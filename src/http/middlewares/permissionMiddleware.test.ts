import { NextFunction, Request, Response } from 'express'
import { vi } from 'vitest'
import { UnauthorizedError } from '../../errors'
import { useCases } from '../../modules'
import { validator } from '../../services/validationService'
import { DependencyContainer } from '../../types/core/dependencyContainer'
import { JobInterface } from '../../types/job/JobInterface'
import { UseCasePermissionValidationData } from '../../types/useCase/UseCasePermissionValidationData'
import { permissionMiddleware } from './permissionMiddleware'

vi.mock('@/services/validationService', () => ({
	validator: { validate: vi.fn() }
}))

vi.mock('@/services/logger', () => ({
	__esModule: true,
	default: {
		error: vi.fn(),
		info: vi.fn(),
		warn: vi.fn(),
		debug: vi.fn()
	}
}))

vi.mock('@/core/dependencyContainer', () => ({
	getContainer: vi.fn(() => ({ fake: 'container' }))
}))

describe('permissionMiddleware', () => {
	const next = vi.fn() as unknown as NextFunction
	const res: Partial<Response> = { locals: {} as Response['locals'] }
	const req: Partial<Request> = {}
	const useCasesMock = useCases as unknown as Record<string, unknown>
	const validateMock = validator.validate as unknown as ReturnType<typeof vi.fn>

	beforeEach(() => {
		vi.clearAllMocks()
		res.locals = {
			job: undefined as unknown as JobInterface
		} as Response['locals']
	})

	it('should throw Error if job is missing', async () => {
		const middleware = permissionMiddleware('UserCreateUseCase')
		await middleware(req as Request, res as Response, next as NextFunction)

		expect(next).toHaveBeenCalledWith(expect.any(Error))
	})

	it('should throw Error if useCase is missing', async () => {
		const middleware = permissionMiddleware(
			'NonExistentUseCase' as unknown as keyof typeof useCases
		)
		;(res.locals as Response['locals']).job = {
			id: 1
		} as unknown as JobInterface

		await middleware(req as Request, res as Response, next as NextFunction)

		expect(next).toHaveBeenCalledWith(expect.any(Error))
	})

	it('should throw Error if useCase is missing permission configuration', async () => {
		useCasesMock.InvalidCase = class {}

		const middleware = permissionMiddleware(
			'InvalidCase' as unknown as keyof typeof useCases
		)
		;(res.locals as Response['locals']).job = {
			id: 1
		} as unknown as JobInterface

		await middleware(req as Request, res as Response, next as NextFunction)

		expect(next).toHaveBeenCalledWith(expect.any(Error))
	})

	it('should throw Error if useCase has permission but missing getPermissionValidationData method', async () => {
		useCasesMock.MissingMethodCase = class {
			static readonly permission = 'user.test'
			// Missing getPermissionValidationData method
		}

		const middleware = permissionMiddleware(
			'MissingMethodCase' as unknown as keyof typeof useCases
		)
		;(res.locals as Response['locals']).job = {
			id: 1
		} as unknown as JobInterface

		await middleware(req as Request, res as Response, next as NextFunction)

		expect(next).toHaveBeenCalledWith(expect.any(Error))
		const errorArg = (next as ReturnType<typeof vi.fn>).mock.calls[0][0]
		expect(errorArg.message).toContain('missing getPermissionValidationData()')
	})

	it('should throw UnauthorizedError if validator returns errors', async () => {
		useCasesMock.SecureCase = class {
			static readonly permission = 'user.create'
			static async getPermissionValidationData(
				_job: JobInterface,
				_container: DependencyContainer
			): Promise<UseCasePermissionValidationData> {
				return {
					schema: { permission: { type: 'enum', values: ['user.create'] } },
					data: { permission: 'invalid.permission' }
				}
			}
		}
		;(res.locals as Response['locals']).job = {
			id: 1
		} as unknown as JobInterface
		validateMock.mockResolvedValue([{ message: 'error' }])

		const middleware = permissionMiddleware(
			'SecureCase' as unknown as keyof typeof useCases
		)
		await middleware(req as Request, res as Response, next as NextFunction)
		const errorArg = (next as ReturnType<typeof vi.fn>).mock.calls[0][0]

		expect(next).toHaveBeenCalledWith(expect.any(UnauthorizedError))
		expect(errorArg.message).toBe(
			`Authorization failed: you don't have permissions for this action.`
		)
	})

	it('should call next() if validator returns no errors', async () => {
		useCasesMock.SecureCase = class {
			static readonly permission = 'user.create'
			static async getPermissionValidationData(
				_job: JobInterface,
				_container: DependencyContainer
			): Promise<UseCasePermissionValidationData> {
				return {
					schema: { permission: { type: 'enum', values: ['user.create'] } },
					data: { permission: 'user.create' }
				}
			}
		}
		;(res.locals as Response['locals']).job = {
			id: 1
		} as unknown as JobInterface
		validateMock.mockResolvedValue([])

		const middleware = permissionMiddleware(
			'SecureCase' as unknown as keyof typeof useCases
		)
		await middleware(req as Request, res as Response, next as NextFunction)

		expect(next).toHaveBeenCalledWith()
	})
})
