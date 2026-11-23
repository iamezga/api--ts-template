import { ForbiddenError } from '@/errors'
import { JobInterface } from '@/types/job/JobInterface'

/**
 * Asserts that the authenticated user is authorized to operate within the given organization.
 *
 * - SYSTEM-scoped roles bypass the check and may operate across any organization.
 * - TENANT-scoped roles are restricted to their own organization; a mismatch throws.
 *
 * Call this as the first statement in any use case that accepts an organizationId as a
 * resource scope (not an optional filter), before any repository access.
 *
 * @throws {ForbiddenError} If the user has no active membership, or if a TENANT-scoped user
 *   targets an organization other than their own.
 */
export function assertTenantScope(job: JobInterface, organizationId: string): void {
	const { membership } = job.getUser()

	if (!membership) {
		throw new ForbiddenError('No active membership in job context')
	}

	if (membership.role.scope === 'SYSTEM') {
		return
	}

	if (membership.organization.id !== organizationId) {
		throw new ForbiddenError('Access to organization resources is forbidden')
	}
}
