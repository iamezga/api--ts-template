import { getContainer } from '@/core/dependencyContainer'
import { StableUseCaseId, UseCaseConstructor } from '@/core/registry'
import { AppError, HttpStatusCode } from '@/errors'
import { applicationRegistry } from '@/modules/applicationManifest'
import { DependencyContainer } from '@/types/core/dependencyContainer'
import { UseCaseInterface } from '@/types/useCase/UseCaseInterface'

interface UseCaseFactoryOptions {
	container?: DependencyContainer
	options?: Record<string, unknown>
}

/**
 * Creates an instance of a specified use case by its name.
 * This factory handles the dynamic instantiation and dependency injection for use cases.
 *
 * @param useCaseId - The semantic use-case ID.
 * @param {UseCaseFactoryOptions} [factoryOptions={}] - Optional configuration for the factory, containing the container and/or options.
 * @returns {UseCaseInterface} An instance of the requested use case.
 * @throws {AppError} If the use case class for the given name is not found.
 */
export function useCaseFactory(
	useCaseId: StableUseCaseId,
	{ container = getContainer(), options }: UseCaseFactoryOptions = {}
): UseCaseInterface {
	let useCaseClass: UseCaseConstructor | undefined
	try {
		const descriptor = applicationRegistry.getUseCase(useCaseId)
		useCaseClass = descriptor.handler
	} catch {
		useCaseClass = undefined
	}
	if (!useCaseClass) {
		throw new AppError(
			`Use case "${useCaseId}" not found.`,
			HttpStatusCode.INTERNAL_SERVER_ERROR
		)
	}

	return new useCaseClass(container, options) as UseCaseInterface
}
