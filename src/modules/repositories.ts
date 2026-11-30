import { MongoAuditRepository, PostgresAuditRepository } from './audit'
import { AuditRepositoryInterface } from './audit/entities/AuditRepositoryInterface'
import { PasswordRecoveryTokenRepository } from './auth/repository/PasswordRecoveryTokenRepository'
import { SignUpVerificationTokenRepository } from './auth/repository/SignUpVerificationTokenRepository'
import { PasswordRecoveryTokenRepositoryInterface } from './auth/entities/PasswordRecoveryTokenRepositoryInterface'
import { SignupVerificationTokenRepositoryInterface } from './auth/entities/SignupVerificationTokenRepositoryInterface'
import { MembershipRepository } from './membership'
import { MembershipRepositoryInterface } from './membership/entities/MembershipRepositoryInterface'
import { ModuleRepository } from './module'
import { ModuleRepositoryInterface } from './module/entities/ModuleRepositoryInterface'
import { OrganizationRepository } from './organization'
import { OrganizationRepositoryInterface } from './organization/entities/OrganizationRepositoryInterface'
import { PermissionRepository } from './permission'
import { PermissionRepositoryInterface } from './permission/entities/PermissionRepositoryInterface'
import { RoleRepository } from './role'
import { RoleRepositoryInterface } from './role/entities/RoleRepositoryInterface'
import { SessionRepository } from './session'
import { SessionRepositoryInterface } from './session/entities/SessionRepositoryInterface'
import { UserRepository } from './user'
import { UserRepositoryInterface } from './user/entities/UserRepositoryInterface'

export const repositories = {
	SessionRepository,
	OrganizationRepository,
	UserRepository,
	PermissionRepository,
	RoleRepository,
	MongoAuditRepository,
	PostgresAuditRepository,
	MembershipRepository,
	ModuleRepository,
	PasswordRecoveryTokenRepository,
	SignUpVerificationTokenRepository
}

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
