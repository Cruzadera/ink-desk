import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { InstallGuide, StatusNotices } from './views'

const notices = (props: Partial<Parameters<typeof StatusNotices>[0]>) =>
  renderToStaticMarkup(
    <StatusNotices online update="current" uploading={false} onUpdate={() => {}} {...props} />,
  )

describe('status notices', () => {
  it('says nothing while online and up to date', () => {
    expect(notices({})).toBe('')
  })

  it('warns that nothing is saved without a connection', () => {
    expect(notices({ online: false })).toContain('Sin conexión')
    expect(notices({ online: false })).toContain('no se guardan')
  })

  it('offers the new version and warns about unsaved text', () => {
    const markup = notices({ update: 'available' })

    expect(markup).toContain('Hay una versión nueva')
    expect(markup).toContain('lo que no hayas guardado')
    expect(markup).not.toContain('disabled')
  })

  it.each([{ uploading: true }, { online: false }])('holds the update back with %o', (props) => {
    expect(notices({ update: 'available', ...props })).toContain('disabled')
  })
})

describe('install guide', () => {
  it('gives the steps for iPhone and iPad in a browser', () => {
    const markup = renderToStaticMarkup(<InstallGuide installed={false} />)

    for (const step of ['Safari', 'Compartir', 'Añadir a pantalla de inicio', 'Añadir']) {
      expect(markup).toContain(step)
    }
  })

  it('only confirms it once installed', () => {
    const markup = renderToStaticMarkup(<InstallGuide installed />)

    expect(markup).toContain('ya está instalada')
    expect(markup).not.toContain('Safari')
  })
})
