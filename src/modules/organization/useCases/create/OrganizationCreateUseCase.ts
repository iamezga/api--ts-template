import { BadRequestError } from '@/errors'
import { UseCase } from '@/lib/UseCase'
import { DependencyContainer } from '@/types/core/dependencyContainer'
import { JobInterface } from '@/types/job/JobInterface'
import { UseCasePermissionValidationData } from '@/types/useCase/UseCasePermissionValidationData'
import { UseCaseResponseInterface } from '@/types/useCase/UseCaseResponseInterface'
import { Organization } from '../../entities/Organization'
import { OrganizationCreateJobInterface } from './OrganizationCreateJobInterface'

/**
 * @class OrganizationCreateUseCase
 * @description Handles the creation of a new organization.
 * Creates an organization with specified type and plan, auto-generating slug if not provided.
 * Supports different organization types (personal, small, medium, enterprise) and plan types (free, starter, pro, enterprise).
 * This use case requires organization.create permission.
 * @permission organization.create
 */
export class OrganizationCreateUseCase extends UseCase<OrganizationCreateJobInterface> {
	static readonly permission: string = 'organization.create'

	constructor(container: DependencyContainer) {
		super(container)
	}

	/**
	 * Provides the validation schema and data for the `organization.create` permission check.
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
	 * Executes the business logic for creating a new organization.
	 * Auto-generates slug if not provided, validates uniqueness, and creates the organization.
	 * @param {OrganizationCreateJobInterface} job - The Job object containing the organization data.
	 * @returns {Promise<UseCaseResponseInterface<Organization>>} A promise that resolves to the created organization entity.
	 * @throws {BadRequestError} If the slug is already in use or if creation fails.
	 */
	public async run(
		job: OrganizationCreateJobInterface
	): Promise<UseCaseResponseInterface<Organization>> {
		const {
			name,
			slug: providedSlug,
			email,
			phone,
			address,
			timezone,
			config,
			organizationType,
			planType
		} = job.getData()

		// Auto-generate slug if not provided
		const slug = providedSlug || this.generateSlug(name)

		// Check if slug is already in use
		const existingOrg = await this.container.repositoryManager
			.get('organization')
			.findBySlug(slug)
		if (existingOrg) {
			job.logger.warn(`Organization creation failed: slug ${slug} already in use`)
			throw new BadRequestError('Organization slug already in use')
		}

		// Prepare organization data
		const organizationData = {
			name,
			slug,
			email: email || null,
			phone: phone || null,
			address: address || null,
			timezone: timezone || 'UTC',
			scope: 'TENANT' as const,
			config: config || {},
			organizationType: organizationType || null,
			planType: planType || null
		}

		// Create organization
		const createdOrganization = await this.container.repositoryManager
			.get('organization')
			.create(organizationData)

		job.logger.info(
			`Organization ${createdOrganization.name} (${createdOrganization.slug}) created successfully.`
		)

		return {
			data: createdOrganization,
			metadata: {
				attempts: job.getAttempts(),
				message: 'Organization created successfully.'
			}
		}
	}

	/**
	 * Generates a URL-friendly slug from the organization name.
	 * Converts to lowercase, replaces spaces with hyphens, and removes special characters.
	 * @private
	 * @param {string} name - The organization name to convert to slug.
	 * @returns {string} A URL-friendly slug.
	 */
	private generateSlug(name: string): string {
		return name
			.toLowerCase()
			.trim()
			.replace(/[^\w\s-]/g, '') // Remove special characters
			.replace(/[\s_-]+/g, '-') // Replace spaces and underscores with hyphens
			.replace(/^-+|-+$/g, '') // Remove leading/trailing hyphens
	}
}
