"use client"

import { useState } from "react"

export default function CopyLinkButton({ url }: { url: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(url)
          setCopied(true)
          setTimeout(() => setCopied(false), 3000)
        } catch {
          window.prompt("Copie o link da sua página:", url)
        }
      }}
      className="inline-flex min-h-11 items-center rounded-md border border-[var(--vz-controle-borda)] px-4 text-sm font-semibold hover:bg-secondary"
    >
      <span aria-live="polite">{copied ? "Link copiado" : "Copiar link"}</span>
    </button>
  )
}
