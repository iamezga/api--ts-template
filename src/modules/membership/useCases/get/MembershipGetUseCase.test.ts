import { resetContainer } from '../../../../core/dependencyContainer'
import { resetRepositoryManager } from '../../../../core/repositoryManager'
import { ForbiddenError, NotFoundError } from '../../../../errors'
import { DependencyContainer } from '../../../../types/core/dependencyContainer'
import { Logger } from 'pino'
import { vi } from 'vitest'
import { MembershipGetJobInterface } from './MembershipGetJobInterface'
import { MembershipGetUseCase } from './MembershipGetUseCase'

describe('MembershipGetUseCase', () => {
	const membershipRepo = { findById: vi.fn() }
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
			}
		}) as unknown as DependencyContainer

	const makeJob = (id = 'membership-1') =>
		({
			getData: () => ({ id }),
			getAttempts: () => 1,
			getUser: () => ({
				id: 'user-1',
				membership: {
					id: 'membership-1',
					organization: {
						id: 'org-1',
						name: 'Org',
						timezone: 'UTC',
						scope: 'TENANT'
					},
					role: {
						id: 'role-1',
						name: 'admin',
						label: 'Admin',
						scope: 'TENANT'
					},
					permissions: { 'membership.get': {} }
				}
			}),
			logger
		}) as unknown as MembershipGetJobInterface

	const mockMembership = {
		id: 'membership-1',
		organization: {
			id: 'org-1',
			name: 'Org',
			timezone: 'UTC',
			scope: 'TENANT' as const
		},
		role: {
			id: 'role-1',
			name: 'admin',
			label: 'Admin',
			scope: 'TENANT' as const
		},
		status: 'active',
		isOwner: false,
		config: {},
		invitedAt: null,
		joinedAt: new Date('2026-01-01'),
		createdAt: new Date('2026-01-01'),
		updatedAt: new Date('2026-01-01'),
		deletedAt: null
	}

	beforeEach(() => {
		resetContainer()
		resetRepositoryManager()
		vi.clearAllMocks()
	})

	afterEach(() => {
		resetContainer()
		resetRepositoryManager()
	})

	it('has the membership.get permission', () => {
		expect(MembershipGetUseCase.permission).toBe('membership.get')
	})

	it('exposes explicit permission and validation schema', async () => {
		const result = await MembershipGetUseCase.getPermissionValidationData(
			{
				getUser: () => ({
					membership: {
						permissions: { 'membership.get': { key: 'membership.get' } }
					}
				})
			} as unknown as MembershipGetJobInterface,
			{} as unknown as DependencyContainer
		)

		expect(result).toEqual({
			schema: {
				permission: { type: 'enum', values: ['membership.get'] }
			},
			data: { permission: 'membership.get' }
		})
	})

	it('returns the membership by id', async () => {
		membershipRepo.findById.mockResolvedValue(mockMembership)
		const result = await new MembershipGetUseCase(makeContainer()).run(
			makeJob('membership-1')
		)

		expect(membershipRepo.findById).toHaveBeenCalledWith('membership-1')
		expect(result.data).toEqual(mockMembership)
	})

	it('throws NotFoundError when the membership does not exist', async () => {
		membershipRepo.findById.mockResolvedValue(null)

		await expect(
			new MembershipGetUseCase(makeContainer()).run(makeJob('missing'))
		).rejects.toThrow(NotFoundError)
	})

	it('throws ForbiddenError when the membership belongs to another org', async () => {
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
			new MembershipGetUseCase(makeContainer()).run(makeJob('membership-1'))
		).rejects.toThrow(ForbiddenError)
		await expect(
			new MembershipGetUseCase(makeContainer()).run(makeJob('membership-1'))
		).rejects.toMatchObject({ statusCode: 403 })
	})
})
