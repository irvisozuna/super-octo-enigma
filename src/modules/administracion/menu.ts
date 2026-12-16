import type { VerticalNavItems } from '@layouts/types'

/**
 * Administración (XEL1-830): lo que es de todo el sistema y no de un módulo. Va al final del menú (alFinal).
 * Usa la habilidad `manage reportes-admin` (rol admin o «administrar reportes», p. ej. Sistemas OOMSAPAS): la misma que
 * ya protegía «Usuarios y roles» cuando vivía en Reportes; el servidor la vuelve a revisar.
 */
const administracionMenu: VerticalNavItems = [
  {
    title: 'Administración',
    icon: { icon: 'tabler-settings' },
    action: 'manage',
    subject: 'reportes-admin',
    children: [
      { title: 'Usuarios y roles', to: 'administracionUsuarios', action: 'manage', subject: 'reportes-admin' },
    ],
  },
]

export const alFinal = true

export default administracionMenu
