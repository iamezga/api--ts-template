import { JobInterface } from '@/types/job/JobInterface'

export interface MembershipModuleActivateJobInterface extends JobInterface {
	getData(): {
		id: string
		moduleId: string
	}
}
