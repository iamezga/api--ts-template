import { JobInterface } from '@/types/job/JobInterface'

export interface PermissionDeleteJobInterface extends JobInterface {
	getData(): { id: string }
}
