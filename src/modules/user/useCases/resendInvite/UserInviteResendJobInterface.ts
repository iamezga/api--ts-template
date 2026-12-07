import { JobInterface } from '@/types/job/JobInterface'

export interface UserInviteResendJobInterface extends JobInterface {
	getData(): {
		id: string
	}
}
