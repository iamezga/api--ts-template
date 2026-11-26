import { NotFoundError } from '@/errors'
import { assertTenantScope } from '@/lib/assertTenantScope'
import { UseCase } from '@/lib/UseCase'
import { DependencyContainer } from '@/types/core/dependencyContainer'
import { JobInterface } from '@/types/job/JobInterface'
import { UseCasePermissionValidationData } from '@/types/useCase/UseCasePermissionValidationData'
import { UseCaseResponseInterface } from '@/types/useCase/UseCaseResponseInterface'
import { UserDeleteJobInterface } from './UserDeleteJobInterface'

/**
 * @class UserDeleteUseCase
 * @description Soft-deletes a user by setting their deletedAt timestamp.
 * @permission user.delete
 */
export class UserDeleteUseCase extends UseCase<UserDeleteJobInterface> {
	static readonly permission: string = 'user.delete'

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
		job: UserDeleteJobInterface
	): Promise<UseCaseResponseInterface<{ deleted: boolean }>> {
		const { id } = job.getData()
		const organizationId = job.getUser().membership!.organization.id
		assertTenantScope(job, organizationId)

		const userRepo = this.container.repositoryManager.get('user')

		const existing = await userRepo.findById(id)
		if (!existing) {
			throw new NotFoundError(`User with ID '${id}' not found`)
		}

		const deleted = await userRepo.delete(id)
		job.logger.info({ userId: id }, 'User soft-deleted successfully')

		return {
			data: { deleted },
			metadata: {
				attempts: job.getAttempts(),
				message: 'User deleted successfully.'
			}
		}
	}
}
