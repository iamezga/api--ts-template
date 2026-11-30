import { NotFoundError } from '@/errors'
import { assertTenantScope } from '@/lib/assertTenantScope'
import { UseCase } from '@/lib/UseCase'
import { DependencyContainer } from '@/types/core/dependencyContainer'
import { JobInterface } from '@/types/job/JobInterface'
import { UseCasePermissionValidationData } from '@/types/useCase/UseCasePermissionValidationData'
import { UseCaseResponseInterface } from '@/types/useCase/UseCaseResponseInterface'
import { MembershipModuleDeactivateJobInterface } from './MembershipModuleDeactivateJobInterface'

export class MembershipModuleDeactivateUseCase extends UseCase<MembershipModuleDeactivateJobInterface> {
	static readonly permission = 'membership.update'

	static async getPermissionValidationData(
		job: JobInterface,
		_container: DependencyContainer
	): Promise<UseCasePermissionValidationData> {
		return this.buildPermissionSchema(this.permission, job)
	}

	public async run(
		job: MembershipModuleDeactivateJobInterface
	): Promise<UseCaseResponseInterface<boolean>> {
		const { id, moduleId } = job.getData()
		const membership = await this.container.repositoryManager
			.get('membership')
			.findById(id)
		if (!membership) {
			throw new NotFoundError(`Membership with ID '${id}' not found`)
		}
		assertTenantScope(job, membership.organization.id)

		const deactivated = await this.container.repositoryManager
			.get('membership')
			.deactivateModule(id, moduleId)
		return {
			data: deactivated,
			metadata: { attempts: job.getAttempts() }
		}
	}
}
