import {
	defineModule,
	defineRepositoryBinding,
	defineUseCaseDescriptor,
	STABLE_REPOSITORY_IDS
} from '@/core/registry'
import { STABLE_USE_CASE_IDS } from '@/core/registry/stableIds'
import { RoleCreateUseCase } from './useCases/create/RoleCreateUseCase'
import { roleCreateUseCaseRules } from './useCases/create/roleCreateUseCaseRules'
import { RoleGetUseCase } from './useCases/get/RoleGetUseCase'
import { roleGetUseCaseRules } from './useCases/get/roleGetUseCaseRules'
import { RoleListUseCase } from './useCases/list/RoleListUseCase'
import { roleListUseCaseRules } from './useCases/list/roleListUseCaseRules'
import { RoleUpdateUseCase } from './useCases/update/RoleUpdateUseCase'
import { roleUpdateUseCaseRules } from './useCases/update/roleUpdateUseCaseRules'
import { RoleRepository } from './repository/RoleRepository'

export const roleManifest = defineModule({
	key: 'role',
	useCases: [
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.role.create,
			handler: RoleCreateUseCase,
			rules: roleCreateUseCaseRules,
			permission: 'role.create',
			aliases: ['RoleCreateUseCase'],
			moduleKey: 'role',
			tenantScoped: true
		}),
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.role.get,
			handler: RoleGetUseCase,
			rules: roleGetUseCaseRules,
			permission: 'role.get',
			aliases: ['RoleGetUseCase'],
			moduleKey: 'role',
			tenantScoped: true
		}),
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.role.list,
			handler: RoleListUseCase,
			rules: roleListUseCaseRules,
			permission: 'role.list',
			aliases: ['RoleListUseCase'],
			moduleKey: 'role',
			tenantScoped: true
		}),
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.role.update,
			handler: RoleUpdateUseCase,
			rules: roleUpdateUseCaseRules,
			permission: 'role.update',
			aliases: ['RoleUpdateUseCase'],
			moduleKey: 'role',
			tenantScoped: true
		})
	],
	repositories: [
		defineRepositoryBinding({
			key: STABLE_REPOSITORY_IDS.role,
			provider: 'postgres',
			create: (client, container) => new RoleRepository(client, container)
		})
	]
})
