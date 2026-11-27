import { vi } from 'vitest'
import { DependencyContainer } from '../../../types/core/dependencyContainer'
import { MembershipRepository } from './MembershipRepository'

describe('MembershipRepository', () => {
	let repository: MembershipRepository
	let dbMock: {
		membership: {
			findFirst: ReturnType<typeof vi.fn>
			findMany: ReturnType<typeof vi.fn>
			create: ReturnType<typeof vi.fn>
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
				create: vi.fn(),
				update: vi.fn()
			}
		}
		containerMock = {
			logger: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() }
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
				role: { select: { id: true, name: true, label: true, scope: true } }
			}
		})
		expect(result).toMatchObject({
			id: 'm1',
			organization: { id: 'o1', name: 'Org1', timezone: 'UTC', scope: 'TENANT' },
			role: { id: 'r1', name: 'admin', label: 'Admin', scope: 'SYSTEM' },
			status: 'active',
			isOwner: true
		})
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
				organization: { id: 'o2', name: 'Org2', timezone: 'UTC', scope: 'SYSTEM' },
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
				role: { select: { id: true, name: true, label: true, scope: true } }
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
				role: { select: { id: true, name: true, label: true, scope: true } }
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
		const result = await repository.update('m1', { status: 'active', isOwner: false })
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
})
