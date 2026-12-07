import { BadRequestError, NotFoundError } from '@/errors'
import { UseCase } from '@/lib/UseCase'
import { assertTenantScope } from '@/lib/assertTenantScope'
import { DependencyContainer } from '@/types/core/dependencyContainer'
import { JobInterface } from '@/types/job/JobInterface'
import { UseCasePermissionValidationData } from '@/types/useCase/UseCasePermissionValidationData'
import { UseCaseResponseInterface } from '@/types/useCase/UseCaseResponseInterface'
import { UserInviteRevokeJobInterface } from './UserInviteRevokeJobInterface'

export class UserInviteRevokeUseCase extends UseCase<UserInviteRevokeJobInterface> {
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
		job: UserInviteRevokeJobInterface
	): Promise<UseCaseResponseInterface<{ revoked: boolean }>> {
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

		// Revoke the account first. Redis cleanup is best-effort because
		// accept-invite also rejects users with deletedAt.
		const revoked = await userRepo.delete(id)
		if (revoked) {
			try {
				await this.container.repositoryManager
					.get('inviteToken')
					.deleteAllUserTokens(id)
			} catch {
				// Orphaned tokens are harmless; accept-invite checks deletedAt.
			}
		}

		return {
			data: { revoked },
			metadata: {
				attempts: job.getAttempts(),
				message: 'Invite revoked successfully.'
			}
		}
	}
}
