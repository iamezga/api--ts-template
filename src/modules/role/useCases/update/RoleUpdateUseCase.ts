import { BadRequestError, NotFoundError } from '@/errors'
import { assertTenantScope } from '@/lib/assertTenantScope'
import { UseCase } from '@/lib/UseCase'
import { DependencyContainer } from '@/types/core/dependencyContainer'
import { JobInterface } from '@/types/job/JobInterface'
import { UseCasePermissionValidationData } from '@/types/useCase/UseCasePermissionValidationData'
import { UseCaseResponseInterface } from '@/types/useCase/UseCaseResponseInterface'
import { Role } from '../../entities/Role'
import { RoleUpdateJobInterface } from './RoleUpdateJobInterface'

/**
 * @class RoleUpdateUseCase
 * @description Updates an existing role within the actor's organization.
 * @permission role.update
 */
export class RoleUpdateUseCase extends UseCase<RoleUpdateJobInterface> {
	static readonly permission: string = 'role.update'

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
		job: RoleUpdateJobInterface
	): Promise<UseCaseResponseInterface<Role>> {
		const { id, ...updateFields } = job.getData()
		const organizationId = job.getUser().membership!.organization.id
		assertTenantScope(job, organizationId)

		const roleRepo = this.container.repositoryManager.get('role')

		const existing = await roleRepo.findById(id, organizationId)
		if (!existing) {
			throw new NotFoundError(`Role with ID '${id}' not found`)
		}

		if (updateFields.name && updateFields.name !== existing.name) {
			const taken = await roleRepo.findByName(updateFields.name, organizationId)
			if (taken) {
				throw new BadRequestError('Role name already in use in this organization')
			}
		}

		const updated = await roleRepo.update(id, updateFields, organizationId)
		job.logger.info({ roleId: id }, 'Role updated successfully')

		return {
			data: updated,
			metadata: {
				attempts: job.getAttempts(),
				message: 'Role updated successfully.'
			}
		}
	}
}
