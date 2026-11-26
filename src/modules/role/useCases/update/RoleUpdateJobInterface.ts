import { JobInterface } from '@/types/job/JobInterface'

export interface RoleUpdateJobInterface extends JobInterface {
	getData(): {
		id: string
		name?: string
		label?: string
		description?: string | null
		active?: boolean
		config?: Record<string, unknown>
		permissionKeysToAdd?: string[]
		permissionKeysToRemove?: string[]
	}
}
