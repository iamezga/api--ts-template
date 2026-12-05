export const QUEUE_NAMES = ['emails'] as const

export type QueueName = (typeof QUEUE_NAMES)[number]
