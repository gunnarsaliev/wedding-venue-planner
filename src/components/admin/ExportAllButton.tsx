'use client'

import { Button, toast, useConfig, useTranslation } from '@payloadcms/ui'
import { formatAdminURL } from 'payload/shared'
import React, { useState } from 'react'

import { EXPORT_COLLECTIONS } from '@/plugins/exportCollections'

const COPY = {
  en: { button: 'Export all', hint: 'Downloads guests and tasks as CSV files.', failed: 'Export failed' },
  bg: { button: 'Експортирай всичко', hint: 'Изтегля гостите и задачите като CSV файлове.', failed: 'Експортът не бе успешен' },
}

/** One CSV per collection, limited by the export endpoint to what the signed-in user may read. */
export const ExportAllButton: React.FC = () => {
  const { config } = useConfig()
  const { i18n } = useTranslation()
  const [busy, setBusy] = useState(false)
  const copy = i18n.language === 'bg' ? COPY.bg : COPY.en

  const download = async (collectionSlug: string) => {
    const name = new Date().toISOString().slice(0, 10)
    const response = await fetch(formatAdminURL({ apiRoute: config.routes.api, path: '/exports/download' }), {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: { collectionSlug, format: 'csv', name } }),
    })
    if (!response.ok) throw new Error(`${copy.failed}: ${collectionSlug}`)

    const url = URL.createObjectURL(await response.blob())
    const link = document.createElement('a')
    link.href = url
    link.download = `${name}-${collectionSlug}.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  const exportAll = async () => {
    setBusy(true)
    try {
      for (const slug of EXPORT_COLLECTIONS) await download(slug)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : copy.failed)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div style={{ marginBottom: 'var(--base)' }}>
      <Button buttonStyle="secondary" disabled={busy} onClick={exportAll} type="button">
        {copy.button}
      </Button>
      <p>{copy.hint}</p>
    </div>
  )
}
