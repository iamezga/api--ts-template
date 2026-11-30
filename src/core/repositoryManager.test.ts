import { beforeEach, describe, expect, it } from 'vitest'
import {
	createRepositoryManager,
	resetRepositoryManager
} from './repositoryManager'
import { defineModule, defineRepositoryBinding } from './registry'
import type { DatabaseClientsMap } from '@/infrastructure/databaseManager'
import type { DependencyContainer } from '@/types/core/dependencyContainer'
import { config } from '@/services/config'

describe('RepositoryManager', () => {
	const container = {} as DependencyContainer
	let clients: DatabaseClientsMap

	beforeEach(() => {
		resetRepositoryManager()
		config.set('audit.provider', 'postgres')
		clients = {
			postgres: { id: 'postgres' } as unknown as DatabaseClientsMap['postgres'],
			mongo: { id: 'mongo' } as unknown as DatabaseClientsMap['mongo'],
			redis: { id: 'redis' } as unknown as DatabaseClientsMap['redis']
		}
	})

	it('creates a repository from an explicit manifest binding', () => {
		const module = defineModule({
			key: 'test',
			useCases: [],
			repositories: [
				defineRepositoryBinding({
					key: 'module',
					provider: 'postgres',
					create: (client, container) => ({ client, container })
				})
			]
		})

		const manager = createRepositoryManager(clients, container, [module])
		const repository = manager.get('module')

		expect(repository).toMatchObject({ client: clients.postgres, container })
	})

	it('throws when the provider client is missing', () => {
		const module = defineModule({
			key: 'test',
			useCases: [],
			repositories: [
				defineRepositoryBinding({
					key: 'user',
					provider: 'postgres',
					create: () => ({})
				})
			]
		})
		const manager = createRepositoryManager(
			{ ...clients, postgres: undefined as unknown as DatabaseClientsMap['postgres'] },
			container,
			[module]
		)

		expect(() => manager.get('user')).toThrow(
			'Repository "user" is not available for provider "postgres"'
		)
	})

	it('selects exactly one audit implementation', () => {
		const postgresAudit = { provider: 'postgres' }
		const mongoAudit = { provider: 'mongo' }
		const module = defineModule({
			key: 'audit',
			useCases: [],
			repositories: [
				defineRepositoryBinding({
					key: 'audit',
					provider: 'mongo',
					create: () => mongoAudit
				}),
				defineRepositoryBinding({
					key: 'audit',
					provider: 'postgres',
					create: () => postgresAudit
				})
			]
		})

		const manager = createRepositoryManager(clients, container, [module])
		expect(manager.get('audit')).toBe(postgresAudit)
	})

	it('rejects an unsupported audit provider', () => {
		config.set('audit.provider', 'redis')
		const module = defineModule({
			key: 'audit',
			useCases: [],
			repositories: [
				defineRepositoryBinding({
					key: 'audit',
					provider: 'mongo',
					create: () => ({})
				}),
				defineRepositoryBinding({
					key: 'audit',
					provider: 'postgres',
					create: () => ({})
				})
			]
		})

		expect(() =>
			createRepositoryManager(clients, container, [module])
		).toThrow('Unsupported audit provider "redis"')
	})

	it('throws for an unbound logical repository', () => {
		const manager = createRepositoryManager(clients, container, [])
		expect(() => manager.get('module')).toThrow(
			'Repository "module" is not bound'
		)
	})
})
