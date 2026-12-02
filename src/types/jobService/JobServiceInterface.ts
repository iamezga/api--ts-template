import { StableUseCaseId } from '@/core/registry'
import { QueueName } from '@/infrastructure/providers/Bullmq'
import { JobsOptions } from 'bullmq'
import { JobInterface } from '../job/JobInterface'
import { AnyJobPayload } from '../jobScript/JobPayload'

/**
 * @interface JobServiceInterface
 * @description The contract for any job queue service.
 * This abstraction allows the application to use different queue providers
 * without changing the application logic.
 */
export interface JobServiceInterface {
	/**
	 * Dispatches a job to a specific queue.
	 * @param {QueueName} queueName The name of the queue.
	 * @param {string} jobName The name of the job/task.
	 * @param {AnyJobPayload} payload The strongly-typed data for the job.
	 * @param {JobsOptions} [options] Optional provider-specific options.
	 */
	dispatch(
		queueName: QueueName,
		jobName: string,
		payload: AnyJobPayload,
		options?: JobsOptions
	): Promise<void>
	dispatchUseCase(
		queueName: QueueName,
		useCaseId: StableUseCaseId,
		job: JobInterface,
		options?: JobsOptions
	): Promise<void>
}
