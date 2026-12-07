import { JobInterface } from '@/types/job/JobInterface'

export interface UserSendInviteEmailJobInterface extends JobInterface {
	getData(): {
		email: string
		name: string
		token: string
	}
}
