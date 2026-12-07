import { JobInterface } from '@/types/job/JobInterface'

export interface UserInviteRevokeJobInterface extends JobInterface {
	getData(): {
		id: string
	}
}
