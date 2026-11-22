import { Mock, vi } from 'vitest'
import { DependencyContainer } from '../../../../types/core/dependencyContainer'
import { UserSendWelcomeEmailJobInterface } from './UserSendWelcomeEmailJobInterface'
import { UserSendWelcomeEmailUseCase } from './UserSendWelcomeEmailUseCase'

describe('UserSendWelcomeEmailUseCase', () => {
	let useCase: UserSendWelcomeEmailUseCase
	let container: DependencyContainer
	let mockJob: {
		getData: ReturnType<typeof vi.fn>
		logger: {
			info: ReturnType<typeof vi.fn>
			error: ReturnType<typeof vi.fn>
			warn: ReturnType<typeof vi.fn>
			debug: ReturnType<typeof vi.fn>
		}
		context: {
			requestId: string
			organizationId: string
			userId: string
		}
	}
	let mockEmailService: {
		send: ReturnType<typeof vi.fn>
	}
	let mockLogger: {
		info: ReturnType<typeof vi.fn>
		error: ReturnType<typeof vi.fn>
		warn: ReturnType<typeof vi.fn>
		debug: ReturnType<typeof vi.fn>
	}

	beforeEach(() => {
		mockLogger = {
			info: vi.fn(),
			error: vi.fn(),
			warn: vi.fn(),
			debug: vi.fn()
		}

		mockEmailService = {
			send: vi.fn().mockResolvedValue(undefined)
		}

		mockJob = {
			getData: vi.fn(),
			logger: mockLogger,
			context: {
				requestId: 'test-request-id',
				organizationId: 'org-123',
				userId: 'user-456'
			}
		}

		container = {
			config: {
				get: vi.fn((key: string) => {
					const configMap: Record<string, string> = {
						appName: 'MyApp',
						'front.url': 'http://localhost'
					}
					return configMap[key]
				})
			} as unknown as DependencyContainer['config'],
			services: {
				emailService: mockEmailService
			} as unknown as DependencyContainer['services'],
			libs: {} as unknown as DependencyContainer['libs'],
			repositoryManager:
				{} as unknown as DependencyContainer['repositoryManager'],
			validator: {} as unknown as DependencyContainer['validator'],
			logger: mockLogger,
			databaseManager: {} as unknown as DependencyContainer['databaseManager'],
			utils: {} as unknown as DependencyContainer['utils']
		} as unknown as DependencyContainer

		useCase = new UserSendWelcomeEmailUseCase(container)
	})

	describe('run', () => {
		it('should send welcome email with correct data', async () => {
			mockJob.getData.mockReturnValue({
				email: 'newuser@example.com',
				name: 'New User',
				token: 'token'
			})

			const result = await useCase.run(
				mockJob as unknown as UserSendWelcomeEmailJobInterface
			)

			expect(mockEmailService.send).toHaveBeenCalledWith({
				to: 'newuser@example.com',
				templateId: 'user-welcome',
				templateData: {
					name: 'New User',
					appName: 'MyApp',
					verifyEmailUrl: 'http://localhost/verify-email?token=token'
				}
			})
			expect(result.data).toEqual({ sent: true })
			expect(result.metadata?.message).toBe(
				'Welcome email dispatched to newuser@example.com.'
			)
		})

		it('should log email sending action', async () => {
			mockJob.getData.mockReturnValue({
				email: 'test@example.com',
				name: 'Test User',
				token: 'token'
			})

			await useCase.run(mockJob as unknown as UserSendWelcomeEmailJobInterface)

			expect(mockLogger.info).toHaveBeenCalledWith(
				'Sending welcome email to test@example.com'
			)
		})

		it('should handle different user data', async () => {
			mockJob.getData.mockReturnValue({
				email: 'jane@example.com',
				name: 'Jane Smith',
				token: 'token'
			})

			await useCase.run(mockJob as unknown as UserSendWelcomeEmailJobInterface)

			expect(mockEmailService.send).toHaveBeenCalledWith({
				to: 'jane@example.com',
				templateId: 'user-welcome',
				templateData: {
					name: 'Jane Smith',
					appName: 'MyApp',
					verifyEmailUrl: 'http://localhost/verify-email?token=token'
				}
			})
		})

		it('should use appName from config', async () => {
			;(container.config.get as Mock).mockReturnValue('CustomAppName')
			mockJob.getData.mockReturnValue({
				email: 'user@example.com',
				name: 'User',
				token: 'token'
			})
			;(mockJob.getData as Mock).mockReturnValue({
				email: 'user@example.com',
				name: 'User',
				token: 'token'
			})

			await useCase.run(mockJob as unknown as UserSendWelcomeEmailJobInterface)

			expect(container.config.get).toHaveBeenCalledWith('appName')
			expect(mockEmailService.send).toHaveBeenCalledWith(
				expect.objectContaining({
					templateData: expect.objectContaining({
						appName: 'CustomAppName'
					})
				})
			)
		})

		it('should propagate email service errors', async () => {
			const emailError = new Error('SMTP connection failed')
			mockEmailService.send.mockRejectedValue(emailError)
			mockJob.getData.mockReturnValue({
				email: 'fail@example.com',
				name: 'Fail User',
				token: 'token'
			})

			await expect(
				useCase.run(mockJob as unknown as UserSendWelcomeEmailJobInterface)
			).rejects.toThrow('SMTP connection failed')
		})

		it('should handle emails with special characters', async () => {
			mockJob.getData.mockReturnValue({
				email: 'user.test@example.com',
				name: "O'Brien",
				token: 'token'
			})

			const result = await useCase.run(
				mockJob as unknown as UserSendWelcomeEmailJobInterface
			)

			expect(mockEmailService.send).toHaveBeenCalledWith({
				to: 'user.test@example.com',
				templateId: 'user-welcome',
				templateData: {
					name: "O'Brien",
					appName: 'MyApp',
					verifyEmailUrl: 'http://localhost/verify-email?token=token'
				}
			})
			expect(result.data).toEqual({ sent: true })
		})

		it('should return success result after sending email', async () => {
			mockJob.getData.mockReturnValue({
				email: 'success@example.com',
				name: 'Success User',
				token: 'token'
			})

			const result = await useCase.run(
				mockJob as unknown as UserSendWelcomeEmailJobInterface
			)

			expect(result).toEqual({
				data: { sent: true },
				metadata: {
					message: 'Welcome email dispatched to success@example.com.'
				}
			})
		})
	})
})
