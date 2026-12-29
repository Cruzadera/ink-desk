import { useEffect, useId, useRef, type ReactNode } from 'react'

interface Props {
  title: string
  /** The name of the button that deletes. */
  confirm: string
  busy?: boolean
  /** False while what would be removed is still unknown. */
  ready?: boolean
  /** Why the last try failed. */
  error?: string | null
  onConfirm: () => void
  onCancel: () => void
  /** What will be removed. */
  children: ReactNode
}

/** Asks before deleting for good. It opens as soon as it is shown. */
export function ConfirmDelete(props: Props) {
  const { title, confirm, busy, ready = true, error, onConfirm, onCancel, children } = props
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => dialog.current?.showModal(), [])

  return (
    <dialog
      ref={dialog}
      className="confirm"
      aria-labelledby={titleId}
      // Escape does not hide a deletion that is under way. A browser may close the dialog anyway
      // on a second press, so it opens again.
      onCancel={(event) => busy && event.preventDefault()}
      onClose={() => (busy ? dialog.current?.showModal() : onCancel())}
    >
      <h2 id={titleId}>{title}</h2>
      {children}
      {error && <p role="alert">{error}</p>}
      {/* First, so it has the focus when the dialog opens. */}
      <button type="button" className="button" disabled={busy} onClick={onCancel}>
        No borrar
      </button>
      <button type="button" className="button" disabled={busy || !ready} onClick={onConfirm}>
        {busy ? 'Borrando…' : confirm}
      </button>
    </dialog>
  )
}
