import { STABLE_USE_CASE_IDS } from '@/core/registry'
import { BadRequestError, NotFoundError } from '@/errors'
import { Job } from '@/lib/Job'
import { UseCase } from '@/lib/UseCase'
import { assertTenantScope } from '@/lib/assertTenantScope'
import { INVITE_TOKEN_TTL_SECONDS } from '@/modules/auth/entities/InviteTokenRepositoryInterface'
import { DependencyContainer } from '@/types/core/dependencyContainer'
import { JobInterface } from '@/types/job/JobInterface'
import { UseCasePermissionValidationData } from '@/types/useCase/UseCasePermissionValidationData'
import { UseCaseResponseInterface } from '@/types/useCase/UseCaseResponseInterface'
import { UserInviteResendJobInterface } from './UserInviteResendJobInterface'

export class UserInviteResendUseCase extends UseCase<UserInviteResendJobInterface> {
	static readonly permission: string = 'user.invite'

	constructor(container: DependencyContainer) {
		super(container)
	}

	static async getPermissionValidationData(
		job: JobInterface,
		_container: DependencyContainer
	): Promise<UseCasePermissionValidationData> {
		return this.buildPermissionSchema(this.permission, job)
	}

	public async run(
		job: UserInviteResendJobInterface
	): Promise<UseCaseResponseInterface<{ resent: boolean }>> {
		const { id } = job.getData()
		const organizationId = job.getUser().membership!.organization.id
		assertTenantScope(job, organizationId)

		const userRepo = this.container.repositoryManager.get('user')
		const user = await userRepo.findById(id)
		if (!user) {
			throw new NotFoundError(`User with ID '${id}' not found`)
		}
		if (user.status !== 'invited' || user.deletedAt) {
			throw new BadRequestError('User does not have an active invitation')
		}

		const inviteTokenRepo = this.container.repositoryManager.get('inviteToken')
		await inviteTokenRepo.deleteAllUserTokens(id)
		const token = await inviteTokenRepo.createToken(
			id,
			INVITE_TOKEN_TTL_SECONDS
		)

		const inviteJob = new Job({
			id: job.getId(),
			attempts: job.getAttempts(),
			logger: job.logger
		})
		inviteJob.setData({
			email: user.email,
			name: user.name,
			token
		})
		await this.container.services.jobService.dispatchUseCase(
			'emails',
			STABLE_USE_CASE_IDS.user.sendInviteEmail,
			inviteJob,
			{ priority: 8, attempts: 5 }
		)

		return {
			data: { resent: true },
			metadata: {
				attempts: job.getAttempts(),
				message: 'Invite resent successfully.'
			}
		}
	}
}
