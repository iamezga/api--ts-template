import { Job } from '@/lib/Job'
import { createContainerMock } from '@/test-utils/mocks'
import { describe, expect, it, vi } from 'vitest'
import { UserSendInviteEmailJobInterface } from './UserSendInviteEmailJobInterface'
import { UserSendInviteEmailUseCase } from './UserSendInviteEmailUseCase'

describe('UserSendInviteEmailUseCase', () => {
	it('sends the invite template with the accept URL', async () => {
		const emailService = {
			send: vi.fn().mockResolvedValue(undefined)
		}
		const container = createContainerMock({
			extra: {
				services: { emailService },
				config: {
					get: vi.fn((key: string) =>
						key === 'appName' ? 'Test App' : 'http://localhost'
					)
				}
			}
		})
		const useCase = new UserSendInviteEmailUseCase(container)
		const job = new Job({ id: 'job-1', attempts: 1, logger: container.logger })
		job.setData({
			email: 'invitee@example.com',
			name: 'Ada',
			token: 'invite-token'
		})

		const result = await useCase.run(
			job as unknown as UserSendInviteEmailJobInterface
		)

		expect(emailService.send).toHaveBeenCalledWith({
			to: 'invitee@example.com',
			templateId: 'user-invite',
			templateData: {
				name: 'Ada',
				appName: 'Test App',
				acceptInviteUrl: 'http://localhost/accept-invite?token=invite-token'
			}
		})
		expect(result.data.sent).toBe(true)
	})
})
