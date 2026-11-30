import { createApplicationRegistry, defineApplication } from '@/core/registry'
import { moduleManifest } from './module'

export const applicationManifest = defineApplication({
	modules: [moduleManifest]
})

export const applicationRegistry =
	createApplicationRegistry(applicationManifest.modules)
