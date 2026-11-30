import { describe, expect, it } from 'vitest'
import { UseCase } from '@/lib/UseCase'
import {
	defineApplication,
	defineModule,
	defineRepositoryBinding,
	defineUseCaseDescriptor,
	isStableUseCaseId,
	RegistryValidationError,
	validateModuleManifest
} from '.'

class TestUseCase extends UseCase {
	public async run() {
		return { data: {} }
	}
}

describe('module registry contracts', () => {
	it('accepts readonly literals and stable IDs', () => {
		const descriptor = defineUseCaseDescriptor({
			id: 'test.create',
			handler: TestUseCase,
			rules: null,
			aliases: ['TestCreateUseCase']
		})
		const repository = defineRepositoryBinding({
			key: 'test',
			provider: 'postgres',
			create: () => ({})
		})
		const module = defineModule({
			key: 'test',
			useCases: [descriptor],
			repositories: [repository]
		})

		expect(isStableUseCaseId(module.useCases[0].id)).toBe(true)
		expect(defineApplication({ modules: [module] }).modules).toHaveLength(1)
	})

	it('rejects uppercase, non-dot-separated, and malformed IDs', () => {
		expect(isStableUseCaseId('UserCreate')).toBe(false)
		expect(isStableUseCaseId('user.Create')).toBe(false)
		expect(isStableUseCaseId('user')).toBe(false)
		expect(isStableUseCaseId('user-create')).toBe(false)
	})

	it('rejects duplicate use-case IDs within a module', () => {
		expect(() =>
			defineModule({
				key: 'test',
				useCases: [
					{
						id: 'test.create',
						handler: TestUseCase,
						rules: null
					},
					{
						id: 'test.create',
						handler: TestUseCase,
						rules: null
					}
				],
				repositories: []
			})
		).toThrowError(
			new RegistryValidationError(
				'Duplicate use-case ID "test.create" in module "test"'
			)
		)
	})

	it('rejects duplicate use-case IDs across modules', () => {
		const first = defineModule({
			key: 'first',
			useCases: [{ id: 'test.create', handler: TestUseCase, rules: null }],
			repositories: []
		})
		const second = defineModule({
			key: 'second',
			useCases: [{ id: 'test.create', handler: TestUseCase, rules: null }],
			repositories: []
		})

		expect(() => defineApplication({ modules: [first, second] })).toThrow(
			'Duplicate use-case ID "test.create" in application'
		)
	})

	it('rejects duplicate repository IDs across modules', () => {
		const first = defineModule({
			key: 'first',
			useCases: [],
			repositories: [
				{
					key: 'test',
					provider: 'postgres',
					create: () => ({})
				}
			]
		})
		const second = defineModule({
			key: 'second',
			useCases: [],
			repositories: [
				{
					key: 'test',
					provider: 'postgres',
					create: () => ({})
				}
			]
		})

		expect(() => defineApplication({ modules: [first, second] })).toThrow(
			'Duplicate repository ID "test" in application'
		)
	})

	it('rejects unknown providers', () => {
		defineRepositoryBinding({
			key: 'test',
			// @ts-expect-error Intentional compile-time provider validation
			provider: 'sqlite',
			create: () => ({})
		})

		expect(() =>
			validateModuleManifest({
				key: 'test',
				useCases: [],
				repositories: [
					{
						key: 'test',
						provider: 'sqlite',
						create: () => ({})
					}
				]
			})
		).toThrow()
	})

	it('allows alternative implementations for one repository key in a module', () => {
		const module = defineModule({
			key: 'audit',
			useCases: [],
			repositories: [
				{
					key: 'audit',
					provider: 'mongo',
					create: () => ({})
				},
				{
					key: 'audit',
					provider: 'postgres',
					create: () => ({})
				}
			]
		})

		expect(module.repositories).toHaveLength(2)
	})

	it('rejects private use cases without permission validation data', () => {
		expect(() =>
			defineModule({
				key: 'test',
				useCases: [
					{
						id: 'test.create',
						handler: TestUseCase,
						rules: null,
						permission: 'test.create'
					}
				],
				repositories: []
			})
		).toThrow(
			'Use-case "test.create" declares permission="test.create" but is missing getPermissionValidationData()'
		)
	})

	it('rejects invalid and conflicting aliases', () => {
		expect(() =>
			defineModule({
				key: 'test',
				useCases: [
					{
						id: 'test.create',
						handler: TestUseCase,
						rules: null,
						aliases: ['']
					}
				],
				repositories: []
			})
		).toThrow('Invalid alias "" for use-case "test.create"')

		const first = defineModule({
			key: 'first',
			useCases: [
				{
					id: 'test.create',
					handler: TestUseCase,
					rules: null,
					aliases: ['TestCreateUseCase']
				}
			],
			repositories: []
		})
		const second = defineModule({
			key: 'second',
			useCases: [
				{
					id: 'test.update',
					handler: TestUseCase,
					rules: null,
					aliases: ['TestCreateUseCase']
				}
			],
			repositories: []
		})

		expect(() => defineApplication({ modules: [first, second] })).toThrow(
			'Alias "TestCreateUseCase" points to both "test.create" and "test.update"'
		)
	})

	it('rejects malformed stable IDs at compile time', () => {
		defineUseCaseDescriptor({
			// @ts-expect-error Stable use-case IDs must contain a dot
			id: 'test',
			handler: TestUseCase,
			rules: null
		})

		defineUseCaseDescriptor({
			// @ts-expect-error Stable use-case IDs must be lowercase
			id: 'Test.Create',
			handler: TestUseCase,
			rules: null
		})
	})
})
