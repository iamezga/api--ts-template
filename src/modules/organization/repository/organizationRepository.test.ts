import { vi } from 'vitest'
import { DependencyContainer } from '../../../types/core/dependencyContainer'
import {
	createContainerMock,
	createLoggerMock,
	createRepositoryManagerMock
} from '../../../test-utils/mocks'
import {
	Organization,
	OrganizationCreateInput,
	OrganizationUpdateInput
} from '../entities/Organization'
import { OrganizationRepository } from '../repository/OrganizationRepository'

describe('OrganizationRepository', () => {
	let repository: OrganizationRepository
	let dbMock: {
		organization: {
			findUnique: ReturnType<typeof vi.fn>
			findFirst: ReturnType<typeof vi.fn>
			findMany: ReturnType<typeof vi.fn>
			count: ReturnType<typeof vi.fn>
			create: ReturnType<typeof vi.fn>
			update: ReturnType<typeof vi.fn>
		}
	}
	let loggerMock: ReturnType<typeof createLoggerMock>
	let containerMock: DependencyContainer

	beforeEach(() => {
		dbMock = {
			organization: {
				findUnique: vi.fn(),
				findFirst: vi.fn(),
				findMany: vi.fn(),
				count: vi.fn(),
				create: vi.fn(),
				update: vi.fn()
			}
		}

		loggerMock = createLoggerMock()

		containerMock = createContainerMock({
			logger: loggerMock,
			repositoryManager: createRepositoryManagerMock()
		})

		// Use constructor injection instead of setContext
		repository = new OrganizationRepository(
			dbMock as unknown as ConstructorParameters<
				typeof OrganizationRepository
			>[0],
			containerMock
		)
	})

	it('should initialize repository and log info', () => {
		expect(loggerMock.debug).toHaveBeenCalledWith(
			'Repository initialized: organization'
		)
	})

	it('should create a new organization', async () => {
		const input: OrganizationCreateInput = {
			name: 'Org1',
			slug: 'Org1',
			email: 'a@b.com',
			phone: '123',
			address: 'Street 1'
		}
		const createdOrg: Organization = {
			...input,
			id: '1',
			createdAt: new Date(),
			updatedAt: new Date(),
			deletedAt: null
		} as unknown as Organization

		dbMock.organization.create.mockResolvedValue(createdOrg)

		const result = await repository.create(input)
		expect(dbMock.organization.create).toHaveBeenCalledWith({ data: input })
		expect(result).toEqual(createdOrg)
	})

	it('should update an existing organization', async () => {
		const updateData: OrganizationUpdateInput = { address: 'Updated Street' }
		const updatedOrg: Organization = {
			id: '1',
			name: 'Org1',
			slug: 'Org1',
			email: 'a@b.com',
			phone: '123',
			address: 'Updated Street',
			timezone: 'UTC',
			scope: 'TENANT',
			config: {},
			createdAt: new Date(),
			updatedAt: new Date(),
			deletedAt: null
		}

		dbMock.organization.update.mockResolvedValue(updatedOrg)

		const result = await repository.update('1', updateData)
		expect(dbMock.organization.update).toHaveBeenCalledWith({
			where: { id: '1' },
			data: updateData
		})
		expect(result).toEqual(updatedOrg)
	})

	it('should delete an organization and return true', async () => {
		dbMock.organization.update.mockResolvedValue({ id: '1' })
		const result = await repository.delete('1')
		expect(dbMock.organization.update).toHaveBeenCalledWith({
			where: { id: '1' },
			data: { deletedAt: expect.any(Date) },
			select: { id: true }
		})
		expect(result).toBe(true)
	})

	it('should return false if delete fails', async () => {
		dbMock.organization.update.mockResolvedValue(null)
		const result = await repository.delete('missing')
		expect(result).toBe(false)
	})

	it('should find organization by id', async () => {
		const org: Organization = {
			id: '1',
			name: 'Org1',
			slug: 'Org1',
			email: 'a@b.com',
			phone: '123',
			address: 'Street 1',
			timezone: 'UTC',
			scope: 'TENANT',
			config: {},
			createdAt: new Date(),
			updatedAt: new Date(),
			deletedAt: null
		}
		dbMock.organization.findUnique.mockResolvedValue(org)

		const result = await repository.findById('1')
		expect(dbMock.organization.findUnique).toHaveBeenCalledWith({
			where: { id: '1', deletedAt: null }
		})
		expect(result).toEqual(org)
	})

	it('should return null if findById does not find anything', async () => {
		dbMock.organization.findUnique.mockResolvedValue(null)
		const result = await repository.findById('missing')
		expect(result).toBeNull()
	})

	it('should find organization by name', async () => {
		const org: Organization = {
			id: '1',
			name: 'Org1',
			slug: 'Org1',
			email: 'a@b.com',
			phone: '123',
			address: 'Street 1',
			timezone: 'UTC',
			scope: 'TENANT',
			config: {},
			createdAt: new Date(),
			updatedAt: new Date(),
			deletedAt: null
		}
		dbMock.organization.findFirst.mockResolvedValue(org)

		const result = await repository.findByName('Org1')
		expect(dbMock.organization.findFirst).toHaveBeenCalledWith({
			where: { name: 'Org1', deletedAt: null }
		})
		expect(result).toEqual(org)
	})

	it('should return null if findByName does not find anything', async () => {
		dbMock.organization.findFirst.mockResolvedValue(null)
		const result = await repository.findByName('MissingOrg')
		expect(result).toBeNull()
	})

	it('should find all non-deleted organizations', async () => {
		const orgs: Organization[] = [
			{
				id: '1',
				name: 'Org1',
				slug: 'Org1',
				email: 'a@b.com',
				phone: '123',
				address: 'Street 1',
				timezone: 'UTC',
				scope: 'TENANT',
				config: {},
				createdAt: new Date(),
				updatedAt: new Date(),
				deletedAt: null
			},
			{
				id: '2',
				name: 'Org2',
				slug: 'Org2',
				email: 'b@b.com',
				phone: '456',
				address: 'Street 2',
				timezone: 'UTC',
				scope: 'TENANT',
				config: {},
				createdAt: new Date(),
				updatedAt: new Date(),
				deletedAt: null
			}
		]
		dbMock.organization.findMany.mockResolvedValue(orgs)

		const result = await repository.findAll()
		expect(dbMock.organization.findMany).toHaveBeenCalledWith({
			where: { deletedAt: null }
		})
		expect(result).toEqual(orgs)
	})

	it('should paginate organizations using the requested filters', async () => {
		dbMock.organization.count.mockResolvedValue(15)
		dbMock.organization.findMany.mockResolvedValue([])

		const result = await repository.findMany(
			{ organizationId: 'org-1', scope: 'TENANT', name: 'acme' },
			{ page: 2, limit: 10, skip: 10, sortBy: 'name', sortOrder: 'asc' }
		)

		const where = {
			deletedAt: null,
			id: 'org-1',
			scope: 'TENANT',
			name: { contains: 'acme', mode: 'insensitive' }
		}
		expect(dbMock.organization.count).toHaveBeenCalledWith({ where })
		expect(dbMock.organization.findMany).toHaveBeenCalledWith({
			where,
			skip: 10,
			take: 10,
			orderBy: { name: 'asc' }
		})
		expect(result.pagination).toMatchObject({
			currentPage: 2,
			totalItems: 15,
			totalPages: 2,
			itemsPerPage: 10
		})
	})

	it('should paginate organizations with default filters when none are given', async () => {
		dbMock.organization.count.mockResolvedValue(0)
		dbMock.organization.findMany.mockResolvedValue([])

		await repository.findMany(
			{},
			{ page: 1, limit: 10, skip: 0, sortBy: 'name', sortOrder: 'asc' }
		)

		expect(dbMock.organization.count).toHaveBeenCalledWith({
			where: { deletedAt: null }
		})
	})

	it('should find organization by slug', async () => {
		const org: Organization = {
			id: '1',
			name: 'Acme Corp',
			slug: 'acme',
			email: 'contact@acme.com',
			phone: '123456',
			address: 'Main Street 1',
			timezone: 'UTC',
			scope: 'TENANT',
			config: {},
			createdAt: new Date(),
			updatedAt: new Date(),
			deletedAt: null
		}
		dbMock.organization.findUnique.mockResolvedValue(org)

		const result = await repository.findBySlug('acme')
		expect(dbMock.organization.findUnique).toHaveBeenCalledWith({
			where: { slug: 'acme' }
		})
		expect(result).toEqual(org)
	})

	it('should return null if findBySlug does not find anything', async () => {
		dbMock.organization.findUnique.mockResolvedValue(null)
		const result = await repository.findBySlug('non-existent-slug')
		expect(dbMock.organization.findUnique).toHaveBeenCalledWith({
			where: { slug: 'non-existent-slug' }
		})
		expect(result).toBeNull()
	})

	it('should return organization even if deleted when using findBySlug', async () => {
		const deletedOrg: Organization = {
			id: '1',
			name: 'Deleted Org',
			slug: 'deleted',
			email: 'deleted@org.com',
			phone: '999',
			address: 'Old Street',
			timezone: 'UTC',
			scope: 'TENANT',
			config: {},
			createdAt: new Date(),
			updatedAt: new Date(),
			deletedAt: new Date()
		}
		dbMock.organization.findUnique.mockResolvedValue(deletedOrg)

		const result = await repository.findBySlug('deleted')
		expect(dbMock.organization.findUnique).toHaveBeenCalledWith({
			where: { slug: 'deleted' }
		})
		expect(result).toEqual(deletedOrg)
	})
})
