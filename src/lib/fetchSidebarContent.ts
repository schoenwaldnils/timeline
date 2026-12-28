import type { AlgoliaIndex } from '@/@types/algolia.d'
import type { FormatedData } from '@/@types/Data.d'

export const fetchSidebarContent = async <T extends AlgoliaIndex>(
  type: T,
  id: string,
  locale: string,
): Promise<FormatedData<T> | null> => {
  const response = await fetch(
    `/api/sidebar/${encodeURIComponent(locale)}/${type}/${encodeURIComponent(id)}`,
  )
  if (response.status === 404) return null
  if (!response.ok) throw new Error(`Sidebar request failed (${response.status})`)

  return (await response.json()) as FormatedData<T>
}
