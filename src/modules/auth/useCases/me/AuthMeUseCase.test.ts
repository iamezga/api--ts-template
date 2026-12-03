import { resetContainer } from '../../../../core/dependencyContainer'
import { resetRepositoryManager } from '../../../../core/repositoryManager'
import { DependencyContainer } from '../../../../types/core/dependencyContainer'
import { vi } from 'vitest'
import { AuthMeJobInterface } from './AuthMeJobInterface'
import { AuthMeUseCase } from './AuthMeUseCase'
import { createLoggerMock } from '@/test-utils/mocks'

describe('AuthMeUseCase', () => {
	const logger = createLoggerMock()

	const makeUser = () =>
		({
			id: 'user-1',
			email: 'user@example.com',
			name: 'Test',
			surname: 'User',
			status: 'active',
			config: {},
			lastLogin: null,
			createdAt: new Date('2026-01-01'),
			updatedAt: new Date('2026-01-01'),
			deletedAt: null,
			memberships: [],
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
					name: 'member',
					label: 'Member',
					scope: 'TENANT'
				},
				permissions: {}
			}
		}) as const

	const makeJob = (): AuthMeJobInterface =>
		({
			getData: () => ({}),
			getUser: () => makeUser(),
			getAttempts: () => 1,
			logger
		}) as unknown as AuthMeJobInterface

	beforeEach(() => {
		resetContainer()
		resetRepositoryManager()
		vi.clearAllMocks()
	})

	afterEach(() => {
		resetContainer()
		resetRepositoryManager()
	})

	it('returns the authenticated user and active membership', async () => {
		const useCase = new AuthMeUseCase({} as DependencyContainer)
		const result = await useCase.run(makeJob())

		expect(result.data).toEqual(makeUser())
		expect(result.data.membership?.organization.id).toBe('org-1')
	})
})
