import { JobInterface } from '@/types/job/JobInterface'

/**
 * @interface RoleCreateJobInterface
 * @description Defines the specific structure of the Job for the RoleCreateUseCase.
 * It extends the base JobInterface to strongly type the expected input data for role creation.
 * This use case creates a new role within an organization with optional permission assignments.
 * Used by organization owners to define custom roles for their organization members.
 */
export interface RoleCreateJobInterface extends JobInterface {
	/**
	 * Overrides the generic getData method to return the specific input for role creation.
	 * @returns {RoleCreateInput} The role data required for creation.
	 */
	getData(): {
		organizationId: string
		name: string
		label: string
		description?: string | null
		active?: boolean
		config?: Record<string, unknown>
		permissionKeys?: string[]
	}
}
