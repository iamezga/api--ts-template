import { vi } from 'vitest'
import {
	createRepositoryManager,
	getRepositoryManager,
	resetRepositoryManager,
	setDependencyContainerForRepositoryManager
} from '../core/repositoryManager'
import { DatabaseClientsMap } from '../infrastructure/databaseManager'
import { DependencyContainer } from '../types/core/dependencyContainer'

// --- MOCK of repositories ---
vi.mock('@/modules/repositories', () => {
	class FakeRepo {
		static name = 'fake' as unknown as string
		static provider = 'postgres'
		public db: unknown
		public container: unknown
		constructor(db: unknown, container: unknown) {
			this.db = db
			this.container = container
		}
	}
	return {
		repositories: { FakeRepo },
		RepositoryMap: {
			fake: {} as InstanceType<typeof FakeRepo>
		} as unknown as Record<'fake', InstanceType<typeof FakeRepo>>
	}
})

// --- MOCK of databaseManager ---
vi.mock('@/infrastructure/databaseManager', () => {
	return {
		databaseManager: {
			getAll: vi.fn().mockReturnValue({
				postgres: { client: true }
			})
		}
	}
})

describe('RepositoryManager', () => {
	let mockClients: DatabaseClientsMap

	beforeEach(() => {
		vi.clearAllMocks()
		mockClients = {
			postgres: { mocked: true } as unknown as DatabaseClientsMap['postgres'],
			mongo: {} as unknown as DatabaseClientsMap['mongo'],
			redis: {} as unknown as DatabaseClientsMap['redis']
		}
	})

	afterEach(() => {
		vi.clearAllMocks()
		resetRepositoryManager()
	})

	it('should load valid repositories with getAll()', () => {
		const containerMock = {
			repositoryManager: {},
			logger: {}
		} as unknown as DependencyContainer
		setDependencyContainerForRepositoryManager(containerMock)
		const manager = createRepositoryManager(mockClients, containerMock)
		const allRepos = manager.getAll() as unknown as Record<string, unknown>
		expect(allRepos.fake).toBeDefined()
		expect((allRepos.fake as { db: unknown }).db).toEqual({ mocked: true })
	})

	it('should return the correct repository with get()', () => {
		const containerMock = {
			repositoryManager: {},
			logger: {}
		} as unknown as DependencyContainer
		setDependencyContainerForRepositoryManager(containerMock)
		const manager = createRepositoryManager(mockClients, containerMock)
		const repo = manager.get('fake' as unknown as never)
		expect(repo).toBeDefined()
		expect((repo as { db: unknown }).db).toEqual({ mocked: true })
	})

	it('should throw if repository does not exist when calling get()', () => {
		const containerMock = {
			repositoryManager: {},
			logger: {}
		} as unknown as DependencyContainer
		setDependencyContainerForRepositoryManager(containerMock)
		const manager = createRepositoryManager(
			{
				...mockClients,
				postgres: undefined as unknown as DatabaseClientsMap['postgres']
			},
			containerMock
		)
		expect(() => manager.get('fake' as unknown as never)).toThrow(
			'Repository "fake" not loaded'
		)
	})

	it('should return a new instance with create()', () => {
		const containerMock = {
			repositoryManager: {},
			logger: {}
		} as unknown as DependencyContainer
		setDependencyContainerForRepositoryManager(containerMock)
		const manager = createRepositoryManager(mockClients, containerMock)
		const repo1 = manager.get('fake' as unknown as never)
		const repo2 = manager.create('fake' as unknown as never)
		expect(repo2).toBeInstanceOf(
			(repo1 as { constructor: new (...args: unknown[]) => unknown })
				.constructor
		)
		expect(repo1).not.toBe(repo2)
	})

	it('should throw if repository class does not exist when calling create()', () => {
		const containerMock = {
			repositoryManager: {},
			logger: {}
		} as unknown as DependencyContainer
		setDependencyContainerForRepositoryManager(containerMock)
		const manager = createRepositoryManager(mockClients, containerMock)
		expect(() => manager.create('noexist' as unknown as never)).toThrow(
			'Repository class "noexist" not found'
		)
	})

	it('should throw if client does not exist for repository when calling create()', () => {
		const containerMock = {
			repositoryManager: {},
			logger: {}
		} as unknown as DependencyContainer
		setDependencyContainerForRepositoryManager(containerMock)
		const manager = createRepositoryManager(
			{
				...mockClients,
				postgres: undefined as unknown as DatabaseClientsMap['postgres']
			},
			containerMock
		)
		expect(() => manager.create('fake' as unknown as never)).toThrow(
			'DB client for repository "fake" not found'
		)
	})

	it('should receive container in constructor and inject into repository', async () => {
		const containerMock = { injected: true } as unknown as DependencyContainer
		setDependencyContainerForRepositoryManager(containerMock)
		const manager = createRepositoryManager(mockClients, containerMock)

		const repo = manager.get('fake' as unknown as never) as {
			container: unknown
		}
		expect(repo.container).toEqual(containerMock)
	})

	it('should skip repository creation if no client exists for its provider', async () => {
		class OrphanRepo {
			static name = 'orphan'
			static provider = 'nonexistent'
			constructor(
				public db: unknown,
				_container: unknown
			) {}
		}

		vi.resetModules()
		vi.doMock('@/modules/repositories', () => {
			return {
				repositories: { OrphanRepo },
				RepositoryMap: {
					orphan: {} as InstanceType<typeof OrphanRepo>
				} as unknown as Record<'orphan', InstanceType<typeof OrphanRepo>>
			}
		})

		const { createRepositoryManager } = await import('@/core/repositoryManager')
		const containerMock = {
			repositoryManager: {},
			logger: {}
		} as unknown as DependencyContainer
		const manager = createRepositoryManager(mockClients, containerMock)

		const all = manager.getAll() as unknown as Record<string, unknown>
		expect(all.orphan).toBeUndefined()
	})

	it('should instantiate only the audit implementation matching config.audit.provider', async () => {
		vi.resetModules()

		class MongoAuditRepo {
			static name = 'audit'
			static provider = 'mongo'
			constructor(
				public db: unknown,
				_container: unknown
			) {}
		}

		class PostgresAuditRepo {
			static name = 'audit'
			static provider = 'postgres'
			constructor(
				public db: unknown,
				_container: unknown
			) {}
		}

		vi.doMock('@/modules/repositories', () => {
			return {
				repositories: { MongoAuditRepo, PostgresAuditRepo },
				RepositoryMap: {
					audit: {} as InstanceType<typeof MongoAuditRepo>
				} as unknown as Record<'audit', InstanceType<typeof MongoAuditRepo>>
			}
		})

		vi.doMock('@/services/config', () => ({
			config: {
				get: (key: string) =>
					key === 'audit.provider' ? 'postgres' : undefined
			}
		}))

		const {
			createRepositoryManager,
			setDependencyContainerForRepositoryManager
		} = await import('@/core/repositoryManager')
		const containerMock = {
			repositoryManager: {},
			logger: {}
		} as unknown as DependencyContainer
		setDependencyContainerForRepositoryManager(containerMock)
		const manager = createRepositoryManager(
			{
				postgres: { pg: true } as unknown as DatabaseClientsMap['postgres'],
				mongo: { mongo: true } as unknown as DatabaseClientsMap['mongo'],
				redis: { redis: true } as unknown as DatabaseClientsMap['redis']
			},
			containerMock
		)

		const all = manager.getAll() as unknown as Record<string, unknown>
		expect(all.audit).toBeInstanceOf(PostgresAuditRepo)
		expect((all.audit as { db: unknown }).db).toEqual({ pg: true })
	})

	describe('getRepositoryManager', () => {
		it('should throw error if dependency container not initialized', () => {
			resetRepositoryManager()
			expect(() => getRepositoryManager()).toThrow(
				'Repository manager cannot be created: dependency container not initialized'
			)
		})

		it('should return singleton instance after initialization', () => {
			resetRepositoryManager()
			const containerMock = {
				repositoryManager: {},
				logger: {}
			} as unknown as DependencyContainer
			setDependencyContainerForRepositoryManager(containerMock)

			const manager1 = getRepositoryManager()
			const manager2 = getRepositoryManager()

			expect(manager1).toBe(manager2)
		})
	})
})
