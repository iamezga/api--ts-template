import { resetContainer } from '../../../../core/dependencyContainer'
import { resetRepositoryManager } from '../../../../core/repositoryManager'
import { ForbiddenError, NotFoundError } from '../../../../errors'
import { DependencyContainer } from '../../../../types/core/dependencyContainer'
import { Logger } from 'pino'
import { vi } from 'vitest'
import { MembershipModuleDeactivateJobInterface } from './MembershipModuleDeactivateJobInterface'
import { MembershipModuleDeactivateUseCase } from './MembershipModuleDeactivateUseCase'

describe('MembershipModuleDeactivateUseCase', () => {
	const membershipRepo = {
		findById: vi.fn(),
		deactivateModule: vi.fn()
	}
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
					throw new Error(`Repository '${name}' not mocked`)
				}
			},
			logger
		}) as unknown as DependencyContainer

	const makeJob = (
		data: Record<string, unknown> = { id: 'm1', moduleId: 'mod1' },
		roleScope: 'TENANT' | 'SYSTEM' = 'TENANT',
		orgId = 'org-1'
	): MembershipModuleDeactivateJobInterface =>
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
		}) as unknown as MembershipModuleDeactivateJobInterface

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

	beforeEach(() => {
		resetContainer()
		resetRepositoryManager()
		vi.clearAllMocks()
		membershipRepo.findById.mockResolvedValue(mockMembership)
		membershipRepo.deactivateModule.mockResolvedValue(true)
	})

	afterEach(() => {
		resetContainer()
		resetRepositoryManager()
	})

	it('has the membership.update permission', () => {
		expect(MembershipModuleDeactivateUseCase.permission).toBe(
			'membership.update'
		)
	})

	it('exposes explicit permission and validation schema', async () => {
		const result =
			await MembershipModuleDeactivateUseCase.getPermissionValidationData(
				{
					getUser: () => ({
						membership: {
							permissions: { 'membership.update': { key: 'membership.update' } }
						}
					})
				} as unknown as MembershipModuleDeactivateJobInterface,
				{} as unknown as DependencyContainer
			)

		expect(result).toEqual({
			schema: {
				permission: { type: 'enum', values: ['membership.update'] }
			},
			data: { permission: 'membership.update' }
		})
	})

	it('deactivates a module for a membership', async () => {
		const result = await new MembershipModuleDeactivateUseCase(
			makeContainer()
		).run(makeJob())

		expect(membershipRepo.deactivateModule).toHaveBeenCalledWith('m1', 'mod1')
		expect(result.data).toBe(true)
	})

	it('throws NotFoundError when the membership does not exist', async () => {
		membershipRepo.findById.mockResolvedValue(null)

		await expect(
			new MembershipModuleDeactivateUseCase(makeContainer()).run(makeJob())
		).rejects.toThrow(NotFoundError)
		expect(membershipRepo.deactivateModule).not.toHaveBeenCalled()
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
			new MembershipModuleDeactivateUseCase(makeContainer()).run(makeJob())
		).rejects.toBeInstanceOf(ForbiddenError)
	})

	it('propagates NotFoundError when the module activation does not exist', async () => {
		membershipRepo.deactivateModule.mockRejectedValue(
			new NotFoundError('Membership module activation not found')
		)

		await expect(
			new MembershipModuleDeactivateUseCase(makeContainer()).run(makeJob())
		).rejects.toThrow(NotFoundError)
	})
})
