import { vi } from 'vitest'
import { getContainer } from '../core/dependencyContainer'
import { useCaseFactory } from '../core/useCaseFactory'
import { DependencyContainer } from '../types/core/dependencyContainer'
import { JobInterface } from '../types/job/JobInterface'
import { UseCaseInterface } from '../types/useCase/UseCaseInterface'
import { UseCaseResponseInterface } from '../types/useCase/UseCaseResponseInterface'

// --- MOCK useCases ---
vi.mock('@/modules', () => {
	class FakeUseCase implements UseCaseInterface {
		permission?: string | undefined
		container: DependencyContainer
		options?: Record<string, unknown>
		constructor(
			container: DependencyContainer,
			options?: Record<string, unknown>
		) {
			this.container = container
			this.options = options
		}

		async run(_job: JobInterface): Promise<UseCaseResponseInterface> {
			return { data: {} }
		}
	}
	return {
		useCases: {
			FAKE_USECASE: FakeUseCase
		},
		UseCaseKeys: {
			FAKE_USECASE: 'FAKE_USECASE'
		}
	}
})

vi.mock('@/modules/applicationManifest', () => {
	class FakeUseCase implements UseCaseInterface {
		permission?: string | undefined
		container: DependencyContainer
		options?: Record<string, unknown>
		constructor(
			container: DependencyContainer,
			options?: Record<string, unknown>
		) {
			this.container = container
			this.options = options
		}
		async run(_job: JobInterface): Promise<UseCaseResponseInterface> {
			return { data: {} }
		}
	}
	return {
		applicationRegistry: {
			getUseCase: vi.fn((id: string) => {
				if (id === 'test.test') {
					return { id: 'test.test', handler: FakeUseCase, rules: null }
				}
				throw new Error(`Use case "${id}" is not registered`)
			})
		}
	}
})

vi.mock('@/core/dependencyContainer', async () => {
	const originalModule = await import('@/core/dependencyContainer')
	return {
		...originalModule,
		getContainer: vi.fn(
			() => ({ mocked: true }) as unknown as DependencyContainer
		)
	}
})

describe('useCaseFactory', () => {
	let containerMock: DependencyContainer
	const useCaseName = 'test.test' as Parameters<typeof useCaseFactory>[0]

	beforeEach(() => {
		containerMock = { someValue: true } as unknown as DependencyContainer
	})

	it('should return a use case instance for a valid use case name', () => {
		const useCase = useCaseFactory(useCaseName, {
			container: containerMock
		})
		const testUseCase = useCase as unknown as {
			container: DependencyContainer
			options?: Record<string, unknown>
		}

		expect(useCase).toBeDefined()
		expect(typeof useCase.run).toBe('function')
		expect(testUseCase.container).toBe(containerMock)
		expect(testUseCase.options).toBeUndefined()
	})
	it('should return a use case instance without use case options', () => {
		const useCase = useCaseFactory(useCaseName)
		const testUseCase = useCase as unknown as {
			container: DependencyContainer
			options?: Record<string, unknown>
		}

		expect(useCase).toBeDefined()
		expect(typeof useCase.run).toBe('function')
		expect(testUseCase.container).toBeDefined()
		expect(testUseCase.options).toBeUndefined()
	})

	it('should pass options to the use case instance', () => {
		const options = { key: 'value' }
		const useCase = useCaseFactory(useCaseName, {
			container: containerMock,
			options
		})
		const testUseCase = useCase as unknown as {
			options?: Record<string, unknown>
		}

		expect(testUseCase.options).toBe(options)
	})

	it('should use default container if not provided', () => {
		const defaultContainer = getContainer()
		const useCase = useCaseFactory(useCaseName)
		const testUseCase = useCase as unknown as { container: DependencyContainer }

		expect(testUseCase.container).toStrictEqual(defaultContainer)
	})

	it('should throw an error if use case name does not exist', () => {
		expect(() =>
			useCaseFactory('NON_EXISTENT_USECASE' as unknown as typeof useCaseName, {
				container: containerMock
			})
		).toThrow('Use case "NON_EXISTENT_USECASE" not found.')
	})
})
