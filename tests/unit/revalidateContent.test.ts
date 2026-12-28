import { revalidateTag } from 'next/cache'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { configEvent } from '@/collections/configEvent'
import { configPerson } from '@/collections/configPerson'
import { configTime } from '@/collections/configTime'
import { revalidateAfterChange, revalidateAfterDelete } from '@/collections/hooks/revalidateContent'

vi.mock('next/cache', () => ({ revalidateTag: vi.fn(), unstable_cache: vi.fn() }))

const logError = vi.fn()
const args = { req: { payload: { logger: { error: logError } } } }
const save = () => revalidateAfterChange(args as never) as unknown
const remove = () => revalidateAfterDelete(args as never) as unknown

describe('revalidateContent', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it.each([configPerson, configTime, configEvent])('runs for $slug', ({ hooks }) => {
    expect(hooks?.afterChange).toContain(revalidateAfterChange)
    expect(hooks?.afterDelete).toContain(revalidateAfterDelete)
  })

  it.each([
    ['save', save],
    ['delete', remove],
  ])('expires the content at once after a %s', (_, run) => {
    run()

    expect(revalidateTag).toHaveBeenCalledExactlyOnceWith('content', { expire: 0 })
  })

  it('does nothing in scripts, which run outside of Next.js', () => {
    vi.mocked(revalidateTag).mockImplementation(() => {
      throw new Error('Invariant: static generation store missing in revalidateTag content')
    })

    expect(save).not.toThrow()
    expect(logError).not.toHaveBeenCalled()
  })

  it('logs other errors without failing the save', () => {
    vi.mocked(revalidateTag).mockImplementation(() => {
      throw new Error('Cache unavailable')
    })

    expect(save).not.toThrow()
    expect(logError).toHaveBeenCalledOnce()
  })
})
