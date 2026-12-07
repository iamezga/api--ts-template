import { JobInterface } from '@/types/job/JobInterface'

export interface AuthAcceptInviteJobInterface extends JobInterface {
	getData(): {
		token: string
		password: string
	}
}
