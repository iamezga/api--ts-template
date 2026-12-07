import { vi } from 'vitest'
import { DependencyContainer } from '../../../../types/core/dependencyContainer'
import { Organization } from '../../entities/Organization'
import { OrganizationCreateJobInterface } from './OrganizationCreateJobInterface'
import { OrganizationCreateUseCase } from './OrganizationCreateUseCase'
import {
	createLoggerMock,
	createRepositoryManagerMock
} from '@/test-utils/mocks'

describe('OrganizationCreateUseCase', () => {
	const organizationRepo = {
		findBySlug: vi.fn(),
		create: vi.fn()
	}

	const logger = createLoggerMock()

	const makeContainer = (): DependencyContainer =>
		({
			repositoryManager: createRepositoryManagerMock({
				organization: organizationRepo
			}),
			logger
		}) as unknown as DependencyContainer

	const makeJob = (
		data: Record<string, unknown>
	): OrganizationCreateJobInterface =>
		({
			getData: () => data,
			logger,
			getAttempts: () => 1,
			getUser: () => ({
				id: 'user-123',
				email: 'user@example.com',
				name: 'Test User',
				membership: {
					permissions: {
						'organization.create': true,
						'organization.read': true
					}
				}
			})
		}) as unknown as OrganizationCreateJobInterface

	const mockOrganization: Organization = {
		id: 'org-123',
		name: 'Acme Corporation',
		slug: 'acme-corporation',
		email: 'info@acme.com',
		phone: '+1234567890',
		address: '123 Main St, City, State',
		timezone: 'America/New_York',
		scope: 'TENANT',
		config: {},
		organizationType: 'medium',
		planType: 'pro',
		createdAt: new Date('2024-01-01'),
		updatedAt: new Date('2024-01-01'),
		deletedAt: null
	}

	beforeEach(() => {
		vi.clearAllMocks()
	})

	it('should have organization.create permission', () => {
		expect(OrganizationCreateUseCase.permission).toBe('organization.create')
	})

	it('should provide permission validation data', async () => {
		const mockUser = {
			id: 'user-123',
			email: 'user@example.com',
			name: 'Test User',
			membership: {
				permissions: {
					'organization.create': true,
					'organization.read': true
				}
			}
		}

		const job = {
			getUser: () => mockUser
		} as unknown as OrganizationCreateJobInterface

		const result = await OrganizationCreateUseCase.getPermissionValidationData(
			job,
			{} as unknown as DependencyContainer
		)

		expect(result).toHaveProperty('schema')
		expect(result).toHaveProperty('data')
		expect(result.schema).toHaveProperty('permission')
		expect(result.data).toEqual({ permission: 'organization.create' })
	})

	it('should create organization with provided name and auto-generate slug', async () => {
		const container = makeContainer()
		const useCase = new OrganizationCreateUseCase(container)

		organizationRepo.findBySlug.mockResolvedValue(null)
		organizationRepo.create.mockResolvedValue(mockOrganization)

		const job = makeJob({
			name: 'Acme Corporation',
			email: 'info@acme.com',
			phone: '+1234567890',
			address: '123 Main St, City, State',
			timezone: 'America/New_York',
			organizationType: 'medium'
		})

		const result = await useCase.run(job)

		expect(organizationRepo.findBySlug).toHaveBeenCalledWith('acme-corporation')
		expect(organizationRepo.create).toHaveBeenCalledWith(
			expect.objectContaining({
				name: 'Acme Corporation',
				slug: 'acme-corporation',
				email: 'info@acme.com',
				phone: '+1234567890',
				address: '123 Main St, City, State',
				timezone: 'America/New_York',
				organizationType: 'medium'
			})
		)
		expect(organizationRepo.create).toHaveBeenCalledWith(
			expect.not.objectContaining({ planType: expect.anything() })
		)

		expect(result.data).toEqual(mockOrganization)
		expect(result.metadata?.message).toBe('Organization created successfully.')
		expect(result.metadata?.attempts).toBe(1)
	})

	it('should use provided slug if available', async () => {
		const container = makeContainer()
		const useCase = new OrganizationCreateUseCase(container)

		organizationRepo.findBySlug.mockResolvedValue(null)
		organizationRepo.create.mockResolvedValue({
			...mockOrganization,
			slug: 'my-custom-slug'
		})

		const job = makeJob({
			name: 'Acme Corporation',
			slug: 'my-custom-slug'
		})

		await useCase.run(job)

		expect(organizationRepo.findBySlug).toHaveBeenCalledWith('my-custom-slug')
		expect(organizationRepo.create).toHaveBeenCalledWith(
			expect.objectContaining({
				slug: 'my-custom-slug'
			})
		)
	})

	it('should throw error if slug already exists', async () => {
		const container = makeContainer()
		const useCase = new OrganizationCreateUseCase(container)

		organizationRepo.findBySlug.mockResolvedValue(mockOrganization)

		const job = makeJob({
			name: 'Acme Corporation'
		})

		await expect(useCase.run(job)).rejects.toThrow(
			'Organization slug already in use'
		)
		await expect(useCase.run(job)).rejects.toMatchObject({ statusCode: 400 })

		expect(organizationRepo.create).not.toHaveBeenCalled()
	})

	it('should throw error if provided slug already exists', async () => {
		const container = makeContainer()
		const useCase = new OrganizationCreateUseCase(container)

		organizationRepo.findBySlug.mockResolvedValue(mockOrganization)

		const job = makeJob({
			name: 'Different Corp',
			slug: 'acme-corporation'
		})

		await expect(useCase.run(job)).rejects.toThrow(
			'Organization slug already in use'
		)
		await expect(useCase.run(job)).rejects.toMatchObject({ statusCode: 400 })

		expect(organizationRepo.create).not.toHaveBeenCalled()
	})

	it('should set default timezone to UTC when not provided', async () => {
		const container = makeContainer()
		const useCase = new OrganizationCreateUseCase(container)

		organizationRepo.findBySlug.mockResolvedValue(null)
		organizationRepo.create.mockResolvedValue({
			...mockOrganization,
			timezone: 'UTC'
		})

		const job = makeJob({
			name: 'Test Organization'
		})

		await useCase.run(job)

		expect(organizationRepo.create).toHaveBeenCalledWith(
			expect.objectContaining({
				timezone: 'UTC'
			})
		)
	})

	it('should set scope to TENANT', async () => {
		const container = makeContainer()
		const useCase = new OrganizationCreateUseCase(container)

		organizationRepo.findBySlug.mockResolvedValue(null)
		organizationRepo.create.mockResolvedValue(mockOrganization)

		const job = makeJob({
			name: 'Test Organization'
		})

		await useCase.run(job)

		expect(organizationRepo.create).toHaveBeenCalledWith(
			expect.objectContaining({
				scope: 'TENANT'
			})
		)
	})

	it('should set null for optional email, phone, address when not provided', async () => {
		const container = makeContainer()
		const useCase = new OrganizationCreateUseCase(container)

		organizationRepo.findBySlug.mockResolvedValue(null)
		organizationRepo.create.mockResolvedValue({
			...mockOrganization,
			email: null,
			phone: null,
			address: null
		})

		const job = makeJob({
			name: 'Test Organization'
		})

		await useCase.run(job)

		expect(organizationRepo.create).toHaveBeenCalledWith(
			expect.objectContaining({
				email: null,
				phone: null,
				address: null
			})
		)
	})

	it('should set default empty config when not provided', async () => {
		const container = makeContainer()
		const useCase = new OrganizationCreateUseCase(container)

		organizationRepo.findBySlug.mockResolvedValue(null)
		organizationRepo.create.mockResolvedValue({
			...mockOrganization,
			config: {}
		})

		const job = makeJob({
			name: 'Test Organization'
		})

		await useCase.run(job)

		expect(organizationRepo.create).toHaveBeenCalledWith(
			expect.objectContaining({
				config: {}
			})
		)
	})

	it('should preserve provided config object', async () => {
		const container = makeContainer()
		const useCase = new OrganizationCreateUseCase(container)

		const customConfig = { theme: 'dark', language: 'es' }

		organizationRepo.findBySlug.mockResolvedValue(null)
		organizationRepo.create.mockResolvedValue({
			...mockOrganization,
			config: customConfig
		})

		const job = makeJob({
			name: 'Test Organization',
			config: customConfig
		})

		await useCase.run(job)

		expect(organizationRepo.create).toHaveBeenCalledWith(
			expect.objectContaining({
				config: customConfig
			})
		)
	})

	describe('slug generation', () => {
		it('should convert to lowercase', async () => {
			const container = makeContainer()
			const useCase = new OrganizationCreateUseCase(container)

			organizationRepo.findBySlug.mockResolvedValue(null)
			organizationRepo.create.mockResolvedValue({
				...mockOrganization,
				slug: 'test-organization'
			})

			const job = makeJob({
				name: 'TEST ORGANIZATION'
			})

			await useCase.run(job)

			expect(organizationRepo.findBySlug).toHaveBeenCalledWith(
				'test-organization'
			)
		})

		it('should replace spaces with hyphens', async () => {
			const container = makeContainer()
			const useCase = new OrganizationCreateUseCase(container)

			organizationRepo.findBySlug.mockResolvedValue(null)
			organizationRepo.create.mockResolvedValue({
				...mockOrganization,
				slug: 'my-awesome-company'
			})

			const job = makeJob({
				name: 'My Awesome Company'
			})

			await useCase.run(job)

			expect(organizationRepo.findBySlug).toHaveBeenCalledWith(
				'my-awesome-company'
			)
		})

		it('should remove special characters', async () => {
			const container = makeContainer()
			const useCase = new OrganizationCreateUseCase(container)

			organizationRepo.findBySlug.mockResolvedValue(null)
			organizationRepo.create.mockResolvedValue({
				...mockOrganization,
				slug: 'acme-corporation-inc'
			})

			const job = makeJob({
				name: 'Acme & Corporation, Inc.'
			})

			await useCase.run(job)

			expect(organizationRepo.findBySlug).toHaveBeenCalledWith(
				'acme-corporation-inc'
			)
		})

		it('should trim leading and trailing hyphens', async () => {
			const container = makeContainer()
			const useCase = new OrganizationCreateUseCase(container)

			organizationRepo.findBySlug.mockResolvedValue(null)
			organizationRepo.create.mockResolvedValue({
				...mockOrganization,
				slug: 'my-org'
			})

			const job = makeJob({
				name: '---My Org---'
			})

			await useCase.run(job)

			expect(organizationRepo.findBySlug).toHaveBeenCalledWith('my-org')
		})

		it('should handle underscores by converting to hyphens', async () => {
			const container = makeContainer()
			const useCase = new OrganizationCreateUseCase(container)

			organizationRepo.findBySlug.mockResolvedValue(null)
			organizationRepo.create.mockResolvedValue({
				...mockOrganization,
				slug: 'my-org-name'
			})

			const job = makeJob({
				name: 'My_Org_Name'
			})

			await useCase.run(job)

			expect(organizationRepo.findBySlug).toHaveBeenCalledWith('my-org-name')
		})

		it('should handle multiple consecutive hyphens', async () => {
			const container = makeContainer()
			const useCase = new OrganizationCreateUseCase(container)

			organizationRepo.findBySlug.mockResolvedValue(null)
			organizationRepo.create.mockResolvedValue({
				...mockOrganization,
				slug: 'my-org-name'
			})

			const job = makeJob({
				name: 'My    Org    Name'
			})

			await useCase.run(job)

			expect(organizationRepo.findBySlug).toHaveBeenCalledWith('my-org-name')
		})

		it('should handle names with numbers', async () => {
			const container = makeContainer()
			const useCase = new OrganizationCreateUseCase(container)

			organizationRepo.findBySlug.mockResolvedValue(null)
			organizationRepo.create.mockResolvedValue({
				...mockOrganization,
				slug: 'company-123-inc'
			})

			const job = makeJob({
				name: 'Company 123 Inc'
			})

			await useCase.run(job)

			expect(organizationRepo.findBySlug).toHaveBeenCalledWith(
				'company-123-inc'
			)
		})

		it('should reject when the name produces an empty slug', async () => {
			const container = makeContainer()
			const useCase = new OrganizationCreateUseCase(container)

			const job = makeJob({
				name: '!@#$%^&*()'
			})

			await expect(useCase.run(job)).rejects.toThrow(
				'Could not generate a valid slug from the organization name'
			)
			expect(organizationRepo.findBySlug).not.toHaveBeenCalled()
		})

		it('should normalize accented characters without data loss', async () => {
			const container = makeContainer()
			const useCase = new OrganizationCreateUseCase(container)

			organizationRepo.findBySlug.mockResolvedValue(null)
			organizationRepo.create.mockResolvedValue(mockOrganization)

			const job = makeJob({
				name: 'José Ángel'
			})

			await useCase.run(job)

			expect(organizationRepo.findBySlug).toHaveBeenCalledWith('jose-angel')
		})

		it('should reject a reserved slug', async () => {
			const container = makeContainer()
			const useCase = new OrganizationCreateUseCase(container)

			const job = makeJob({
				name: 'Admin'
			})

			await expect(useCase.run(job)).rejects.toThrow(
				'Organization slug is reserved'
			)
			expect(organizationRepo.findBySlug).not.toHaveBeenCalled()
		})

		it('should reject an invalid provided slug', async () => {
			const container = makeContainer()
			const useCase = new OrganizationCreateUseCase(container)

			const job = makeJob({
				name: 'Test Org',
				slug: 'my--org'
			})

			await expect(useCase.run(job)).rejects.toThrow(
				'Invalid organization slug format'
			)
			expect(organizationRepo.findBySlug).not.toHaveBeenCalled()
		})
	})

	it('should support all organization types', async () => {
		const container = makeContainer()
		const useCase = new OrganizationCreateUseCase(container)

		const types = ['personal', 'small', 'medium', 'enterprise']

		for (const type of types) {
			organizationRepo.findBySlug.mockResolvedValue(null)
			organizationRepo.create.mockResolvedValue({
				...mockOrganization,
				organizationType: type
			})

			const job = makeJob({
				name: 'Test Org',
				organizationType: type
			})

			await useCase.run(job)

			expect(organizationRepo.create).toHaveBeenCalledWith(
				expect.objectContaining({
					organizationType: type
				})
			)

			vi.clearAllMocks()
		}
	})

	it('should ignore planType sent in the payload', async () => {
		const container = makeContainer()
		const useCase = new OrganizationCreateUseCase(container)

		organizationRepo.findBySlug.mockResolvedValue(null)
		organizationRepo.create.mockResolvedValue(mockOrganization)

		const job = makeJob({
			name: 'Test Org',
			planType: 'enterprise'
		})

		await useCase.run(job)

		const createInput = organizationRepo.create.mock.calls[0][0]
		expect(createInput).not.toHaveProperty('planType')
	})

	it('should return proper response structure', async () => {
		const container = makeContainer()
		const useCase = new OrganizationCreateUseCase(container)

		organizationRepo.findBySlug.mockResolvedValue(null)
		organizationRepo.create.mockResolvedValue(mockOrganization)

		const job = makeJob({
			name: 'Test Organization'
		})

		const result = await useCase.run(job)

		expect(result).toHaveProperty('data')
		expect(result).toHaveProperty('metadata')
		expect(result.metadata).toHaveProperty('attempts')
		expect(result.metadata).toHaveProperty('message')
		expect(result.data).toEqual(mockOrganization)
	})
})
