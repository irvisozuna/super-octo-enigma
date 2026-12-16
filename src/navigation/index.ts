// menu/index.ts
import type { VerticalNavItems } from '@/@layouts/types'
import { useMenuStore } from '@/stores/menu'

/** Lo que exporta el menu.ts de cada módulo; `alFinal` lo manda después de los demás (p. ej. Administración, XEL1-830). */
export interface MenuModulo {
  default: VerticalNavItems
  alFinal?: boolean
}

/** Junta los menús de los módulos en su orden (el de la carpeta), con los marcados `alFinal` al último. */
export function combinarMenus(modulos: MenuModulo[]): VerticalNavItems {
  return [...modulos.filter(m => !m.alFinal), ...modulos.filter(m => m.alFinal)].flatMap(m => m.default)
}

export const initializeMenus = () => {
  const menuStore = useMenuStore()

  // Buscar automáticamente los menús definidos en los módulos
  const menuModules = import.meta.glob<MenuModulo>('@/modules/**/menu.ts', { eager: true })

  // Registrar los menús en el store
  menuStore.setNavItems(combinarMenus(Object.values(menuModules)))
}
