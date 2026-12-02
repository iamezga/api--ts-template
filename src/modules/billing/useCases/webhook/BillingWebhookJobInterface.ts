import { JobInterface } from '@/types/job/JobInterface'

export interface BillingWebhookData {
	[key: string]: unknown
	rawBody: string
	signature: string
}

export interface BillingWebhookJobInterface extends JobInterface<BillingWebhookData> {
	getData: () => BillingWebhookData
}
