import { vi } from 'vitest'
import { NotFoundError } from '../../../errors'
import { DependencyContainer } from '../../../types/core/dependencyContainer'
import { NormalizedPaginationInput } from '../../../types/pagination'
import { utils } from '../../../utils'
import { MembershipRepository } from './MembershipRepository'

describe('MembershipRepository', () => {
	let repository: MembershipRepository
	let dbMock: {
		membership: {
			findFirst: ReturnType<typeof vi.fn>
			findMany: ReturnType<typeof vi.fn>
			count: ReturnType<typeof vi.fn>
			create: ReturnType<typeof vi.fn>
			update: ReturnType<typeof vi.fn>
		}
		membershipModule: {
			upsert: ReturnType<typeof vi.fn>
			findFirst: ReturnType<typeof vi.fn>
			update: ReturnType<typeof vi.fn>
		}
	}
	let containerMock: DependencyContainer

	const mockPrismaMember = {
		id: 'm1',
		organization: { id: 'o1', name: 'Org1', timezone: 'UTC', scope: 'TENANT' },
		role: { id: 'r1', name: 'admin', label: 'Admin', scope: 'SYSTEM' },
		status: 'active',
		isOwner: true,
		config: { foo: 'bar' },
		invitedAt: null,
		joinedAt: new Date(),
		createdAt: new Date(),
		updatedAt: new Date(),
		deletedAt: null
	}

	beforeEach(() => {
		dbMock = {
			membership: {
				findFirst: vi.fn(),
				findMany: vi.fn(),
				count: vi.fn(),
				create: vi.fn(),
				update: vi.fn()
			},
			membershipModule: {
				upsert: vi.fn(),
				findFirst: vi.fn(),
				update: vi.fn()
			}
		}
		containerMock = {
			logger: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() },
			utils
		} as unknown as DependencyContainer
		repository = new MembershipRepository(
			dbMock as unknown as ConstructorParameters<
				typeof MembershipRepository
			>[0],
			containerMock
		)
	})

	it('should find membership by user and organization', async () => {
		dbMock.membership.findFirst.mockResolvedValue(mockPrismaMember)
		const result = await repository.findById('m1')
		expect(dbMock.membership.findFirst).toHaveBeenCalledWith({
			where: {
				id: 'm1',
				status: 'active',
				deletedAt: null,
				user: { deletedAt: null, status: 'active' }
			},
			include: {
				organization: {
					select: { id: true, name: true, timezone: true, scope: true }
				},
				role: { select: { id: true, name: true, label: true, scope: true } },
				modules: {
					where: { deletedAt: null },
					include: {
						module: {
							select: { key: true, active: true, deletedAt: true }
						}
					}
				}
			}
		})
		expect(result).toMatchObject({
			id: 'm1',
			organization: {
				id: 'o1',
				name: 'Org1',
				timezone: 'UTC',
				scope: 'TENANT'
			},
			role: { id: 'r1', name: 'admin', label: 'Admin', scope: 'SYSTEM' },
			status: 'active',
			isOwner: true
		})
	})

	it('should map membership modules when present', async () => {
		dbMock.membership.findFirst.mockResolvedValue({
			...mockPrismaMember,
			modules: [
				{
					id: 'mm1',
					enabled: true,
					config: { limit: 10 },
					deletedAt: null,
					module: { key: 'users', active: true, deletedAt: null }
				}
			]
		})
		const result = await repository.findById('m1')
		expect(result?.modules).toEqual([
			{
				id: 'mm1',
				enabled: true,
				config: { limit: 10 },
				deletedAt: null,
				module: { key: 'users', active: true, deletedAt: null }
			}
		])
	})

	it('should return null if membership not found', async () => {
		dbMock.membership.findFirst.mockResolvedValue(null)
		const result = await repository.findById('m2')
		expect(result).toBeNull()
	})

	it('should find all memberships for a user', async () => {
		dbMock.membership.findMany.mockResolvedValue([
			mockPrismaMember,
			{
				id: 'm2',
				organization: {
					id: 'o2',
					name: 'Org2',
					timezone: 'UTC',
					scope: 'SYSTEM'
				},
				role: { id: 'r2', name: 'user', label: 'User', scope: 'TENANT' },
				status: 'pending',
				isOwner: false,
				config: {},
				invitedAt: null,
				joinedAt: null,
				createdAt: new Date(),
				updatedAt: new Date(),
				deletedAt: null
			}
		])
		const result = await repository.findAllByUser('u1')
		expect(dbMock.membership.findMany).toHaveBeenCalledWith({
			where: { userId: 'u1', deletedAt: null },
			include: {
				organization: {
					select: { id: true, name: true, timezone: true, scope: true }
				},
				role: { select: { id: true, name: true, label: true, scope: true } },
				modules: {
					where: { deletedAt: null },
					include: {
						module: {
							select: { key: true, active: true, deletedAt: true }
						}
					}
				}
			}
		})
		expect(result).toHaveLength(2)
		expect(result[0].organization.id).toBe('o1')
		expect(result[1].organization.id).toBe('o2')
	})

	it('should find all memberships scoped to an organization', async () => {
		dbMock.membership.findMany.mockResolvedValue([mockPrismaMember])
		const result = await repository.findAll('o1')
		expect(dbMock.membership.findMany).toHaveBeenCalledWith({
			where: { organizationId: 'o1', deletedAt: null },
			include: {
				organization: {
					select: { id: true, name: true, timezone: true, scope: true }
				},
				role: { select: { id: true, name: true, label: true, scope: true } },
				modules: {
					where: { deletedAt: null },
					include: {
						module: {
							select: { key: true, active: true, deletedAt: true }
						}
					}
				}
			}
		})
		expect(result).toHaveLength(1)
		expect(result[0].id).toBe('m1')
	})

	it('should find all memberships without org scope', async () => {
		dbMock.membership.findMany.mockResolvedValue([mockPrismaMember])
		await repository.findAll()
		expect(dbMock.membership.findMany).toHaveBeenCalledWith({
			where: { deletedAt: null },
			include: expect.any(Object)
		})
	})

	it('should update a membership', async () => {
		const updated = { ...mockPrismaMember, status: 'active', isOwner: false }
		dbMock.membership.update.mockResolvedValue(updated)
		const result = await repository.update('m1', {
			status: 'active',
			isOwner: false
		})
		expect(dbMock.membership.update).toHaveBeenCalledWith(
			expect.objectContaining({
				where: { id: 'm1' },
				data: expect.objectContaining({ status: 'active', isOwner: false })
			})
		)
		expect(result.id).toBe('m1')
		expect(result.status).toBe('active')
	})

	it('should update a membership with a new role', async () => {
		dbMock.membership.update.mockResolvedValue(mockPrismaMember)
		await repository.update('m1', { roleId: 'r2' })
		expect(dbMock.membership.update).toHaveBeenCalledWith(
			expect.objectContaining({
				data: expect.objectContaining({ role: { connect: { id: 'r2' } } })
			})
		)
	})

	it('should soft-delete a membership', async () => {
		dbMock.membership.update.mockResolvedValue({ id: 'm1' })
		const result = await repository.delete('m1')
		expect(dbMock.membership.update).toHaveBeenCalledWith(
			expect.objectContaining({
				where: { id: 'm1' },
				data: expect.objectContaining({ deletedAt: expect.any(Date) })
			})
		)
		expect(result).toBe(true)
	})

	it('should soft-delete scoped to an organization', async () => {
		dbMock.membership.update.mockResolvedValue({ id: 'm1' })
		await repository.delete('m1', 'o1')
		expect(dbMock.membership.update).toHaveBeenCalledWith(
			expect.objectContaining({
				where: { id: 'm1', organizationId: 'o1' }
			})
		)
	})

	it('should create a membership with config', async () => {
		dbMock.membership.create.mockResolvedValue(mockPrismaMember)
		const result = await repository.create({
			organizationId: 'o1',
			userId: 'u1',
			roleId: 'r1',
			status: 'active',
			isOwner: false,
			config: { foo: 'bar' },
			invitedAt: null,
			joinedAt: new Date()
		})
		expect(dbMock.membership.create).toHaveBeenCalledWith(
			expect.objectContaining({
				data: expect.objectContaining({
					config: { foo: 'bar' },
					user: { connect: { id: 'u1' } },
					organization: { connect: { id: 'o1' } },
					role: { connect: { id: 'r1' } }
				})
			})
		)
		expect(result.id).toBe('m1')
	})

	it('should create a membership without config', async () => {
		dbMock.membership.create.mockResolvedValue(mockPrismaMember)
		await repository.create({
			organizationId: 'o1',
			userId: 'u1',
			roleId: 'r1',
			status: 'active',
			isOwner: false,
			invitedAt: null,
			joinedAt: null
		})
		expect(dbMock.membership.create).toHaveBeenCalledWith(
			expect.objectContaining({
				data: expect.objectContaining({ config: undefined })
			})
		)
	})

	it('should update a membership scoped to an organization with config', async () => {
		dbMock.membership.update.mockResolvedValue(mockPrismaMember)
		await repository.update(
			'm1',
			{ status: 'suspended', config: { reason: 'test' } },
			'o1'
		)
		expect(dbMock.membership.update).toHaveBeenCalledWith(
			expect.objectContaining({
				where: { id: 'm1', organizationId: 'o1' },
				data: expect.objectContaining({
					status: 'suspended',
					config: { reason: 'test' }
				})
			})
		)
	})

	it('should find many memberships with all filters', async () => {
		const pagination: NormalizedPaginationInput = {
			page: 2,
			limit: 10,
			sortBy: 'createdAt',
			sortOrder: 'desc',
			skip: 10
		}
		dbMock.membership.count.mockResolvedValue(25)
		dbMock.membership.findMany.mockResolvedValue([mockPrismaMember])

		const result = await repository.findMany(
			{
				organizationId: 'o1',
				userId: 'u1',
				roleId: 'r1',
				status: 'active'
			},
			pagination
		)

		const expectedWhere = {
			deletedAt: null,
			organizationId: 'o1',
			userId: 'u1',
			roleId: 'r1',
			status: 'active'
		}
		expect(dbMock.membership.count).toHaveBeenCalledWith({
			where: expectedWhere
		})
		expect(dbMock.membership.findMany).toHaveBeenCalledWith({
			where: expectedWhere,
			skip: 10,
			take: 10,
			orderBy: { createdAt: 'desc' },
			include: expect.any(Object)
		})
		expect(result.items).toHaveLength(1)
		expect(result.pagination).toMatchObject({
			currentPage: 2,
			totalPages: 3,
			totalItems: 25,
			itemsPerPage: 10,
			hasNextPage: true,
			hasPreviousPage: true
		})
	})

	it('should find many memberships without filters', async () => {
		const pagination: NormalizedPaginationInput = {
			page: 1,
			limit: 20,
			sortBy: 'createdAt',
			sortOrder: 'asc',
			skip: 0
		}
		dbMock.membership.count.mockResolvedValue(0)
		dbMock.membership.findMany.mockResolvedValue([])

		const result = await repository.findMany({}, pagination)

		expect(dbMock.membership.count).toHaveBeenCalledWith({
			where: { deletedAt: null }
		})
		expect(result.items).toHaveLength(0)
		expect(result.pagination.totalItems).toBe(0)
	})

	it('should throw NotFoundError when getting permissions of a missing membership', async () => {
		dbMock.membership.findFirst.mockResolvedValue(null)
		await expect(repository.getPermissions('missing')).rejects.toThrow(
			NotFoundError
		)
	})

	it('should activate a membership module', async () => {
		const record = {
			id: 'mm1',
			enabled: true,
			config: {},
			deletedAt: null,
			module: { key: 'users', active: true, deletedAt: null }
		}
		dbMock.membershipModule.upsert.mockResolvedValue(record)

		const result = await repository.activateModule('m1', 'mod1')

		expect(dbMock.membershipModule.upsert).toHaveBeenCalledWith({
			where: { memberId_moduleId: { memberId: 'm1', moduleId: 'mod1' } },
			update: { enabled: true, deletedAt: null },
			create: { memberId: 'm1', moduleId: 'mod1', enabled: true },
			include: {
				module: {
					select: { key: true, active: true, deletedAt: true }
				}
			}
		})
		expect(result).toEqual(record)
	})

	it('should deactivate a membership module', async () => {
		dbMock.membershipModule.findFirst.mockResolvedValue({ id: 'mm1' })
		dbMock.membershipModule.update.mockResolvedValue({ id: 'mm1' })

		const result = await repository.deactivateModule('m1', 'mod1')

		expect(dbMock.membershipModule.findFirst).toHaveBeenCalledWith({
			where: { memberId: 'm1', moduleId: 'mod1', deletedAt: null }
		})
		expect(dbMock.membershipModule.update).toHaveBeenCalledWith({
			where: { id: 'mm1' },
			data: { enabled: false, deletedAt: expect.any(Date) }
		})
		expect(result).toBe(true)
	})

	it('should throw NotFoundError when deactivating a missing membership module', async () => {
		dbMock.membershipModule.findFirst.mockResolvedValue(null)

		await expect(repository.deactivateModule('m1', 'mod1')).rejects.toThrow(
			NotFoundError
		)
		expect(dbMock.membershipModule.update).not.toHaveBeenCalled()
	})

	it('should resolve permissions from role and membership overrides', async () => {
		const buildPermission = (key: string, overrides = {}) => ({
			id: `p-${key}`,
			key,
			label: key,
			description: null,
			scope: 'GLOBAL',
			config: {},
			active: true,
			moduleId: null,
			createdAt: new Date(),
			updatedAt: new Date(),
			deletedAt: null,
			...overrides
		})

		dbMock.membership.findFirst.mockResolvedValue({
			...mockPrismaMember,
			permissions: [
				{
					permission: buildPermission('membership.create'),
					config: { limit: 5 },
					disabled: false
				},
				{
					permission: buildPermission('role.view'),
					config: {},
					disabled: true
				},
				{
					permission: buildPermission('membership.inactive', { active: false }),
					config: {},
					disabled: false
				},
				{
					permission: buildPermission('membership.deleted', {
						deletedAt: new Date()
					}),
					config: {},
					disabled: false
				}
			],
			role: {
				...mockPrismaMember.role,
				permissions: [
					{ permission: buildPermission('role.edit'), config: {} },
					{ permission: buildPermission('role.view'), config: {} },
					{
						permission: buildPermission('role.inactive', { active: false }),
						config: {}
					},
					{
						permission: buildPermission('role.deleted', {
							deletedAt: new Date()
						}),
						config: {}
					}
				]
			}
		})

		const result = await repository.getPermissions('m1')

		expect(Object.keys(result).sort()).toEqual([
			'membership.create',
			'role.edit'
		])
		expect(result['membership.create'].config).toEqual({ limit: 5 })
	})
})
