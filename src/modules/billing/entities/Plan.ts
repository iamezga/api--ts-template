export interface Plan {
	id: string
	key: string
	name: string
	stripePriceId: string | null
	modules: string[]
	limits: Record<string, unknown>
	rank: number
	active: boolean
	createdAt: Date
	updatedAt: Date
	deletedAt: Date | null
}
