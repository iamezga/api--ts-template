import type { QueueName } from '@/infrastructure/queues'

export interface DispatchBackoff {
	type: 'exponential' | 'fixed'
	delayMs: number
}

export interface DispatchOptions {
	delayMs?: number
	priority?: number
	attempts?: number
	backoff?: DispatchBackoff
}

export interface QueuePort {
	add(name: string, payload: object, options?: DispatchOptions): Promise<void>
}

export interface WorkerJob<TPayload = object> {
	id?: string
	name: string
	data: TPayload
	attemptsMade: number
}

export interface WorkerPort {
	readonly name: string
	close(): Promise<void>
	on(event: 'error', listener: (error: Error) => void): WorkerPort
}

export interface JobQueueProvider {
	connect(): Promise<void>
	disconnect(): Promise<void>
	getQueue(name: QueueName): QueuePort
}
