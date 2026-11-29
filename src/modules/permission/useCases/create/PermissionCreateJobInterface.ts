import { JobInterface } from '@/types/job/JobInterface'
import { PermissionCreateInput } from '../../entities/Permission'

export interface PermissionCreateJobInterface extends JobInterface {
	getData(): PermissionCreateInput & Record<string, unknown>
}
