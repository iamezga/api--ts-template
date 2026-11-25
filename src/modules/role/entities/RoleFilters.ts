/**
 * @interface RoleFilters
 * @description Filters for querying roles. All fields are optional.
 */
export interface RoleFilters {
	organizationId?: string
	/** Filter by scope: 'SYSTEM' (platform-wide) or 'TENANT' (org-specific). */
	scope?: 'SYSTEM' | 'TENANT'
	/** Case-insensitive substring match on the role name. */
	name?: string
}
