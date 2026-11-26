import { assertTenantScope } from '@/lib/assertTenantScope'
import { UseCase } from '@/lib/UseCase'
import { DependencyContainer } from '@/types/core/dependencyContainer'
import { JobInterface } from '@/types/job/JobInterface'
import { PaginatedResponse } from '@/types/pagination'
import { UseCasePermissionValidationData } from '@/types/useCase/UseCasePermissionValidationData'
import { UseCaseResponseInterface } from '@/types/useCase/UseCaseResponseInterface'
import { normalizePagination } from '@/utils/pagination'
import { Organization } from '../../entities/Organization'
import { OrganizationListJobInterface } from './OrganizationListJobInterface'

/**
 * @class OrganizationListUseCase
 * @description Returns a paginated list of organizations.
 * TENANT-scoped users only see their own organization.
 * SYSTEM-scoped users can list all organizations with optional filters.
 * @permission organization.list
 */
export class OrganizationListUseCase extends UseCase<OrganizationListJobInterface> {
	static readonly permission: string = 'organization.list'

	constructor(container: DependencyContainer) {
		super(container)
	}

	static async getPermissionValidationData(
		job: JobInterface,
		_container: DependencyContainer
	): Promise<UseCasePermissionValidationData> {
		return this.buildPermissionSchema(this.permission, job)
	}

	public async run(
		job: OrganizationListJobInterface
	): Promise<UseCaseResponseInterface<PaginatedResponse<Organization>>> {
		const { page, limit, sortBy, sortOrder, name, scope } = job.getData()
		const membership = job.getUser().membership!
		const membershipOrgId = membership.organization.id
		assertTenantScope(job, membershipOrgId)

		const pagination = normalizePagination({ page, limit, sortBy, sortOrder })
		const isSYSTEM = membership.role.scope === 'SYSTEM'

		const filters = {
			// TENANT users are restricted to their own organization
			organizationId: isSYSTEM ? undefined : membershipOrgId,
			name,
			scope: isSYSTEM ? scope : undefined
		}

		const result = await this.container.repositoryManager
			.get('organization')
			.findMany(filters, pagination)

		job.logger.info(
			{ total: result.pagination.totalItems },
			'Organization list retrieved'
		)

		return {
			data: result,
			metadata: {
				attempts: job.getAttempts()
			}
		}
	}
}
