import { AppError, HttpStatusCode } from '@/errors'
import {
	DatabaseClientsMap,
	databaseManager,
	Provider,
	PROVIDERS
} from '@/infrastructure/databaseManager'
import { applicationManifest } from '@/modules/applicationManifest'
import { config } from '@/services/config'
import { DependencyContainer } from '@/types/core/dependencyContainer'
import { ModuleManifest } from '@/core/registry/contracts'
import { AuditRepositoryInterface } from '@/modules/audit/entities/AuditRepositoryInterface'
import { MembershipRepositoryInterface } from '@/modules/membership/entities/MembershipRepositoryInterface'
import { ModuleRepositoryInterface } from '@/modules/module/entities/ModuleRepositoryInterface'
import { OrganizationRepositoryInterface } from '@/modules/organization/entities/OrganizationRepositoryInterface'
import { PasswordRecoveryTokenRepositoryInterface } from '@/modules/auth/entities/PasswordRecoveryTokenRepositoryInterface'
import { SignupVerificationTokenRepositoryInterface } from '@/modules/auth/entities/SignupVerificationTokenRepositoryInterface'
import { PermissionRepositoryInterface } from '@/modules/permission/entities/PermissionRepositoryInterface'
import { RoleRepositoryInterface } from '@/modules/role/entities/RoleRepositoryInterface'
import { SessionRepositoryInterface } from '@/modules/session/entities/SessionRepositoryInterface'
import { UserRepositoryInterface } from '@/modules/user/entities/UserRepositoryInterface'

export interface RepositoryMap {
	audit: AuditRepositoryInterface
	membership: MembershipRepositoryInterface
	module: ModuleRepositoryInterface
	organization: OrganizationRepositoryInterface
	passwordRecoveryToken: PasswordRecoveryTokenRepositoryInterface
	permission: PermissionRepositoryInterface
	role: RoleRepositoryInterface
	session: SessionRepositoryInterface
	signUpVerificationToken: SignupVerificationTokenRepositoryInterface
	user: UserRepositoryInterface
}

type RuntimeRepositoryBinding = {
	key: keyof RepositoryMap
	provider: Provider
	create: (client: unknown, container: DependencyContainer) => unknown
}

export interface RepositoryManager {
	get<K extends keyof RepositoryMap>(name: K): RepositoryMap[K]
	getAll(): RepositoryMap
}

function isRuntimeRepositoryBinding(
	candidate: unknown
): candidate is RuntimeRepositoryBinding {
	if (
		typeof candidate !== 'object' ||
		candidate === null ||
		!('key' in candidate) ||
		!('provider' in candidate) ||
		!('create' in candidate)
	) {
		return false
	}
	return (
		typeof candidate.key === 'string' &&
		typeof candidate.provider === 'string' &&
		(PROVIDERS as readonly string[]).includes(candidate.provider) &&
		typeof candidate.create === 'function'
	)
}

/**
 * @function createRepositoryManager
 * @description Factory function that creates and initializes a repository manager.
 *
 * Architecture:
 * - All repositories receive DependencyContainer in their constructor
 * - Each repository extracts only the dependencies it needs
 * - No two-phase initialization (no setContext) required
 * - Repositories are 100% ready after instantiation
 *
 * @param {DatabaseClientsMap} clients - A map of active database clients
 * @param {DependencyContainer} container - Dependency container with logger and other services
 * @returns {RepositoryManager} A new instance of the repository manager
 */
export function createRepositoryManager(
	clients: DatabaseClientsMap,
	container: DependencyContainer,
	modules: readonly ModuleManifest[] = applicationManifest.modules
): RepositoryManager {
	const repos: Partial<
		Record<keyof RepositoryMap, RepositoryMap[keyof RepositoryMap]>
	> = {}

	const auditProvider = config.get('audit.provider') as Provider
	const bindings: RuntimeRepositoryBinding[] = []

	for (const module of modules) {
		for (const candidate of module.repositories) {
			if (!isRuntimeRepositoryBinding(candidate)) continue
			bindings.push(candidate)
		}
	}

	if (
		bindings.some(binding => binding.key === 'audit') &&
		!bindings.some(
			binding => binding.key === 'audit' && binding.provider === auditProvider
		)
	) {
		throw new AppError(
			`Unsupported audit provider "${String(auditProvider)}"`,
			HttpStatusCode.INTERNAL_SERVER_ERROR
		)
	}

	for (const binding of bindings) {
		if (binding.key === 'audit' && binding.provider !== auditProvider) continue

		const client = clients[binding.provider]
		if (!client) continue

		repos[binding.key] = binding.create(
			client,
			container
		) as RepositoryMap[typeof binding.key]
	}

	return {
		get<K extends keyof RepositoryMap>(name: K): RepositoryMap[K] {
			const repo = repos[name]
			const binding = bindings.find(candidate => candidate.key === name)
			if (!binding) {
				throw new AppError(
					`Repository "${String(name)}" is not bound in any module manifest`,
					HttpStatusCode.INTERNAL_SERVER_ERROR
				)
			}
			if (!repo) {
				throw new AppError(
					`Repository "${String(name)}" is not available for provider "${binding.provider}"`,
					HttpStatusCode.INTERNAL_SERVER_ERROR
				)
			}
			return repo as RepositoryMap[K]
		},
		getAll(): RepositoryMap {
			return repos as RepositoryMap
		}
	}
}

let repositoryManagerInstance: RepositoryManager | null = null
let dependencyContainerInstance: DependencyContainer | null = null

/**
 * @function setDependencyContainerForRepositoryManager
 * @description Sets the dependency container to be used by the repository manager.
 * This is called during dependency container initialization to ensure repositories
 * can access all required dependencies.
 *
 * @param {DependencyContainer} container - The fully initialized dependency container
 */
export function setDependencyContainerForRepositoryManager(
	container: DependencyContainer
): void {
	dependencyContainerInstance = container
}

/**
 * @function getRepositoryManager
 * @description Retrieves the singleton instance of the repository manager.
 * If it doesn't exist, it creates one using the initialized providers and dependency container.
 *
 * Architecture:
 * - The dependency container must be set before retrieving the repository manager
 * - All repositories receive the container in their constructor
 * - No two-phase initialization needed
 *
 * @returns {RepositoryManager} The singleton repository manager instance.
 * @throws {Error} If dependency container has not been set
 */
export function getRepositoryManager(): RepositoryManager {
	if (repositoryManagerInstance) return repositoryManagerInstance

	if (!dependencyContainerInstance) {
		throw new AppError(
			'Repository manager cannot be created: dependency container not initialized. ' +
				'Call setDependencyContainerForRepositoryManager before accessing repositories.',
			HttpStatusCode.INTERNAL_SERVER_ERROR
		)
	}

	repositoryManagerInstance = createRepositoryManager(
		databaseManager.getAll(),
		dependencyContainerInstance
	)

	return repositoryManagerInstance
}

/**
 * Test helper: reset the repository manager instance and dependency container.
 */
export const resetRepositoryManager = (): void => {
	repositoryManagerInstance = null
	dependencyContainerInstance = null
}
