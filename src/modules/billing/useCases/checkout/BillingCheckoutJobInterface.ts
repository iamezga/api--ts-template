import { JobInterface } from '@/types/job/JobInterface'

export interface BillingCheckoutData {
	[key: string]: unknown
	planKey: string
}

export interface BillingCheckoutJobInterface extends JobInterface<BillingCheckoutData> {
	getData(): BillingCheckoutData
}
