/**
 * @interface OrganizationFilters
 * @description Filters for querying organizations. All fields are optional.
 */
export interface OrganizationFilters {
	organizationId?: string
	/** Filter by scope: 'SYSTEM' (platform administration) or 'TENANT' (customer). */
	scope?: 'SYSTEM' | 'TENANT'
	/** Case-insensitive substring match on the organization name. */
	name?: string
}
