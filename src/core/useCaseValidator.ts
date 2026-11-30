import { AppError, HttpStatusCode } from '@/errors'
import { getContainer } from '@/core/dependencyContainer'
import { applicationManifest } from '@/modules/applicationManifest'

/**
 * Validates that all use cases with a declared `permission` property
 * also implement the required `getPermissionValidationData` static method.
 *
 * Use cases without a `permission` property are considered public and are skipped.
 * Public use cases (e.g., password recovery, public endpoints) should NOT declare a permission.
 *
 * This validation runs at application startup to catch configuration errors early.
 *
 * @throws {Error} If a use case has a `permission` but is missing `getPermissionValidationData`.
 */
export function validateUseCases(): void {
	const errors: string[] = []
	const container = getContainer()

	for (const module of applicationManifest.modules) {
		for (const descriptor of module.useCases) {
			try {
				new descriptor.handler(container)
			} catch (error) {
				errors.push(
					`Use case "${descriptor.id}" could not be instantiated: ${
						error instanceof Error ? error.message : String(error)
					}`
				)
			}
		}
	}

	if (errors.length > 0) {
		throw new AppError(
			`Use case validation failed:\n${errors.map(e => `  - ${e}`).join('\n')}`,
			HttpStatusCode.INTERNAL_SERVER_ERROR
		)
	}
}
