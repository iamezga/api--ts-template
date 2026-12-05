import { AppError, HttpStatusCode } from '@/errors'
import { config } from '@/services/config'

/**
 * Validates cross-field application configuration at startup.
 * Ensures consistency between related config values.
 *
 * This validation runs before infrastructure initialization
 * to catch configuration errors early (fail-fast).
 *
 * @throws {AppError} If any configuration constraint is violated.
 */
export function validateConfig() {
	//| PROVIDERS
	const auditProvider = config.get('audit.provider')
	const dbProviders = config.get('database.providers')

	if (!dbProviders.includes(auditProvider)) {
		throw new AppError(
			`audit.provider="${auditProvider}" not in database.providers`,
			HttpStatusCode.INTERNAL_SERVER_ERROR
		)
	}

	// Binding eligibility (whether a repository implementation exists for
	// audit.provider) is enforced by repositoryManager at container init —
	// manifests are the single source of truth, no hardcoded provider lists here.

	//| JWT
	const jwtSecret = config.get('jwt.secret')
	const jwtExpiresIn = config.get('jwt.expiresIn')
	if (!jwtSecret || !jwtExpiresIn) {
		throw new AppError(
			'jwt.secret and jwt.expiresIn must be configured',
			HttpStatusCode.INTERNAL_SERVER_ERROR
		)
	}
}
