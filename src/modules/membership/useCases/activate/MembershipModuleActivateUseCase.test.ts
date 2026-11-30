import { resetContainer } from '../../../../core/dependencyContainer'
import { resetRepositoryManager } from '../../../../core/repositoryManager'
import { ForbiddenError, NotFoundError } from '../../../../errors'
import { DependencyContainer } from '../../../../types/core/dependencyContainer'
import { Logger } from 'pino'
import { vi } from 'vitest'
import { MembershipModule } from '../../entities/Membership'
import { MembershipModuleActivateJobInterface } from './MembershipModuleActivateJobInterface'
import { MembershipModuleActivateUseCase } from './MembershipModuleActivateUseCase'

describe('MembershipModuleActivateUseCase', () => {
	const membershipRepo = {
		findById: vi.fn(),
		activateModule: vi.fn()
	}
	const moduleRepo = { findById: vi.fn() }
	const logger = {
		info: vi.fn(),
		warn: vi.fn(),
		error: vi.fn(),
		child: vi.fn().mockReturnThis()
	} as unknown as Logger

	const makeContainer = (): DependencyContainer =>
		({
			repositoryManager: {
				get: (name: string) => {
					if (name === 'membership') return membershipRepo
					if (name === 'module') return moduleRepo
					throw new Error(`Repository '${name}' not mocked`)
				}
			},
			logger
		}) as unknown as DependencyContainer

	const makeJob = (
		data: Record<string, unknown> = { id: 'm1', moduleId: 'mod1' },
		roleScope: 'TENANT' | 'SYSTEM' = 'TENANT',
		orgId = 'org-1'
	): MembershipModuleActivateJobInterface =>
		({
			getData: () => data,
			getAttempts: () => 1,
			getUser: () => ({
				id: 'user-1',
				membership: {
					id: 'm-active',
					organization: {
						id: orgId,
						name: 'Org',
						timezone: 'UTC',
						scope: 'TENANT'
					},
					role: { id: 'r1', name: 'admin', label: 'Admin', scope: roleScope },
					permissions: { 'membership.update': {} }
				}
			}),
			logger
		}) as unknown as MembershipModuleActivateJobInterface

	const mockMembership = {
		id: 'm1',
		organization: {
			id: 'org-1',
			name: 'Org',
			timezone: 'UTC',
			scope: 'TENANT' as const
		},
		role: { id: 'r1', name: 'admin', label: 'Admin', scope: 'TENANT' as const }
	}

	const mockModule = {
		id: 'mod1',
		key: 'users',
		label: 'User Management',
		active: true,
		createdAt: new Date(),
		updatedAt: new Date(),
		deletedAt: null
	}

	const mockActivated: MembershipModule = {
		id: 'mm1',
		enabled: true,
		config: {},
		deletedAt: null,
		module: { key: 'users', active: true, deletedAt: null }
	}

	beforeEach(() => {
		resetContainer()
		resetRepositoryManager()
		vi.clearAllMocks()
		membershipRepo.findById.mockResolvedValue(mockMembership)
		moduleRepo.findById.mockResolvedValue(mockModule)
		membershipRepo.activateModule.mockResolvedValue(mockActivated)
	})

	afterEach(() => {
		resetContainer()
		resetRepositoryManager()
	})

	it('has the membership.update permission', () => {
		expect(MembershipModuleActivateUseCase.permission).toBe('membership.update')
	})

	it('exposes explicit permission and validation schema', async () => {
		const result =
			await MembershipModuleActivateUseCase.getPermissionValidationData(
				{
					getUser: () => ({
						membership: {
							permissions: { 'membership.update': { key: 'membership.update' } }
						}
					})
				} as unknown as MembershipModuleActivateJobInterface,
				{} as unknown as DependencyContainer
			)

		expect(result).toEqual({
			schema: {
				permission: { type: 'enum', values: ['membership.update'] }
			},
			data: { permission: 'membership.update' }
		})
	})

	it('activates a module for a membership', async () => {
		const result = await new MembershipModuleActivateUseCase(
			makeContainer()
		).run(makeJob())

		expect(moduleRepo.findById).toHaveBeenCalledWith('mod1')
		expect(membershipRepo.activateModule).toHaveBeenCalledWith('m1', 'mod1')
		expect(result.data).toEqual(mockActivated)
	})

	it('throws NotFoundError when the membership does not exist', async () => {
		membershipRepo.findById.mockResolvedValue(null)

		await expect(
			new MembershipModuleActivateUseCase(makeContainer()).run(makeJob())
		).rejects.toThrow(NotFoundError)
		expect(membershipRepo.activateModule).not.toHaveBeenCalled()
	})

	it('throws ForbiddenError when membership belongs to another org', async () => {
		membershipRepo.findById.mockResolvedValue({
			...mockMembership,
			organization: {
				id: 'other-org',
				name: 'Other',
				timezone: 'UTC',
				scope: 'TENANT' as const
			}
		})

		await expect(
			new MembershipModuleActivateUseCase(makeContainer()).run(makeJob())
		).rejects.toBeInstanceOf(ForbiddenError)
	})

	it('allows SYSTEM-scoped roles to activate modules across orgs', async () => {
		membershipRepo.findById.mockResolvedValue({
			...mockMembership,
			organization: {
				id: 'other-org',
				name: 'Other',
				timezone: 'UTC',
				scope: 'TENANT' as const
			}
		})

		const result = await new MembershipModuleActivateUseCase(
			makeContainer()
		).run(makeJob({}, 'SYSTEM'))

		expect(result.data).toEqual(mockActivated)
	})

	it('throws NotFoundError when the module does not exist', async () => {
		moduleRepo.findById.mockResolvedValue(null)

		await expect(
			new MembershipModuleActivateUseCase(makeContainer()).run(makeJob())
		).rejects.toThrow(NotFoundError)
		expect(membershipRepo.activateModule).not.toHaveBeenCalled()
	})

	it('throws NotFoundError when the module is inactive', async () => {
		moduleRepo.findById.mockResolvedValue({ ...mockModule, active: false })

		await expect(
			new MembershipModuleActivateUseCase(makeContainer()).run(makeJob())
		).rejects.toThrow(NotFoundError)
	})

	it('throws NotFoundError when the module is deleted', async () => {
		moduleRepo.findById.mockResolvedValue({
			...mockModule,
			deletedAt: new Date()
		})

		await expect(
			new MembershipModuleActivateUseCase(makeContainer()).run(makeJob())
		).rejects.toThrow(NotFoundError)
	})
})
