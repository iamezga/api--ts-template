import { OrganizationBasicInfo } from '@/modules/organization/entities/Organization'
import { Permission } from '@/modules/permission/entities/Permission'
import { Role } from '@/modules/role/entities/Role'

export interface Membership {
	id: string
	organization: OrganizationBasicInfo
	role: Pick<Role, 'id' | 'name' | 'label' | 'scope'>
	status: string
	isOwner: boolean
	config: Record<string, unknown>
	permissions?: Record<string, Permission>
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
