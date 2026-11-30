import { NotFoundError } from '@/errors'
import { assertTenantScope } from '@/lib/assertTenantScope'
import { UseCase } from '@/lib/UseCase'
import { DependencyContainer } from '@/types/core/dependencyContainer'
import { JobInterface } from '@/types/job/JobInterface'
import { UseCasePermissionValidationData } from '@/types/useCase/UseCasePermissionValidationData'
import { UseCaseResponseInterface } from '@/types/useCase/UseCaseResponseInterface'
import { MembershipModule } from '../../entities/Membership'
import { MembershipModuleActivateJobInterface } from './MembershipModuleActivateJobInterface'

export class MembershipModuleActivateUseCase extends UseCase<MembershipModuleActivateJobInterface> {
	static readonly permission = 'membership.update'

	static async getPermissionValidationData(
		job: JobInterface,
		_container: DependencyContainer
	): Promise<UseCasePermissionValidationData> {
		return this.buildPermissionSchema(this.permission, job)
	}

	public async run(
		job: MembershipModuleActivateJobInterface
	): Promise<UseCaseResponseInterface<MembershipModule>> {
		const { id, moduleId } = job.getData()
		const membership = await this.container.repositoryManager
			.get('membership')
			.findById(id)
		if (!membership) {
			throw new NotFoundError(`Membership with ID '${id}' not found`)
		}
		assertTenantScope(job, membership.organization.id)

		const module = await this.container.repositoryManager
			.get('module')
			.findById(moduleId)
		if (!module || !module.active || module.deletedAt) {
			throw new NotFoundError(`Module with ID '${moduleId}' not found`)
		}

		const activated = await this.container.repositoryManager
			.get('membership')
			.activateModule(id, moduleId)
		return {
			data: activated,
			metadata: { attempts: job.getAttempts() }
		}
	}
}
