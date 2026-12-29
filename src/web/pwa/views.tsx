import type { UpdateState } from './update'

interface NoticesProps {
  online: boolean
  update: UpdateState
  /** An image is being sent: reloading now would cut it. */
  uploading: boolean
  onUpdate: () => void
}

export function StatusNotices({ online, update, uploading, onUpdate }: NoticesProps) {
  return (
    <>
      {!online && (
        <p className="notice" role="alert">
          Sin conexión. Los cambios no se guardan hasta que vuelva internet.
        </p>
      )}
      {update !== 'current' && (
        <div className="notice" role="status">
          <span>Hay una versión nueva. Al actualizar se pierde lo que no hayas guardado.</span>
          <button
            type="button"
            className="button"
            disabled={!online || uploading || update === 'updating'}
            onClick={onUpdate}
          >
            {update === 'updating' ? 'Actualizando…' : 'Actualizar'}
          </button>
        </div>
      )}
    </>
  )
}

/** True when the app runs from its icon on the home screen. */
export const isInstalled = () =>
  typeof matchMedia === 'function' &&
  (matchMedia('(display-mode: standalone)').matches ||
    (navigator as { standalone?: boolean }).standalone === true)

export function InstallGuide({ installed }: { installed: boolean }) {
  return (
    <>
      <h2 id="install-title">Instalar en el iPhone o iPad</h2>
      {installed ? (
        <p>La aplicación ya está instalada en este dispositivo.</p>
      ) : (
        <ol className="steps">
          <li>Abre esta página en Safari.</li>
          <li>Toca Compartir (en algunas versiones está dentro del menú «…»).</li>
          <li>Elige «Añadir a pantalla de inicio».</li>
          <li>Si aparece «Abrir como app web», déjalo activado y toca «Añadir».</li>
          <li>Abre InkDesk desde su icono e inicia sesión si te lo pide.</li>
        </ol>
      )}
    </>
  )
}
