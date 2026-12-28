import type { EntryKey, EntryType } from '@/utils/sequence'

export const sidebarEntryTypes = ['person', 'time', 'event'] as const satisfies readonly EntryType[]

export const sidebarCacheTag = (key: EntryKey): string => `sidebar:${key}`
