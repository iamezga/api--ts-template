import {
	DatabaseClientsMap,
	Provider,
	PROVIDERS
} from '@/infrastructure/databaseManager'
import { DependencyContainer } from '@/types/core/dependencyContainer'
import { JobInterface } from '@/types/job/JobInterface'
import { UseCaseResponseInterface } from '@/types/useCase/UseCaseResponseInterface'
import { UseCasePermissionValidationData } from '@/types/useCase/UseCasePermissionValidationData'
import { UseCaseRules } from '@/types/useCase/UseCaseRulesInterface'
import { StableRepositoryId, StableUseCaseId } from './stableIds'

export type UseCaseConstructor = {
	new (
		container: DependencyContainer,
		options?: Record<string, unknown>
	): {
		readonly permission?: string
		run(job: never): Promise<UseCaseResponseInterface<unknown, unknown>>
	}
	readonly permission?: string
	readonly getPermissionValidationData?: (
		job: JobInterface,
		container: DependencyContainer
	) => Promise<UseCasePermissionValidationData>
}

export interface UseCaseDescriptor<
	Id extends StableUseCaseId = StableUseCaseId
> {
	readonly id: Id
	readonly handler: UseCaseConstructor
	readonly rules: UseCaseRules | null
	readonly permission?: string
	readonly aliases?: readonly string[]
	readonly moduleKey?: string
	readonly tenantScoped?: boolean
}

export type RepositoryFactory<P extends Provider, Interface> = (
	client: DatabaseClientsMap[P],
	container: DependencyContainer
) => Interface

export interface RepositoryBinding<
	Key extends StableRepositoryId = StableRepositoryId,
	P extends Provider = Provider,
	Interface = unknown
> {
	readonly key: Key
	readonly provider: P
	readonly create: RepositoryFactory<P, Interface>
}

export interface ModuleManifest<
	Key extends string = string,
	UseCases extends readonly UseCaseDescriptor[] = readonly UseCaseDescriptor[],
	Repositories extends readonly unknown[] = readonly unknown[]
> {
	readonly key: Key
	readonly useCases: UseCases
	readonly repositories: Repositories
}

export interface ApplicationManifest<
	Modules extends readonly ModuleManifest[] = readonly ModuleManifest[]
> {
	readonly modules: Modules
}

export class RegistryValidationError extends Error {
	constructor(message: string) {
		super(message)
		this.name = 'RegistryValidationError'
	}
}

export function isStableUseCaseId(value: unknown): value is StableUseCaseId {
	return typeof value === 'string' && /^[a-z0-9]+(?:\.[a-z0-9]+)+$/.test(value)
}

function isProvider(value: unknown): value is Provider {
	return (
		typeof value === 'string' &&
		(PROVIDERS as readonly string[]).includes(value)
	)
}

function validateUseCases(
	useCases: readonly UseCaseDescriptor[],
	moduleKey: string
): void {
	const ids = new Set<string>()
	const aliases = new Set<string>()

	for (const descriptor of useCases) {
		if (!isStableUseCaseId(descriptor.id)) {
			throw new RegistryValidationError(
				`Invalid use-case ID "${String(descriptor.id)}" in module "${moduleKey}"`
			)
		}
		if (ids.has(descriptor.id)) {
			throw new RegistryValidationError(
				`Duplicate use-case ID "${descriptor.id}" in module "${moduleKey}"`
			)
		}
		ids.add(descriptor.id)

		if (typeof descriptor.handler !== 'function') {
			throw new RegistryValidationError(
				`Use-case "${descriptor.id}" in module "${moduleKey}" is missing a handler`
			)
		}

		const declaredPermission =
			typeof descriptor.handler.permission === 'string'
				? descriptor.handler.permission
				: undefined

		if (descriptor.permission) {
			if (
				typeof descriptor.handler.getPermissionValidationData !== 'function'
			) {
				throw new RegistryValidationError(
					`Use-case "${descriptor.id}" declares permission="${descriptor.permission}" but is missing getPermissionValidationData()`
				)
			}
			if (declaredPermission !== descriptor.permission) {
				throw new RegistryValidationError(
					`Use-case "${descriptor.id}" manifest permission="${descriptor.permission}" does not match handler permission="${String(declaredPermission)}"`
				)
			}
		} else if (declaredPermission) {
			throw new RegistryValidationError(
				`Use-case "${descriptor.id}" is public in the manifest but handler declares permission="${declaredPermission}"`
			)
		}

		for (const alias of descriptor.aliases ?? []) {
			if (
				typeof alias !== 'string' ||
				alias.trim().length === 0 ||
				alias === descriptor.id
			) {
				throw new RegistryValidationError(
					`Invalid alias "${String(alias)}" for use-case "${descriptor.id}"`
				)
			}
			if (aliases.has(alias)) {
				throw new RegistryValidationError(
					`Duplicate use-case alias "${alias}" in module "${moduleKey}"`
				)
			}
			aliases.add(alias)
		}
	}
}

function validateRepositories(
	repositories: readonly unknown[],
	moduleKey: string
): void {
	const bindings = new Map<string, Set<string>>()

	for (const candidate of repositories) {
		if (
			typeof candidate !== 'object' ||
			candidate === null ||
			!('key' in candidate) ||
			!('provider' in candidate) ||
			!('create' in candidate)
		) {
			throw new RegistryValidationError(
				`Repository in module "${moduleKey}" is missing required binding fields`
			)
		}
		const binding = candidate
		const key = binding.key
		const provider = binding.provider
		const create = binding.create

		if (typeof key !== 'string' || key.trim().length === 0) {
			throw new RegistryValidationError(
				`Invalid repository ID "${String(key)}" in module "${moduleKey}"`
			)
		}
		const providers = bindings.get(key) ?? new Set<string>()
		if (providers.has(provider as string)) {
			throw new RegistryValidationError(
				`Duplicate repository binding "${key}" for provider "${String(provider)}" in module "${moduleKey}"`
			)
		}
		providers.add(provider as string)
		bindings.set(key, providers)

		if (!isProvider(provider)) {
			throw new RegistryValidationError(
				`Repository "${key}" in module "${moduleKey}" uses unknown provider "${String(provider)}"`
			)
		}
		if (typeof create !== 'function') {
			throw new RegistryValidationError(
				`Repository "${key}" in module "${moduleKey}" is missing a factory`
			)
		}
	}
}

export function validateModuleManifest(module: {
	readonly key: string
	readonly useCases: readonly UseCaseDescriptor[]
	readonly repositories: readonly unknown[]
}): void {
	validateUseCases(module.useCases, module.key)
	validateRepositories(module.repositories, module.key)
}

export function defineUseCaseDescriptor<const Id extends StableUseCaseId>(
	descriptor: UseCaseDescriptor<Id>
): UseCaseDescriptor<Id> {
	return descriptor
}

export function defineRepositoryBinding<
	const Key extends StableRepositoryId,
	const P extends Provider,
	Interface
>(
	binding: RepositoryBinding<Key, P, Interface>
): RepositoryBinding<Key, P, Interface> {
	return binding
}

export function defineModule<
	const Key extends string,
	const UseCases extends readonly UseCaseDescriptor[],
	const Repositories extends readonly unknown[]
>(module: {
	readonly key: Key
	readonly useCases: UseCases
	readonly repositories: Repositories
}): ModuleManifest<Key, UseCases, Repositories> {
	validateModuleManifest(module)
	return module
}

export function defineApplication<
	const Modules extends readonly ModuleManifest[]
>(application: { readonly modules: Modules }): ApplicationManifest<Modules> {
	const useCaseIds = new Set<string>()
	const useCaseAliases = new Map<string, string>()
	const repositoryModules = new Map<string, string>()

	for (const module of application.modules) {
		validateModuleManifest(module)

		for (const descriptor of module.useCases) {
			if (useCaseIds.has(descriptor.id)) {
				throw new RegistryValidationError(
					`Duplicate use-case ID "${descriptor.id}" in application`
				)
			}
			useCaseIds.add(descriptor.id)

			for (const alias of descriptor.aliases ?? []) {
				const target = useCaseAliases.get(alias)
				if (target && target !== descriptor.id) {
					throw new RegistryValidationError(
						`Alias "${alias}" points to both "${target}" and "${descriptor.id}"`
					)
				}
				useCaseAliases.set(alias, descriptor.id)
			}
		}

		for (const binding of module.repositories) {
			if (
				typeof binding !== 'object' ||
				binding === null ||
				!('key' in binding) ||
				typeof binding.key !== 'string'
			) {
				continue
			}
			const owner = repositoryModules.get(binding.key)
			if (owner && owner !== module.key) {
				throw new RegistryValidationError(
					`Duplicate repository ID "${binding.key}" in application`
				)
			}
			repositoryModules.set(binding.key, module.key)
		}
	}

	return application
}
