import { BadRequestError, NotFoundError } from '@/errors'
import { assertTenantScope } from '@/lib/assertTenantScope'
import { UseCase } from '@/lib/UseCase'
import { DependencyContainer } from '@/types/core/dependencyContainer'
import { JobInterface } from '@/types/job/JobInterface'
import { UseCasePermissionValidationData } from '@/types/useCase/UseCasePermissionValidationData'
import { UseCaseResponseInterface } from '@/types/useCase/UseCaseResponseInterface'
import { Role } from '../../entities/Role'
import { RoleCreateJobInterface } from './RoleCreateJobInterface'

/**
 * @class RoleCreateUseCase
 * @description Handles the creation of a new role within an organization.
 * Creates a role with optional permission assignments, validating that the organization exists
 * and that the role name is unique within the organization.
 * Used by organization owners to define custom roles for their organization members.
 * @permission role.create
 */
export class RoleCreateUseCase extends UseCase<RoleCreateJobInterface> {
	static readonly permission: string = 'role.create'

	constructor(container: DependencyContainer) {
		super(container)
	}

	/**
	 * Provides the validation schema and data for the `role.create` permission check.
	 * @param {JobInterface} job - The job object containing the user context and request metadata.
	 * @param {DependencyContainer} container - The application's dependency container.
	 * @returns {Promise<UseCasePermissionValidationData>} A promise that resolves to the schema and data for validation.
	 */
	static async getPermissionValidationData(
		job: JobInterface,
		_container: DependencyContainer
	): Promise<UseCasePermissionValidationData> {
		return this.buildPermissionSchema(this.permission, job)
	}

	/**
	 * Executes the business logic for creating a new role.
	 * Validates that organization exists, role name is unique within organization, and creates the role.
	 * @param {RoleCreateJobInterface} job - The Job object containing the role data.
	 * @returns {Promise<UseCaseResponseInterface<Role>>} A promise that resolves to the created role entity.
	 * @throws {NotFoundError} If organization is not found.
	 * @throws {BadRequestError} If the role name already exists in the organization.
	 */
	public async run(
		job: RoleCreateJobInterface
	): Promise<UseCaseResponseInterface<Role>> {
		const {
			organizationId,
			name,
			label,
			description,
			active,
			config,
			permissionKeys
		} = job.getData()

		assertTenantScope(job, organizationId)

		// Validate that organization exists
		const organization = await this.container.repositoryManager
			.get('organization')
			.findById(organizationId)
		if (!organization) {
			job.logger.warn(
				`Role creation failed: organization ${organizationId} not found`
			)
			throw new NotFoundError('Organization not found')
		}

		// Check if role name already exists in the organization
		const existingRole = await this.container.repositoryManager
			.get('role')
			.findByName(name, organizationId)
		if (existingRole) {
			job.logger.warn(
				`Role creation failed: role ${name} already exists in organization ${organizationId}`
			)
			throw new BadRequestError('Role name already exists in this organization')
		}

		// Prepare role data
		const roleData = {
			organizationId,
			name,
			label,
			description: description || null,
			active: active ?? true,
			config: config || {},
			scope: 'TENANT' as const,
			permissionKeys: permissionKeys || []
		}

		// Create role with optional permissions
		const createdRole = await this.container.repositoryManager
			.get('role')
			.create(roleData)

		job.logger.info(
			`Role ${createdRole.name} created successfully in organization ${organizationId}`
		)

		return {
			data: createdRole,
			metadata: {
				attempts: job.getAttempts(),
				message: 'Role created successfully.'
			}
		}
	}
}
