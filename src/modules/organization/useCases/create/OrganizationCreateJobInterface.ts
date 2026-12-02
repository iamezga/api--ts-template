import { JobInterface } from '@/types/job/JobInterface'

/**
 * @interface OrganizationCreateJobInterface
 * @description Defines the specific structure of the Job for the OrganizationCreateUseCase.
 * It extends the base JobInterface to strongly type the expected input data for organization creation.
 * This use case creates a new organization with optional type specifications.
 * Supports different organization types (personal, small, medium, enterprise).
 * The plan is assigned later through the billing flow, never at creation time.
 */
export interface OrganizationCreateJobInterface extends JobInterface {
	/**
	 * Overrides the generic getData method to return the specific input for organization creation.
	 * @returns {OrganizationCreateInput} The organization data required for creation.
	 */
	getData(): {
		name: string
		slug?: string
		email?: string | null
		phone?: string | null
		address?: string | null
		timezone?: string
		config?: Record<string, unknown>
		organizationType?: string | null // "personal", "small", "medium", "enterprise"
	}
}
