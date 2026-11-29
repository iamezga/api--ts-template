import { JobInterface } from '@/types/job/JobInterface'
import { PermissionFilters } from '../../entities/PermissionFilters'

export interface PermissionListJobInterface extends JobInterface {
	getData(): Pick<PermissionFilters, 'active' | 'key'> & {
		page?: number
		limit?: number
		sortBy?: string
		sortOrder?: 'asc' | 'desc'
	}
}
