import type { RepositoryManager } from '@/core/repositoryManager'
import type { DependencyContainer } from '@/types/core/dependencyContainer'
import type { Logger } from 'pino'
import { Mocked, vi } from 'vitest'

/**
 * Shared mock factories for unit tests.
 *
 * Only type-only imports are used so this module stays lightweight and does
 * not pull the application module graph into every test file.
 */

export function createLoggerMock(): Mocked<Logger> {
	return {
		info: vi.fn(),
		debug: vi.fn(),
		error: vi.fn(),
		warn: vi.fn(),
		trace: vi.fn(),
		fatal: vi.fn(),
		child: vi.fn().mockReturnThis()
	} as unknown as Mocked<Logger>
}

export function createRepositoryManagerMock(
	repositories?: Record<string, unknown>
): Mocked<RepositoryManager> {
	return {
		get: repositories
			? vi.fn((name: string) => {
					const repository = repositories[name]
					if (repository === undefined) {
						throw new Error(`Repository '${name}' not mocked`)
					}
					return repository
				})
			: vi.fn(),
		getAll: vi.fn(() => repositories ?? {})
	} as unknown as Mocked<RepositoryManager>
}

export function createContainerMock(
	options: {
		logger?: Mocked<Logger>
		repositoryManager?: Mocked<RepositoryManager>
		extra?: Record<string, unknown>
	} = {}
): DependencyContainer {
	return {
		logger: options.logger ?? createLoggerMock(),
		...(options.repositoryManager
			? { repositoryManager: options.repositoryManager }
			: {}),
		...options.extra
	} as unknown as DependencyContainer
}
