import { JobInterface } from '@/types/job/JobInterface'

export interface BillingPortalJobInterface extends JobInterface<
	Record<string, never>
> {
	getData(): Record<string, never>
}
