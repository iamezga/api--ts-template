import { getContainer } from '@/core/dependencyContainer'
import { AppError, HttpStatusCode } from '@/errors'
import { isStableUseCaseId } from '@/core/registry'
import { applicationRegistry } from '@/modules/applicationManifest'
import { UseCaseKeys, useCases } from '@/modules'
import { DependencyContainer } from '@/types/core/dependencyContainer'
import { UseCaseInterface } from '@/types/useCase/UseCaseInterface'

type UseCaseClass = new (
	container: DependencyContainer,
	options?: Record<string, unknown>
) => UseCaseInterface

interface UseCaseFactoryOptions {
	container?: DependencyContainer
	options?: Record<string, unknown>
}

/**
 * Creates an instance of a specified use case by its name.
 * This factory handles the dynamic instantiation and dependency injection for use cases.
 *
 * @param {UseCaseKeys} useCaseName - The name of the use case to create (e.g., 'AuthLoginUseCase').
 * @param {UseCaseFactoryOptions} [factoryOptions={}] - Optional configuration for the factory, containing the container and/or options.
 * @returns {UseCaseInterface} An instance of the requested use case.
 * @throws {Error} If the use case class for the given name is not found.
 */
export function useCaseFactory(
	useCaseName: UseCaseKeys,
	{ container = getContainer(), options }: UseCaseFactoryOptions = {}
): UseCaseInterface {
	let useCaseClass: UseCaseClass | undefined
	try {
		const descriptor = isStableUseCaseId(useCaseName)
			? applicationRegistry.getUseCase(useCaseName)
			: applicationRegistry.resolve(useCaseName)
		useCaseClass = descriptor.handler as unknown as UseCaseClass
	} catch {
		useCaseClass = useCases[useCaseName] as UseCaseClass | undefined
	}
	if (!useCaseClass) {
		throw new AppError(
			`Use case "${useCaseName}" not found.`,
			HttpStatusCode.INTERNAL_SERVER_ERROR
		)
	}

	return new useCaseClass(container, options)
}
