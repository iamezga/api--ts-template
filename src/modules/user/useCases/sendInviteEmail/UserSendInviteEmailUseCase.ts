import { UseCase } from '@/lib/UseCase'
import { DependencyContainer } from '@/types/core/dependencyContainer'
import { UseCaseResponseInterface } from '@/types/useCase/UseCaseResponseInterface'
import { UserSendInviteEmailJobInterface } from './UserSendInviteEmailJobInterface'

export class UserSendInviteEmailUseCase extends UseCase<UserSendInviteEmailJobInterface> {
	constructor(container: DependencyContainer) {
		super(container)
	}

	async run(
		job: UserSendInviteEmailJobInterface
	): Promise<UseCaseResponseInterface> {
		const { email, name, token } = job.getData()
		await this.container.services.emailService.send({
			to: email,
			templateId: 'user-invite',
			templateData: {
				name,
				appName: this.container.config.get('appName'),
				acceptInviteUrl: `${this.container.config.get('front.url')}/accept-invite?token=${token}`
			}
		})

		return {
			data: { sent: true },
			metadata: { message: `Invite email dispatched to ${email}.` }
		}
	}
}
