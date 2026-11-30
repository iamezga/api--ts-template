import {
	defineModule,
	defineRepositoryBinding,
	defineUseCaseDescriptor,
	STABLE_REPOSITORY_IDS
} from '@/core/registry'
import { STABLE_USE_CASE_IDS } from '@/core/registry/stableIds'
import { PermissionCreateUseCase } from './useCases/create/PermissionCreateUseCase'
import { permissionCreateUseCaseRules } from './useCases/create/permissionCreateUseCaseRules'
import { PermissionDeleteUseCase } from './useCases/delete/PermissionDeleteUseCase'
import { permissionDeleteUseCaseRules } from './useCases/delete/permissionDeleteUseCaseRules'
import { PermissionGetUseCase } from './useCases/get/PermissionGetUseCase'
import { permissionGetUseCaseRules } from './useCases/get/permissionGetUseCaseRules'
import { PermissionListUseCase } from './useCases/list/PermissionListUseCase'
import { permissionListUseCaseRules } from './useCases/list/permissionListUseCaseRules'
import { PermissionUpdateUseCase } from './useCases/update/PermissionUpdateUseCase'
import { permissionUpdateUseCaseRules } from './useCases/update/permissionUpdateUseCaseRules'
import { PermissionRepository } from './repository/PermissionRepository'

export const permissionManifest = defineModule({
	key: 'permission',
	useCases: [
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.permission.create,
			handler: PermissionCreateUseCase,
			rules: permissionCreateUseCaseRules,
			permission: 'permission.create',
			aliases: ['PermissionCreateUseCase'],
			moduleKey: 'permission',
			tenantScoped: true
		}),
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.permission.delete,
			handler: PermissionDeleteUseCase,
			rules: permissionDeleteUseCaseRules,
			permission: 'permission.delete',
			aliases: ['PermissionDeleteUseCase'],
			moduleKey: 'permission',
			tenantScoped: true
		}),
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.permission.get,
			handler: PermissionGetUseCase,
			rules: permissionGetUseCaseRules,
			permission: 'permission.get',
			aliases: ['PermissionGetUseCase'],
			moduleKey: 'permission',
			tenantScoped: true
		}),
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.permission.list,
			handler: PermissionListUseCase,
			rules: permissionListUseCaseRules,
			permission: 'permission.list',
			aliases: ['PermissionListUseCase'],
			moduleKey: 'permission',
			tenantScoped: true
		}),
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.permission.update,
			handler: PermissionUpdateUseCase,
			rules: permissionUpdateUseCaseRules,
			permission: 'permission.update',
			aliases: ['PermissionUpdateUseCase'],
			moduleKey: 'permission',
			tenantScoped: true
		})
	],
	repositories: [
		defineRepositoryBinding({
			key: STABLE_REPOSITORY_IDS.permission,
			provider: 'postgres',
			create: (client, container) => new PermissionRepository(client, container)
		})
	]
})
