import {
	defineModule,
	defineRepositoryBinding,
	defineUseCaseDescriptor,
	STABLE_REPOSITORY_IDS
} from '@/core/registry'
import { STABLE_USE_CASE_IDS } from '@/core/registry/stableIds'
import { MembershipCreateUseCase } from './useCases/create/MembershipCreateUseCase'
import { membershipCreateUseCaseRules } from './useCases/create/membershipCreateUseCaseRules'
import { MembershipGetUseCase } from './useCases/get/MembershipGetUseCase'
import { membershipGetUseCaseRules } from './useCases/get/membershipGetUseCaseRules'
import { MembershipListUseCase } from './useCases/list/MembershipListUseCase'
import { membershipListUseCaseRules } from './useCases/list/membershipListUseCaseRules'
import { MembershipSelectUseCase } from './useCases/select/MembershipSelectUseCase'
import { membershipSelectUseCaseRules } from './useCases/select/membershipSelectUseCaseRules'
import { MembershipModuleActivateUseCase } from './useCases/activate/MembershipModuleActivateUseCase'
import { membershipModuleActivateUseCaseRules } from './useCases/activate/membershipModuleActivateUseCaseRules'
import { MembershipModuleDeactivateUseCase } from './useCases/deactivate/MembershipModuleDeactivateUseCase'
import { membershipModuleDeactivateUseCaseRules } from './useCases/deactivate/membershipModuleDeactivateUseCaseRules'
import { MembershipRepository } from './repository/MembershipRepository'

export const membershipManifest = defineModule({
	key: 'membership',
	useCases: [
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.membership.create,
			handler: MembershipCreateUseCase,
			rules: membershipCreateUseCaseRules,
			permission: 'membership.create',
			aliases: ['MembershipCreateUseCase'],
			moduleKey: 'membership',
			tenantScoped: true
		}),
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.membership.get,
			handler: MembershipGetUseCase,
			rules: membershipGetUseCaseRules,
			permission: 'membership.get',
			aliases: ['MembershipGetUseCase'],
			moduleKey: 'membership',
			tenantScoped: true
		}),
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.membership.list,
			handler: MembershipListUseCase,
			rules: membershipListUseCaseRules,
			permission: 'membership.list',
			aliases: ['MembershipListUseCase'],
			moduleKey: 'membership',
			tenantScoped: true
		}),
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.membership.select,
			handler: MembershipSelectUseCase,
			rules: membershipSelectUseCaseRules,
			permission: 'membership.select',
			aliases: ['MembershipSelectUseCase'],
			moduleKey: 'membership',
			tenantScoped: true
		}),
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.membership.activateModule,
			handler: MembershipModuleActivateUseCase,
			rules: membershipModuleActivateUseCaseRules,
			permission: 'membership.update',
			aliases: ['MembershipModuleActivateUseCase'],
			moduleKey: 'membership',
			tenantScoped: true
		}),
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.membership.deactivateModule,
			handler: MembershipModuleDeactivateUseCase,
			rules: membershipModuleDeactivateUseCaseRules,
			permission: 'membership.update',
			aliases: ['MembershipModuleDeactivateUseCase'],
			moduleKey: 'membership',
			tenantScoped: true
		})
	],
	repositories: [
		defineRepositoryBinding({
			key: STABLE_REPOSITORY_IDS.membership,
			provider: 'postgres',
			create: (client, container) => new MembershipRepository(client, container)
		})
	]
})
