import { Permission } from '@/modules/permission/entities/Permission'
import { RepositoryInterface } from '@/types/repository/RepositoryInterface'
import {
	Membership,
	MembershipCreateInput,
	MembershipUpdateInput
} from './Membership'
import { MembershipFilters } from './MembershipFilters'

export interface MembershipRepositoryInterface extends RepositoryInterface<
	Membership,
	MembershipCreateInput,
	MembershipUpdateInput,
	MembershipFilters
> {
	findById(id: string): Promise<Membership | null>
	findAllByUser(userId: string): Promise<Membership[]>
	getPermissions(id: string): Promise<Record<string, Permission>>
}
