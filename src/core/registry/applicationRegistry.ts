import { ModuleManifest, UseCaseDescriptor } from './contracts'
import { StableUseCaseId } from './stableIds'

export interface ApplicationRegistry {
	getUseCase(id: StableUseCaseId): UseCaseDescriptor
	getRules(id: StableUseCaseId): ModuleManifest['useCases'][number]['rules']
	getPermission(id: StableUseCaseId): string | undefined
	getRepository(key: string): unknown
	getWiringReport(): {
		moduleCount: number
		useCaseCount: number
		repositoryBindingCount: number
		repositoryCount: number
	}
}

export function createApplicationRegistry(
	modules: readonly ModuleManifest[]
): ApplicationRegistry {
	const useCases = new Map<
		StableUseCaseId,
		ModuleManifest['useCases'][number]
	>()
	const repositories = new Map<string, unknown>()
	let repositoryBindingCount = 0

	for (const module of modules) {
		for (const descriptor of module.useCases) {
			useCases.set(descriptor.id, descriptor)
		}
		for (const binding of module.repositories) {
			if (
				typeof binding === 'object' &&
				binding !== null &&
				'key' in binding &&
				typeof binding.key === 'string'
			) {
				repositories.set(binding.key, binding)
				repositoryBindingCount++
			}
		}
	}

	return {
		getUseCase(id) {
			const descriptor = useCases.get(id)
			if (!descriptor) {
				throw new Error(`Use case "${id}" is not registered`)
			}
			return descriptor
		},
		getRules(id) {
			return this.getUseCase(id).rules
		},
		getPermission(id) {
			return this.getUseCase(id).permission
		},
		getRepository(key) {
			const binding = repositories.get(key)
			if (!binding) {
				throw new Error(`Repository "${key}" is not registered`)
			}
			return binding
		},
		getWiringReport() {
			return {
				moduleCount: modules.length,
				useCaseCount: useCases.size,
				repositoryBindingCount,
				repositoryCount: repositories.size
			}
		}
	}
}
