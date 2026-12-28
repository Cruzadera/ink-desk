import { Link } from './router'

export function NotFound() {
  return (
    <>
      <h1>Pantalla no encontrada</h1>
      <Link to="/" className="button primary">
        Ir a la agenda
      </Link>
    </>
  )
}
