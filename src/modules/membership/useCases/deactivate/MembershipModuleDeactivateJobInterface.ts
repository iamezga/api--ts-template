import { JobInterface } from '@/types/job/JobInterface'

export interface MembershipModuleDeactivateJobInterface extends JobInterface {
	getData(): {
		id: string
		moduleId: string
	}
}
