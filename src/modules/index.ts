import { LEGACY_USE_CASE_ALIASES, StableUseCaseId } from '@/core/registry'
import { applicationManifest } from './applicationManifest'
import * as auditRules from './audit'
import * as authRules from './auth'
import * as membershipRules from './membership'
import * as moduleRules from './module'
import * as organizationRules from './organization'
import * as permissionRules from './permission'
import * as roleRules from './role'
import * as userRules from './user'

export const useCases: Record<string, unknown> = {}

for (const module of applicationManifest.modules) {
	for (const descriptor of module.useCases) {
		useCases[descriptor.id] = descriptor.handler
		for (const alias of descriptor.aliases ?? []) {
			useCases[alias] = descriptor.handler
		}
	}
}

export type UseCaseKeys = StableUseCaseId | keyof typeof LEGACY_USE_CASE_ALIASES

export const rules = {
	auditGetUseCaseRules: auditRules.auditGetUseCaseRules,
	auditListUseCaseRules: auditRules.auditListUseCaseRules,
	authLoginUseCaseRules: authRules.authLoginUseCaseRules,
	authLogoutUseCaseRules: authRules.authLogoutUseCaseRules,
	authMeUseCaseRules: authRules.authMeUseCaseRules,
	authPasswordRecoveryRequestUseCaseRules:
		authRules.authPasswordRecoveryRequestUseCaseRules,
	authPasswordRecoveryVerifyUseCaseRules:
		authRules.authPasswordRecoveryVerifyUseCaseRules,
	authPasswordResetUseCaseRules: authRules.authPasswordResetUseCaseRules,
	authSignupUseCaseRules: authRules.authSignupUseCaseRules,
	authVerifyEmailUseCaseRules: authRules.authVerifyEmailUseCaseRules,
	membershipCreateUseCaseRules: membershipRules.membershipCreateUseCaseRules,
	membershipGetUseCaseRules: membershipRules.membershipGetUseCaseRules,
	membershipListUseCaseRules: membershipRules.membershipListUseCaseRules,
	membershipSelectUseCaseRules: membershipRules.membershipSelectUseCaseRules,
	membershipModuleActivateUseCaseRules:
		membershipRules.membershipModuleActivateUseCaseRules,
	membershipModuleDeactivateUseCaseRules:
		membershipRules.membershipModuleDeactivateUseCaseRules,
	moduleGetUseCaseRules: moduleRules.moduleGetUseCaseRules,
	moduleListUseCaseRules: moduleRules.moduleListUseCaseRules,
	organizationCreateUseCaseRules:
		organizationRules.organizationCreateUseCaseRules,
	organizationGetUseCaseRules: organizationRules.organizationGetUseCaseRules,
	organizationListUseCaseRules: organizationRules.organizationListUseCaseRules,
	organizationUpdateUseCaseRules:
		organizationRules.organizationUpdateUseCaseRules,
	permissionCreateUseCaseRules: permissionRules.permissionCreateUseCaseRules,
	permissionDeleteUseCaseRules: permissionRules.permissionDeleteUseCaseRules,
	permissionGetUseCaseRules: permissionRules.permissionGetUseCaseRules,
	permissionListUseCaseRules: permissionRules.permissionListUseCaseRules,
	permissionUpdateUseCaseRules: permissionRules.permissionUpdateUseCaseRules,
	roleCreateUseCaseRules: roleRules.roleCreateUseCaseRules,
	roleGetUseCaseRules: roleRules.roleGetUseCaseRules,
	roleListUseCaseRules: roleRules.roleListUseCaseRules,
	roleUpdateUseCaseRules: roleRules.roleUpdateUseCaseRules,
	userCreateUseCaseRules: userRules.userCreateUseCaseRules,
	userDeleteUseCaseRules: userRules.userDeleteUseCaseRules,
	userGetUseCaseRules: userRules.userGetUseCaseRules,
	userListUseCaseRules: userRules.userListUseCaseRules,
	userUpdateUseCaseRules: userRules.userUpdateUseCaseRules
}

export type RuleKeys = keyof typeof rules

export * from './applicationManifest'
