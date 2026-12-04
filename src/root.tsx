import './index.css'
import { PortalApp } from './features/auth/PortalApp'

export function Root(_props: { url: URL }) {
  return (
    <html lang="es">
      <head>
        <meta charSet="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <meta
          name="description"
          content="Portal seguro para la gestión de atención psicológica."
        />
        <title>Consultorio | Atención psicológica</title>
      </head>
      <body>
        <PortalApp />
      </body>
    </html>
  )
}
