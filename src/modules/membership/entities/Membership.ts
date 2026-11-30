import { OrganizationBasicInfo } from '@/modules/organization/entities/Organization'
import { Permission } from '@/modules/permission/entities/Permission'
import { Role } from '@/modules/role/entities/Role'

export interface MembershipModule {
	id: string
	enabled: boolean
	config: Record<string, unknown>
	deletedAt: Date | null
	module: {
		key: string
		active: boolean
		deletedAt: Date | null
	}
}

export interface Membership {
	id: string
	organization: OrganizationBasicInfo
	role: Pick<Role, 'id' | 'name' | 'label' | 'scope'>
	status: string
	isOwner: boolean
	config: Record<string, unknown>
	permissions?: Record<string, Permission>
	modules?: MembershipModule[]
	invitedAt: Date | null
	joinedAt: Date | null
	createdAt: Date
	updatedAt: Date
	deletedAt: Date | null
}

export interface MembershipCreateInput {
	organizationId: string
	userId: string
	roleId: string
	status: string
	isOwner: boolean
	config?: Record<string, unknown>
	invitedAt: Date | null
	joinedAt: Date | null
}

export interface MembershipUpdateInput {
	roleId?: string
	status?: string
	isOwner?: boolean
	config?: Record<string, unknown>
	invitedAt?: Date | null
	joinedAt?: Date | null
}
