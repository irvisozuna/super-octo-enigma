import type { RouteRecordRaw } from 'vue-router'

// Administración (XEL1-830). La pantalla sigue en el módulo de reportes, que tiene su API (/reporting/admin/users);
// aquí solo cambia de lugar en el menú y de dirección.
const administracionRoutes: RouteRecordRaw[] = [
  {
    path: '/administracion/usuarios',
    name: 'administracionUsuarios',
    component: () => import('@/modules/reportes/views/admin/UsuariosRoles.vue'),
    meta: { action: 'manage', subject: 'reportes-admin' },
  },

  // Dirección anterior (Reportes › Administrar › Usuarios y roles), para favoritos y enlaces viejos
  {
    path: '/reportes/admin/usuarios',
    name: 'reportesAdminUsuarios',
    redirect: { name: 'administracionUsuarios' },
  },
]

export default administracionRoutes
