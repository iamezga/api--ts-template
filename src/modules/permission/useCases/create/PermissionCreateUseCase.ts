import { UseCase } from '@/lib/UseCase'
import { DependencyContainer } from '@/types/core/dependencyContainer'
import { JobInterface } from '@/types/job/JobInterface'
import { UseCasePermissionValidationData } from '@/types/useCase/UseCasePermissionValidationData'
import { UseCaseResponseInterface } from '@/types/useCase/UseCaseResponseInterface'
import { Permission } from '../../entities/Permission'
import { PermissionCreateJobInterface } from './PermissionCreateJobInterface'

export class PermissionCreateUseCase extends UseCase<PermissionCreateJobInterface> {
	static readonly permission = 'permission.create'

	static async getPermissionValidationData(
		job: JobInterface,
		_container: DependencyContainer
	): Promise<UseCasePermissionValidationData> {
		return this.buildPermissionSchema(this.permission, job)
	}

	public async run(
		job: PermissionCreateJobInterface
	): Promise<UseCaseResponseInterface<Permission>> {
		const { key, label, description, scope, moduleId, active, config } =
			job.getData()
		const data = await this.container.repositoryManager
			.get('permission')
			.create({ key, label, description, scope, moduleId, active, config })
		return {
			data,
			metadata: {
				attempts: job.getAttempts(),
				message: 'Permission created successfully.'
			}
		}
	}
}
