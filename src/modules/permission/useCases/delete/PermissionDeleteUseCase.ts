import { UseCase } from '@/lib/UseCase'
import { DependencyContainer } from '@/types/core/dependencyContainer'
import { JobInterface } from '@/types/job/JobInterface'
import { UseCasePermissionValidationData } from '@/types/useCase/UseCasePermissionValidationData'
import { UseCaseResponseInterface } from '@/types/useCase/UseCaseResponseInterface'
import { PermissionDeleteJobInterface } from './PermissionDeleteJobInterface'

export class PermissionDeleteUseCase extends UseCase<PermissionDeleteJobInterface> {
	static readonly permission = 'permission.delete'

	static async getPermissionValidationData(
		job: JobInterface,
		_container: DependencyContainer
	): Promise<UseCasePermissionValidationData> {
		return this.buildPermissionSchema(this.permission, job)
	}

	public async run(
		job: PermissionDeleteJobInterface
	): Promise<UseCaseResponseInterface<{ deleted: boolean }>> {
		const { id } = job.getData()
		const deleted = await this.container.repositoryManager
			.get('permission')
			.delete(id)
		return {
			data: { deleted },
			metadata: {
				attempts: job.getAttempts(),
				message: 'Permission deleted successfully.'
			}
		}
	}
}
