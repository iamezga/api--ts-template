import { JobScriptInterface } from '@/types/jobScript/JobScriptInterface'
import { CleanUpOldSessionsJob } from './CleanUpOldSessionsJob'

export const jobScripts = {
	CleanUpOldSessionsJob
} as const

export type JobScriptKeys = keyof typeof jobScripts

export type JobScriptsMap = {
	[K in JobScriptKeys]: new () => JobScriptInterface
}
