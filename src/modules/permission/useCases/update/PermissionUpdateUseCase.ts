import { UseCase } from '@/lib/UseCase'
import { DependencyContainer } from '@/types/core/dependencyContainer'
import { JobInterface } from '@/types/job/JobInterface'
import { UseCasePermissionValidationData } from '@/types/useCase/UseCasePermissionValidationData'
import { UseCaseResponseInterface } from '@/types/useCase/UseCaseResponseInterface'
import { Permission } from '../../entities/Permission'
import { PermissionUpdateJobInterface } from './PermissionUpdateJobInterface'

export class PermissionUpdateUseCase extends UseCase<PermissionUpdateJobInterface> {
	static readonly permission = 'permission.update'

	static async getPermissionValidationData(
		job: JobInterface,
		_container: DependencyContainer
	): Promise<UseCasePermissionValidationData> {
		return this.buildPermissionSchema(this.permission, job)
	}

	public async run(
		job: PermissionUpdateJobInterface
	): Promise<UseCaseResponseInterface<Permission>> {
		const { id, key, label, description, scope, moduleId, active, config } =
			job.getData()
		const data = await this.container.repositoryManager
			.get('permission')
			.update(id, { key, label, description, scope, moduleId, active, config })
		return {
			data,
			metadata: {
				attempts: job.getAttempts(),
				message: 'Permission updated successfully.'
			}
		}
	}
}
