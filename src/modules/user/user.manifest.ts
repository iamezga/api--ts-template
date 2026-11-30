import {
	defineModule,
	defineRepositoryBinding,
	defineUseCaseDescriptor,
	STABLE_REPOSITORY_IDS
} from '@/core/registry'
import { STABLE_USE_CASE_IDS } from '@/core/registry/stableIds'
import { UserCreateUseCase } from './useCases/create/UserCreateUseCase'
import { userCreateUseCaseRules } from './useCases/create/userCreateUseCaseRules'
import { UserDeleteUseCase } from './useCases/delete/UserDeleteUseCase'
import { userDeleteUseCaseRules } from './useCases/delete/userDeleteUseCaseRules'
import { UserGetUseCase } from './useCases/get/UserGetUseCase'
import { userGetUseCaseRules } from './useCases/get/userGetUseCaseRules'
import { UserListUseCase } from './useCases/list/UserListUseCase'
import { userListUseCaseRules } from './useCases/list/userListUseCaseRules'
import { UserSendWelcomeEmailUseCase } from './useCases/sendWelcomeEmail/UserSendWelcomeEmailUseCase'
import { UserUpdateUseCase } from './useCases/update/UserUpdateUseCase'
import { userUpdateUseCaseRules } from './useCases/update/userUpdateUseCaseRules'
import { UserRepository } from './repository/UserRepository'

export const userManifest = defineModule({
	key: 'user',
	useCases: [
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.user.create,
			handler: UserCreateUseCase,
			rules: userCreateUseCaseRules,
			permission: 'user.create',
			aliases: ['UserCreateUseCase'],
			moduleKey: 'user',
			tenantScoped: true
		}),
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.user.delete,
			handler: UserDeleteUseCase,
			rules: userDeleteUseCaseRules,
			permission: 'user.delete',
			aliases: ['UserDeleteUseCase'],
			moduleKey: 'user',
			tenantScoped: true
		}),
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.user.get,
			handler: UserGetUseCase,
			rules: userGetUseCaseRules,
			permission: 'user.get',
			aliases: ['UserGetUseCase'],
			moduleKey: 'user',
			tenantScoped: true
		}),
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.user.list,
			handler: UserListUseCase,
			rules: userListUseCaseRules,
			permission: 'user.list',
			aliases: ['UserListUseCase'],
			moduleKey: 'user',
			tenantScoped: true
		}),
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.user.sendWelcomeEmail,
			handler: UserSendWelcomeEmailUseCase,
			rules: null,
			aliases: ['UserSendWelcomeEmailUseCase'],
			moduleKey: 'user',
			tenantScoped: true
		}),
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.user.update,
			handler: UserUpdateUseCase,
			rules: userUpdateUseCaseRules,
			permission: 'user.update',
			aliases: ['UserUpdateUseCase'],
			moduleKey: 'user',
			tenantScoped: true
		})
	],
	repositories: [
		defineRepositoryBinding({
			key: STABLE_REPOSITORY_IDS.user,
			provider: 'postgres',
			create: (client, container) => new UserRepository(client, container)
		})
	]
})
