import { Plan } from './Plan'

export interface BillingRepositoryInterface {
	findActivePlans(): Promise<Plan[]>
	findPlanByKey(key: string): Promise<Plan | null>
	findPlanByStripePriceId(stripePriceId: string): Promise<Plan | null>
	hasProcessedEvent(stripeEventId: string): Promise<boolean>
	recordProcessedEvent(stripeEventId: string, type: string): Promise<void>
}
