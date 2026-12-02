import { JobInterface } from '@/types/job/JobInterface'

export interface BillingPlanListJobInterface extends JobInterface<
	Record<string, never>
> {
	getData(): Record<string, never>
}
