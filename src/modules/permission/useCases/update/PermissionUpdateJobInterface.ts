import { JobInterface } from '@/types/job/JobInterface'
import { PermissionUpdateInput } from '../../entities/Permission'

export interface PermissionUpdateJobInterface extends JobInterface {
	getData(): Omit<PermissionUpdateInput, 'deletedAt'> & { id: string }
}
