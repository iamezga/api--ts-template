import { Logger } from 'pino'
import { vi } from 'vitest'
import { DependencyContainer } from '../../../../types/core/dependencyContainer'
import { Role } from '../../entities/Role'
import { RoleCreateJobInterface } from './RoleCreateJobInterface'
import { RoleCreateUseCase } from './RoleCreateUseCase'

describe('RoleCreateUseCase', () => {
	const organizationRepo = {
		findById: vi.fn()
	}

	const roleRepo = {
		findByName: vi.fn(),
		create: vi.fn()
	}

	const logger = {
		info: vi.fn(),
		warn: vi.fn(),
		error: vi.fn()
	} as unknown as Logger

	const makeContainer = (): DependencyContainer =>
		({
			repositoryManager: {
				get: (name: string) => {
					if (name === 'organization') return organizationRepo
					if (name === 'role') return roleRepo
					throw new Error(`Repo ${name} not mocked`)
				}
			},
			logger
		}) as unknown as DependencyContainer

	const makeJob = (
		data: Record<string, unknown>,
		orgId = 'org-123'
	): RoleCreateJobInterface =>
		({
			getData: () => data,
			logger,
			getAttempts: () => 1,
			getUser: () => ({
				id: 'user-123',
				email: 'user@example.com',
				name: 'Test User',
				membership: {
					id: 'membership-abc',
					organization: { id: orgId, name: 'Acme', timezone: 'UTC', scope: 'TENANT' },
					role: { id: 'role-abc', name: 'owner', label: 'Owner', scope: 'TENANT' },
					permissions: {
						'role.create': true,
						'role.read': true
					}
				}
			})
		}) as unknown as RoleCreateJobInterface

	const makeSystemJob = (data: Record<string, unknown>): RoleCreateJobInterface =>
		({
			getData: () => data,
			logger,
			getAttempts: () => 1,
			getUser: () => ({
				id: 'user-system',
				email: 'system@example.com',
				name: 'System User',
				membership: {
					id: 'membership-sys',
					organization: { id: 'org-system', name: 'System', timezone: 'UTC', scope: 'TENANT' },
					role: { id: 'role-sys', name: 'superAdmin', label: 'Super Admin', scope: 'SYSTEM' },
					permissions: { 'role.create': true }
				}
			})
		}) as unknown as RoleCreateJobInterface

	const mockOrganization = {
		id: 'org-123',
		name: 'Acme Corporation',
		slug: 'acme-corporation',
		email: 'info@acme.com',
		timezone: 'UTC',
		scope: 'TENANT' as const,
		config: {},
		createdAt: new Date('2024-01-01'),
		updatedAt: new Date('2024-01-01'),
		deletedAt: null
	}

	const mockRole: Role = {
		id: 'role-123',
		organizationId: 'org-123',
		name: 'admin',
		label: 'Administrator',
		description: 'Full access administrator role',
		active: true,
		scope: 'TENANT',
		config: {},
		createdAt: new Date('2024-01-01'),
		updatedAt: new Date('2024-01-01'),
		deletedAt: null
	}

	beforeEach(() => {
		vi.clearAllMocks()
	})

	it('should have role.create permission', () => {
		expect(RoleCreateUseCase.permission).toBe('role.create')
	})

	it('should provide permission validation data', async () => {
		const mockUser = {
			id: 'user-123',
			email: 'user@example.com',
			name: 'Test User',
			membership: {
				permissions: {
					'role.create': true,
					'role.read': true
				}
			}
		}

		const job = {
			getUser: () => mockUser
		} as unknown as RoleCreateJobInterface

		const result = await RoleCreateUseCase.getPermissionValidationData(
			job,
			{} as unknown as DependencyContainer
		)

		expect(result).toHaveProperty('schema')
		expect(result).toHaveProperty('data')
		expect(result.schema).toHaveProperty('permission')
		expect(result.data).toEqual({ permission: 'role.create' })
	})

	it('should create role with all provided data', async () => {
		const container = makeContainer()
		const useCase = new RoleCreateUseCase(container)

		organizationRepo.findById.mockResolvedValue(mockOrganization)
		roleRepo.findByName.mockResolvedValue(null)
		roleRepo.create.mockResolvedValue(mockRole)

		const job = makeJob({
			organizationId: 'org-123',
			name: 'admin',
			label: 'Administrator',
			description: 'Full access administrator role',
			active: true,
			config: {},
			permissionKeys: ['user.create', 'user.read', 'user.update']
		})

		const result = await useCase.run(job)

		expect(organizationRepo.findById).toHaveBeenCalledWith('org-123')
		expect(roleRepo.findByName).toHaveBeenCalledWith('admin', 'org-123')
		expect(roleRepo.create).toHaveBeenCalledWith(
			expect.objectContaining({
				organizationId: 'org-123',
				name: 'admin',
				label: 'Administrator',
				description: 'Full access administrator role',
				active: true,
				config: {},
				permissionKeys: ['user.create', 'user.read', 'user.update']
			})
		)

		expect(result.data).toEqual(mockRole)
		expect(result.metadata?.message).toBe('Role created successfully.')
		expect(result.metadata?.attempts).toBe(1)
	})

	it('should throw error if organization not found', async () => {
		const container = makeContainer()
		const useCase = new RoleCreateUseCase(container)

		organizationRepo.findById.mockResolvedValue(null)

		const job = makeJob({
			organizationId: 'org-123',
			name: 'admin',
			label: 'Administrator'
		})

		await expect(useCase.run(job)).rejects.toThrow('Organization not found')
		await expect(useCase.run(job)).rejects.toMatchObject({ statusCode: 404 })

		expect(logger.warn).toHaveBeenCalled()
		expect(roleRepo.findByName).not.toHaveBeenCalled()
		expect(roleRepo.create).not.toHaveBeenCalled()
	})

	it('should throw error if role name already exists in organization', async () => {
		const container = makeContainer()
		const useCase = new RoleCreateUseCase(container)

		organizationRepo.findById.mockResolvedValue(mockOrganization)
		roleRepo.findByName.mockResolvedValue(mockRole)

		const job = makeJob({
			organizationId: 'org-123',
			name: 'admin',
			label: 'Administrator'
		})

		await expect(useCase.run(job)).rejects.toThrow(
			'Role name already exists in this organization'
		)
		await expect(useCase.run(job)).rejects.toMatchObject({ statusCode: 400 })

		expect(logger.warn).toHaveBeenCalled()
		expect(roleRepo.create).not.toHaveBeenCalled()
	})

	it('should set default active to true when not provided', async () => {
		const container = makeContainer()
		const useCase = new RoleCreateUseCase(container)

		organizationRepo.findById.mockResolvedValue(mockOrganization)
		roleRepo.findByName.mockResolvedValue(null)
		roleRepo.create.mockResolvedValue({
			...mockRole,
			active: true
		})

		const job = makeJob({
			organizationId: 'org-123',
			name: 'viewer',
			label: 'Viewer'
		})

		await useCase.run(job)

		expect(roleRepo.create).toHaveBeenCalledWith(
			expect.objectContaining({
				active: true
			})
		)
	})

	it('should respect active flag when explicitly set to false', async () => {
		const container = makeContainer()
		const useCase = new RoleCreateUseCase(container)

		organizationRepo.findById.mockResolvedValue(mockOrganization)
		roleRepo.findByName.mockResolvedValue(null)
		roleRepo.create.mockResolvedValue({
			...mockRole,
			active: false
		})

		const job = makeJob({
			organizationId: 'org-123',
			name: 'disabled_role',
			label: 'Disabled Role',
			active: false
		})

		await useCase.run(job)

		expect(roleRepo.create).toHaveBeenCalledWith(
			expect.objectContaining({
				active: false
			})
		)
	})

	it('should set description to null when not provided', async () => {
		const container = makeContainer()
		const useCase = new RoleCreateUseCase(container)

		organizationRepo.findById.mockResolvedValue(mockOrganization)
		roleRepo.findByName.mockResolvedValue(null)
		roleRepo.create.mockResolvedValue({
			...mockRole,
			description: null
		})

		const job = makeJob({
			organizationId: 'org-123',
			name: 'minimal_role',
			label: 'Minimal Role'
		})

		await useCase.run(job)

		expect(roleRepo.create).toHaveBeenCalledWith(
			expect.objectContaining({
				description: null
			})
		)
	})

	it('should set default empty config when not provided', async () => {
		const container = makeContainer()
		const useCase = new RoleCreateUseCase(container)

		organizationRepo.findById.mockResolvedValue(mockOrganization)
		roleRepo.findByName.mockResolvedValue(null)
		roleRepo.create.mockResolvedValue({
			...mockRole,
			config: {}
		})

		const job = makeJob({
			organizationId: 'org-123',
			name: 'viewer',
			label: 'Viewer'
		})

		await useCase.run(job)

		expect(roleRepo.create).toHaveBeenCalledWith(
			expect.objectContaining({
				config: {}
			})
		)
	})

	it('should preserve provided config object', async () => {
		const container = makeContainer()
		const useCase = new RoleCreateUseCase(container)

		const customConfig = { theme: 'dark', defaultDashboard: 'analytics' }

		organizationRepo.findById.mockResolvedValue(mockOrganization)
		roleRepo.findByName.mockResolvedValue(null)
		roleRepo.create.mockResolvedValue({
			...mockRole,
			config: customConfig
		})

		const job = makeJob({
			organizationId: 'org-123',
			name: 'admin',
			label: 'Administrator',
			config: customConfig
		})

		await useCase.run(job)

		expect(roleRepo.create).toHaveBeenCalledWith(
			expect.objectContaining({
				config: customConfig
			})
		)
	})

	it('should set default empty permission keys array when not provided', async () => {
		const container = makeContainer()
		const useCase = new RoleCreateUseCase(container)

		organizationRepo.findById.mockResolvedValue(mockOrganization)
		roleRepo.findByName.mockResolvedValue(null)
		roleRepo.create.mockResolvedValue({
			...mockRole,
			permissionKeys: []
		})

		const job = makeJob({
			organizationId: 'org-123',
			name: 'minimal_role',
			label: 'Minimal Role'
		})

		await useCase.run(job)

		expect(roleRepo.create).toHaveBeenCalledWith(
			expect.objectContaining({
				permissionKeys: []
			})
		)
	})

	it('should preserve provided permission keys array', async () => {
		const container = makeContainer()
		const useCase = new RoleCreateUseCase(container)

		const permissionKeys = [
			'user.create',
			'user.read',
			'user.update',
			'user.delete'
		]

		organizationRepo.findById.mockResolvedValue(mockOrganization)
		roleRepo.findByName.mockResolvedValue(null)
		roleRepo.create.mockResolvedValue({
			...mockRole,
			permissionKeys
		})

		const job = makeJob({
			organizationId: 'org-123',
			name: 'admin',
			label: 'Administrator',
			permissionKeys
		})

		await useCase.run(job)

		expect(roleRepo.create).toHaveBeenCalledWith(
			expect.objectContaining({
				permissionKeys
			})
		)
	})

	it('should set scope to TENANT', async () => {
		const container = makeContainer()
		const useCase = new RoleCreateUseCase(container)

		organizationRepo.findById.mockResolvedValue(mockOrganization)
		roleRepo.findByName.mockResolvedValue(null)
		roleRepo.create.mockResolvedValue(mockRole)

		const job = makeJob({
			organizationId: 'org-123',
			name: 'viewer',
			label: 'Viewer'
		})

		await useCase.run(job)

		expect(roleRepo.create).toHaveBeenCalledWith(
			expect.objectContaining({
				scope: 'TENANT'
			})
		)
	})

	it('should log successful role creation', async () => {
		const container = makeContainer()
		const useCase = new RoleCreateUseCase(container)

		organizationRepo.findById.mockResolvedValue(mockOrganization)
		roleRepo.findByName.mockResolvedValue(null)
		roleRepo.create.mockResolvedValue(mockRole)

		const job = makeJob({
			organizationId: 'org-123',
			name: 'admin',
			label: 'Administrator'
		})

		await useCase.run(job)

		expect(logger.info).toHaveBeenCalledWith(
			'Role admin created successfully in organization org-123'
		)
	})

	it('should check role name uniqueness within specific organization', async () => {
		const container = makeContainer()
		const useCase = new RoleCreateUseCase(container)

		organizationRepo.findById.mockResolvedValue(mockOrganization)
		roleRepo.findByName.mockResolvedValue(null)
		roleRepo.create.mockResolvedValue(mockRole)

		const job = makeJob({
			organizationId: 'org-123',
			name: 'admin',
			label: 'Administrator'
		})

		await useCase.run(job)

		// Verify that findByName is called with both name and organizationId
		expect(roleRepo.findByName).toHaveBeenCalledWith('admin', 'org-123')
	})

	it('should return proper response structure', async () => {
		const container = makeContainer()
		const useCase = new RoleCreateUseCase(container)

		organizationRepo.findById.mockResolvedValue(mockOrganization)
		roleRepo.findByName.mockResolvedValue(null)
		roleRepo.create.mockResolvedValue(mockRole)

		const job = makeJob({
			organizationId: 'org-123',
			name: 'admin',
			label: 'Administrator'
		})

		const result = await useCase.run(job)

		expect(result).toHaveProperty('data')
		expect(result).toHaveProperty('metadata')
		expect(result.metadata).toHaveProperty('attempts')
		expect(result.metadata).toHaveProperty('message')
		expect(result.data).toEqual(mockRole)
	})

	it('should create multiple roles with different names in same organization', async () => {
		const container = makeContainer()
		const useCase = new RoleCreateUseCase(container)

		organizationRepo.findById.mockResolvedValue(mockOrganization)
		roleRepo.findByName.mockResolvedValue(null)

		const roles = [
			{ name: 'admin', label: 'Administrator' },
			{ name: 'editor', label: 'Editor' },
			{ name: 'viewer', label: 'Viewer' }
		]

		for (const roleData of roles) {
			const mockRoleInstance = {
				...mockRole,
				name: roleData.name,
				label: roleData.label
			}

			roleRepo.create.mockResolvedValue(mockRoleInstance)

			const job = makeJob({
				organizationId: 'org-123',
				name: roleData.name,
				label: roleData.label
			})

			const result = await useCase.run(job)

			expect(result.data.name).toBe(roleData.name)
			expect(result.data.label).toBe(roleData.label)

			vi.clearAllMocks()
			organizationRepo.findById.mockResolvedValue(mockOrganization)
			roleRepo.findByName.mockResolvedValue(null)
		}
	})

	it('should handle empty permission keys array', async () => {
		const container = makeContainer()
		const useCase = new RoleCreateUseCase(container)

		organizationRepo.findById.mockResolvedValue(mockOrganization)
		roleRepo.findByName.mockResolvedValue(null)
		roleRepo.create.mockResolvedValue({
			...mockRole,
			permissionKeys: []
		})

		const job = makeJob({
			organizationId: 'org-123',
			name: 'viewer',
			label: 'Viewer',
			permissionKeys: []
		})

		await useCase.run(job)

		expect(roleRepo.create).toHaveBeenCalledWith(
			expect.objectContaining({
				permissionKeys: []
			})
		)
	})

	it('should handle multiple permission keys', async () => {
		const container = makeContainer()
		const useCase = new RoleCreateUseCase(container)

		const manyPermissions = [
			'user.create',
			'user.read',
			'user.update',
			'user.delete',
			'organization.read',
			'organization.update',
			'role.create',
			'role.read',
			'role.update'
		]

		organizationRepo.findById.mockResolvedValue(mockOrganization)
		roleRepo.findByName.mockResolvedValue(null)
		roleRepo.create.mockResolvedValue({
			...mockRole,
			permissionKeys: manyPermissions
		})

		const job = makeJob({
			organizationId: 'org-123',
			name: 'admin',
			label: 'Administrator',
			permissionKeys: manyPermissions
		})

		const result = await useCase.run(job)

		expect(result.data.id).toBe('role-123')
		expect(roleRepo.create).toHaveBeenCalledWith(
			expect.objectContaining({
				permissionKeys: manyPermissions
			})
		)
	})

	it('should throw ForbiddenError when TENANT user targets a different organization', async () => {
		const container = makeContainer()
		const useCase = new RoleCreateUseCase(container)

		const job = makeJob({ organizationId: 'org-456', name: 'admin', label: 'Admin' }, 'org-123')

		await expect(useCase.run(job)).rejects.toThrow('Access to organization resources is forbidden')

		expect(organizationRepo.findById).not.toHaveBeenCalled()
	})

	it('should allow SYSTEM user to create a role in any organization', async () => {
		const container = makeContainer()
		const useCase = new RoleCreateUseCase(container)

		organizationRepo.findById.mockResolvedValue(mockOrganization)
		roleRepo.findByName.mockResolvedValue(null)
		roleRepo.create.mockResolvedValue(mockRole)

		const job = makeSystemJob({
			organizationId: 'org-123',
			name: 'admin',
			label: 'Administrator'
		})

		const result = await useCase.run(job)

		expect(result.data).toEqual(mockRole)
	})
})
