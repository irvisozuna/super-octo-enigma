import { describe, expect, it } from 'vitest'
import type { RouteRecordRaw } from 'vue-router'
import { createMemoryHistory, createRouter } from 'vue-router'

import administracionMenu, { alFinal } from '../menu'
import administracionRoutes from '../routes'
import reportesMenu from '@/modules/reportes/menu'
import reportesRoutes from '@/modules/reportes/routes'
import { combinarMenus } from '@/navigation'
import type { NavGroup, NavLink } from '@layouts/types'

/** Títulos de un menú y de todos sus hijos. */
function titulos(items: (NavLink | NavGroup)[]): string[] {
  return items.flatMap(i => [i.title, ...('children' in i ? titulos(i.children) : [])])
}

describe('Administración (XEL1-830)', () => {
  it('es un grupo propio con «Usuarios y roles», con el mismo permiso que tenía en Reportes', () => {
    const [grupo] = administracionMenu as NavGroup[]

    expect(grupo).toMatchObject({ title: 'Administración', action: 'manage', subject: 'reportes-admin' })
    expect(grupo.children).toEqual([
      { title: 'Usuarios y roles', to: 'administracionUsuarios', action: 'manage', subject: 'reportes-admin' },
    ])
    expect(titulos(reportesMenu as (NavLink | NavGroup)[])).not.toContain('Usuarios y roles')
    expect(titulos(reportesMenu as (NavLink | NavGroup)[])).toContain('Permisos por rol')
  })

  it('va al final del menú y los demás módulos conservan su orden', () => {
    const modulo = (title: string, final = false) => ({ default: [{ title, to: title }], alFinal: final })

    const menu = combinarMenus([modulo('Cartera vencida'), { default: administracionMenu, alFinal }, modulo('Reportes'), modulo('Soporte')])

    expect(menu.map(i => ('title' in i ? i.title : i.heading))).toEqual(['Cartera vencida', 'Reportes', 'Soporte', 'Administración'])
  })

  it('la pantalla vive en /administracion/usuarios y la dirección vieja de Reportes redirige ahí', async () => {
    const vacio = { render: () => null }
    const conVacio = (r: RouteRecordRaw) => ('component' in r && r.component ? { ...r, component: vacio } : r) as RouteRecordRaw
    const router = createRouter({ history: createMemoryHistory(), routes: [...administracionRoutes, ...reportesRoutes].map(conVacio) })

    await router.push('/reportes/admin/usuarios')

    expect(router.currentRoute.value.name).toBe('administracionUsuarios')
    expect(router.currentRoute.value.fullPath).toBe('/administracion/usuarios')
    expect(router.currentRoute.value.meta).toMatchObject({ action: 'manage', subject: 'reportes-admin' })
    expect(reportesRoutes.some(r => r.path === '/reportes/admin/usuarios')).toBe(false)
  })

  it('la redirección también funciona envuelta en el layout, como la arma el router de la app (setupLayouts)', async () => {
    const vacio = { render: () => null }
    const enLayout = (r: RouteRecordRaw) => ({ path: r.path, component: vacio, children: [{ ...r, path: '', ...('component' in r && r.component ? { component: vacio } : {}) }] }) as RouteRecordRaw
    const router = createRouter({ history: createMemoryHistory(), routes: administracionRoutes.map(enLayout) })

    await router.push('/reportes/admin/usuarios')

    expect(router.currentRoute.value.name).toBe('administracionUsuarios')
  })
})
