import type { EntryKey } from '@/utils/sequence'

export const sidebarCacheTag = (key: EntryKey): string => `sidebar:${key}`
