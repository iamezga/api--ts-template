import { JobInterface } from '@/types/job/JobInterface'

export interface UserInviteJobInterface extends JobInterface {
	getData(): {
		email: string
		name: string
		surname?: string | null
	}
}
