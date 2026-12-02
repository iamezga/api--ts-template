import { UseCase } from '@/lib/UseCase'
import { UseCaseResponseInterface } from '@/types/useCase/UseCaseResponseInterface'
import { Plan } from '../../entities/Plan'
import { BillingPlanListJobInterface } from './BillingPlanListJobInterface'

/**
 * @class BillingPlanListUseCase
 * @description Handles the retrieval of active billing plans.
 * Returns a list of active plans along with metadata about the job execution.
 */
export class BillingPlanListUseCase extends UseCase<BillingPlanListJobInterface> {
	public async run(
		job: BillingPlanListJobInterface
	): Promise<UseCaseResponseInterface<Plan[]>> {
		const plans = await this.container.repositoryManager
			.get('billing')
			.findActivePlans()

		return { data: plans, metadata: { attempts: job.getAttempts() } }
	}
}
