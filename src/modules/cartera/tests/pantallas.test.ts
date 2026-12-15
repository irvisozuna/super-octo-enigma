import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import type { Component } from 'vue'
import { createI18n } from 'vue-i18n'
import { createVuetify } from 'vuetify'
// eslint-disable-next-line no-restricted-imports
import * as components from 'vuetify/components'
import { VLayout } from 'vuetify/components/VLayout'
import * as directives from 'vuetify/directives'

import carteraEs from '../locales/es.json'
import Configuracion from '../views/Configuracion.vue'
import Lote from '../views/Lote.vue'
import Lotes from '../views/Lotes.vue'
import Notificaciones from '../views/Notificaciones.vue'
import Notificar from '../views/Notificar.vue'
import Seguimiento from '../views/Seguimiento.vue'
import EvidenciaNotificacion from '../components/EvidenciaNotificacion.vue'
import DialogoResultado from '../components/DialogoResultado.vue'
import FichaNotificacion from '../components/FichaNotificacion.vue'
import type { CalculoCostos, Opcion, ResultadoNotificacion } from '../types/cartera'
import PestanaCobranzaContrato from '../components/PestanaCobranzaContrato.vue'
import ordenesEs from '@/modules/ordenes/locales/es.json'
import Agentes from '@/modules/ordenes/views/Agentes.vue'
import Ordenes from '@/modules/ordenes/views/Ordenes.vue'
import Puente from '@/modules/ordenes/views/Puente.vue'
import AsBarraFiltros from '@/components/as/AsBarraFiltros.vue'
import AsDialogo from '@/components/as/AsDialogo.vue'
import AsEncabezadoPagina from '@/components/as/AsEncabezadoPagina.vue'
import AsEstado from '@/components/as/AsEstado.vue'
import AsIndicador from '@/components/as/AsIndicador.vue'
import AsPanelLateral from '@/components/as/AsPanelLateral.vue'
import AsTablaDatos from '@/components/as/AsTablaDatos.vue'
import es from '@/plugins/i18n/locales/es.json'
import { themes } from '@/plugins/vuetify/theme'

/*
 * Montaje de las pantallas con respuestas reales de la API (forma de los controladores de XEL1-630 a XEL1-635): ninguna
 * debe dejar avisos de Vue ni claves de traducción sin resolver.
 */

const cartera = vi.hoisted(() => ({
  obtenerCatalogos: vi.fn(),
  contarCuentas: vi.fn(),
  vistaPrevia: vi.fn(),
  generarLote: vi.fn(),
  obtenerLotes: vi.fn(),
  obtenerLote: vi.fn(),
  descargarDocumentoLote: vi.fn(),
  rearmarDocumentoLote: vi.fn(),
  obtenerNotificaciones: vi.fn(),
  obtenerNotificacion: vi.fn(),
  obtenerNotificacionesContrato: vi.fn(),
  descargarDocumentoNotificacion: vi.fn(),
  capturarResultado: vi.fn(),
  capturarEnBloque: vi.fn(),
  cancelarNotificacion: vi.fn(),
  obtenerConfiguracion: vi.fn(),
  obtenerSeguimiento: vi.fn(),
  obtenerEvidencias: vi.fn(),
  subirEvidencias: vi.fn(),
  descargarEvidencia: vi.fn(),
  borrarEvidencia: vi.fn(),
  accionSeguimiento: vi.fn(),
  cerrarOrdenSeguimiento: vi.fn(),
  guardarConfiguracion: vi.fn(),
  generarCostos: vi.fn(),
  generarCostosEnBloque: vi.fn(),
}))

const ordenes = vi.hoisted(() => ({ obtenerUsuariosAgente: vi.fn(), cambiarEstadoOrden: vi.fn(), obtenerCatalogo: vi.fn(), obtenerOrdenes: vi.fn(), obtenerAgentes: vi.fn(), guardarAgente: vi.fn(), obtenerPuente: vi.fn() }))

vi.mock('../services/carteraApi', () => cartera)
vi.mock('@/modules/ordenes/services/ordenesApi', () => ordenes)
vi.mock('@layouts/plugins/casl', () => ({ can: () => true }))
vi.mock('@/modules/support/stores/contractStore', () => ({ useContractStore: () => ({ item: { id_account: 7285 } }) }))
vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }), useRoute: () => ({ params: { id: 'a3000000-0000-4000-8000-000000000001' }, query: {} }) }))

class ResizeObserverSimulado {
  observe() {}
  unobserve() {}
  disconnect() {}
}
if (!('ResizeObserver' in globalThis))
  Object.assign(globalThis, { ResizeObserver: ResizeObserverSimulado })
if (!window.matchMedia) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({ matches: false, media: query, onchange: null, addListener: () => {}, removeListener: () => {}, addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false }),
  })
}
if (!URL.createObjectURL)
  Object.assign(URL, { createObjectURL: () => 'blob:prueba', revokeObjectURL: () => {} })
if (!('visualViewport' in window))
  Object.defineProperty(window, 'visualViewport', { value: { width: 1440, height: 900, addEventListener: () => {}, removeEventListener: () => {} } })

const item = (id: number, nombre: string, padre: number | null = null) => ({ id, codigo: null, nombre, padre, activo: true })

const catalogos = {
  gerencias: [item(2, 'SAN JOSÉ DEL CABO')],
  sistemas: [item(10, 'SJC', 2)],
  sectores: [item(85, 'MONTE REAL - 5', 10)],
  colonias: [item(678, 'LA RIBERA')],
  tipos_contrato: [item(3, 'DOMÉSTICO A')],
  giros: [],
  estatus: [item(5, 'ACTIVO')],
  notificadores: [{ id: 'a1', nombre: 'José Enrique Cota' }],
  resultados: [{ codigo: 'recibida', nombre: 'Recibida' }, { codigo: 'firmada', nombre: 'Firmada' }],
  configuracion: { vigencia_dias: 90, capacidad_lote: 45, seguimiento_dias: 15 },
  corte: '2026-11-06',
  puede_operar: true,
}

const notificacion = {
  id: 'n1',
  ref: 'NC2611-00038',
  folio: '20261106-0044',
  secuencia: 4939,
  cuenta: '40901818',
  adeudo: 1226.49,
  meses: 5,
  domicilio: ['FRENTE AL PARQUE', 'MORELOS Núm. 1, Col. CENTRO'],
  estado: 'En proceso',
  estado_codigo: 'en_proceso',
  emitida: '2026-11-06T18:00:00+00:00',
  vence: '2027-02-04',
  entregada: null,
  observacion: null,
  cerrada: null,
  origen: 'atencion',
  se_captura_aqui: true,
  ticket: { estado: 'pendiente', error: null, intentos: 0 },
  notificador: 'José Enrique Cota',
  lote: 'l1',
  lote_ref: 'LT2611-001',
}

const lote = { id: 'l1', ref: 'LT2611-001', notificador: 'José Enrique Cota', cuentas: 1, filtros: {}, documento: 'listo', documento_error: null, generado_en: '2026-11-06T18:00:00+00:00' }

let avisos: string[] = []

function montar(componente: Component) {
  const vuetify = createVuetify({ components, directives, aliases: { AsBtnPrimario: components.VBtn, AsBtnSecundario: components.VBtn }, theme: { defaultTheme: 'light', themes } })
  const i18n = createI18n({ legacy: false, locale: 'es', fallbackLocale: 'es', messages: { es: { ...es, cartera: carteraEs, ordenes: ordenesEs } } as never, missingWarn: false, fallbackWarn: false })

  // El panel lateral (VNavigationDrawer) necesita el layout que en la app pone el marco
  return mount({ render: () => h(VLayout, () => h(componente)) }, {
    global: {
      plugins: [vuetify, i18n, createPinia()],
      components: { AsBarraFiltros, AsDialogo, AsEncabezadoPagina, AsEstado, AsIndicador, AsPanelLateral, AsTablaDatos },
      stubs: { RouterLink: { template: '<a><slot /></a>' } },
    },
    attachTo: document.body,
  })
}

beforeEach(() => {
  avisos = []
  vi.spyOn(console, 'warn').mockImplementation((...a: unknown[]) => {
    avisos.push(a.map(String).join(' '))
  })
  cartera.obtenerCatalogos.mockResolvedValue(catalogos)
  cartera.contarCuentas.mockResolvedValue({ corte: '2026-11-06', en_padron: 1200, con_adeudo: 400, con_vigente: 12, con_convenio: 7, pagaron_despues: 3, a_notificar: 378 })
  cartera.obtenerLotes.mockResolvedValue({ lotes: [lote], paginacion: { pagina: 1, por_pagina: 25, total: 1 } })
  cartera.obtenerLote.mockResolvedValue({ ...lote, notificaciones: [notificacion] })
  cartera.obtenerNotificaciones.mockResolvedValue({ notificaciones: [notificacion], paginacion: { pagina: 1, por_pagina: 50, total: 1 }, puede_operar: true })
  cartera.obtenerNotificacionesContrato.mockResolvedValue({ notificaciones: [{ ...notificacion, estado: 'Recibida', estado_codigo: 'recibida', entregada: '2026-11-07T18:00:00+00:00', recuperado: 726.49, pagado_total: 900 }], vigente: true })
  cartera.obtenerConfiguracion.mockResolvedValue({ valores: { vigencia_dias: 90, capacidad_lote: 45, seguimiento_dias: 15 }, limites: { vigencia_dias: { min: 1, max: 365 }, capacidad_lote: { min: 1, max: 500 }, seguimiento_dias: { min: 1, max: 180 } }, puede_editar: true })
  cartera.obtenerEvidencias.mockResolvedValue({ evidencias: [{ id: 'e1', tipo: 'acta', mime: 'image/jpeg', tamano: 1000, nombre: 'acta.jpg', lat: null, lng: null, tomada_en: null, subida_en: '2026-11-07T18:00:00+00:00' }, { id: 'e2', tipo: 'fachada', mime: 'application/pdf', tamano: 1000, nombre: 'f.pdf', lat: null, lng: null, tomada_en: null, subida_en: '2026-11-07T18:00:00+00:00' }], puede_subir: true, puede_borrar: true })
  cartera.descargarEvidencia.mockResolvedValue(new Blob(['x'], { type: 'image/jpeg' }))
  cartera.obtenerSeguimiento.mockResolvedValue({ dias: 15, candidatas: [{ id: 'n1', ref: 'NC2610-00012', contrato: 7285, cuenta: '40901818', notificador: 'José Enrique Cota', estado: 'Recibida', estado_codigo: 'recibida', origen: 'legado', emitida: '2026-10-01T18:00:00+00:00', entregada: '2026-10-03T18:00:00+00:00', dias: 35, adeudo_notificado: 1226.49, adeudo_actual: 1480.1 }], ordenes: [], puede_operar: true })
  ordenes.obtenerCatalogo.mockResolvedValue({ tipos: [{ codigo: 'cobranza', nombre: 'Notificación de cobranza', refleja_ticket: true, captura_aqui: false, estados: [{ codigo: 'en_proceso', nombre: 'En proceso', inicial: true, cierra: false, cancela: false }] }] })
  ordenes.obtenerOrdenes.mockResolvedValue({ ordenes: [{ id: 'o1', tipo: { codigo: 'cobranza', nombre: 'Notificación de cobranza' }, estado: { codigo: 'en_proceso', nombre: 'En proceso' }, contrato: 7285, cuenta: '40901818', agente: { id: 'a1', nombre: 'José Enrique Cota' }, observacion: null, entregada_en: null, vence: null, origen: 'collections', abierta_en: '2026-11-06T18:00:00+00:00', cerrada_en: null, datos: null }], paginacion: { pagina: 1, por_pagina: 50, total: 1 } })
  ordenes.obtenerAgentes.mockResolvedValue({
    agentes: [
      { id: 'a1', nombre: 'José Enrique Cota', usuario_id: 'u1', usuario: 'jcota', usa_app: true, ultimo_acceso: '2026-11-08T13:58:00+00:00', usuario_comercial: 692, tipos: ['cobranza'], gerencias: [], sectores: [], activo: true },
      { id: 'a2', nombre: 'Ana Karen Ojeda', usuario_id: 'u2', usuario: 'akojeda', usa_app: true, ultimo_acceso: null, usuario_comercial: null, tipos: ['cobranza'], gerencias: [], sectores: [], activo: true },
      { id: 'a3', nombre: 'Jorge Medina Ruiz', usuario_id: null, usuario: null, usa_app: false, ultimo_acceso: null, usuario_comercial: null, tipos: [], gerencias: [], sectores: [], activo: true },
    ],
    puede_administrar: true,
  })
  ordenes.obtenerUsuariosAgente.mockResolvedValue({ usuarios: [{ usuario: 'akojeda', nombre: 'Ana Karen Ojeda', agente: null, agente_id: null }] })
  ordenes.obtenerPuente.mockResolvedValue({ tickets_activos: false, conteos: [{ operacion: 'ticket.create', estado: 'pending', n: 2, ultima: '2026-11-06T18:00:00+00:00' }], pendientes: [{ id: 'e1', operacion: 'ticket.create', entidad: 'work_order', entidad_id: 'o1', estado: 'pending', intentos: 0, error: null, disponible_en: null, actualizada: '2026-11-06T18:00:00+00:00' }] })
})

afterEach(() => {
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

// XEL1-826: costos de ejecución y cobranza, con la forma de CollectionsController::notice()
const cerrada = { ...notificacion, estado: 'Recibida', estado_codigo: 'recibida', entregada: '2026-11-07T18:00:00+00:00', cerrada: '2026-11-07T18:00:00+00:00' }
const calculo: CalculoCostos = { base: 1226.49, uma: 113.14, porcentaje: 24.53, minimo: 339.42, maximo: 28285, regla: 'minimo', monto: 339.42 }
const resultados = catalogos.resultados as Opcion<ResultadoNotificacion>[]
const ficha = (x: Record<string, unknown>) => ({ ...cerrada, historial: [{ accion: 'costos', usuario: 'Adilen', antes: null, despues: { monto: 339.42 }, fecha: '2026-12-15T18:00:00+00:00' }], puede_operar: true, puede_facturar: true, costos: null, costos_calculo: calculo, costos_motivo: null, puede_generar_costos: true, costos_al_capturar: false, ...x })
const costosFacturados = { estado: 'facturada', monto: 339.42, base: 1226.49, uma: 113.14, regla: 'minimo', origen: 'atencion', factura: 'IN2612-300501', factura_url: 'https://comercial.test/compta/facture/card.php?facid=501', factura_abandonada: false, fecha: '2026-12-15T18:00:00+00:00', por: 'Adilen', error: null, intentos: 1 }

describe('costos de ejecución y cobranza (XEL1-826)', () => {
  const panel = () => h(FichaNotificacion, { abierto: true, id: 'n1', resultados })

  it.each([
    ['sin generar, con el botón', ficha({}), ['Costos de ejecución y cobranza', 'Sin generar', 'Monto a generar', '$339.42', 'el mínimo: 3 UMA de $113.14', 'Generar costos', 'Costos de cobranza generados · $339.42']],
    ['facturada, con su folio', ficha({ costos: costosFacturados, costos_calculo: null, puede_generar_costos: false }), ['Facturada', 'IN2612-300501', 'Monto con IVA', 'Adilen']],
    ['con error del puente', ficha({ costos: { ...costosFacturados, estado: 'error', factura: null, error: 'Aquasoft Comercial respondió 401' }, costos_calculo: null, puede_generar_costos: false }), ['Con error', 'Avisa a Sistemas', 'respondió 401']],
    ['sin poder generarlos', ficha({ costos_motivo: 'no tiene adeudo registrado al notificar.', puede_generar_costos: false, costos_calculo: null }), ['No se pueden generar: no tiene adeudo registrado al notificar.']],
  ] as const)('la ficha %s', async (_nombre, respuesta, textos) => {
    cartera.obtenerNotificacion.mockResolvedValue(respuesta)

    const w = montar({ render: panel })

    await flushPromises()
    await flushPromises()

    const texto = document.body.textContent ?? ''
    for (const t of textos)
      expect(texto).toContain(t)
    expect(texto).not.toMatch(/\bcartera\.[a-z]+\.[a-zA-Z]+/)
    expect(avisos.filter(a => a.includes('[Vue warn]'))).toEqual([])
    w.unmount()
  })

  it('quien no tiene el permiso no ve la sección si no hay costos', async () => {
    cartera.obtenerNotificacion.mockResolvedValue(ficha({ puede_facturar: false, puede_generar_costos: false }))

    const w = montar({ render: panel })

    await flushPromises()
    await flushPromises()
    expect(document.body.textContent).not.toContain('Costos de ejecución y cobranza')
    w.unmount()
  })

  it('el diálogo de captura ofrece la casilla sin marcar y con el cálculo', async () => {
    const w = montar({ render: () => h(DialogoResultado, { abierto: true, titulo: 'Capturar resultado', resultados, ofrecerCostos: true, calculo }) })

    await flushPromises()

    const texto = document.body.textContent ?? ''
    const casilla = [...document.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')]

    expect(texto).toContain('Generar costos de ejecución y cobranza')
    expect(texto).toContain('Factura S-55 por $339.42 con IVA (el mínimo: 3 UMA de $113.14)')
    expect(casilla).toHaveLength(1)
    expect(casilla[0].checked).toBe(false)
    expect(avisos.filter(a => a.includes('[Vue warn]'))).toEqual([])
    w.unmount()
  })

  it('la lista muestra la columna y el filtro de costos a quien los genera', async () => {
    cartera.obtenerNotificaciones.mockResolvedValue({ notificaciones: [{ ...cerrada, costos: costosFacturados }], paginacion: { pagina: 1, por_pagina: 50, total: 1 }, puede_operar: true, puede_facturar: true })

    const w = montar(Notificaciones)

    await flushPromises()
    await flushPromises()

    const texto = document.body.textContent ?? ''

    expect(texto).toContain('Facturada')
    expect(texto).toContain('IN2612-300501')
    expect(texto).toContain('Costos')
    expect(avisos.filter(a => a.includes('[Vue warn]'))).toEqual([])
    w.unmount()
  })

  it('el buscador de la lista acepta cuenta, referencia o titular y avisa si el nombre trae demasiados (XEL1-827)', async () => {
    cartera.obtenerNotificaciones.mockResolvedValue({ notificaciones: [cerrada], paginacion: { pagina: 1, por_pagina: 50, total: 1 }, puede_operar: true, busqueda_amplia: true })

    const w = montar(Notificaciones)

    await flushPromises()
    await flushPromises()

    const texto = document.body.textContent ?? ''

    expect(texto).toContain('Cuenta, referencia o titular')
    expect(texto).toContain('escribe el nombre más completo')
    expect(avisos.filter(a => a.includes('[Vue warn]'))).toEqual([])
    w.unmount()
  })

  it('configuración muestra la UMA con centavos', async () => {
    cartera.obtenerConfiguracion.mockResolvedValue({ valores: { vigencia_dias: 90, capacidad_lote: 45, seguimiento_dias: 15, uma_diaria: 113.14 }, limites: { vigencia_dias: { min: 1, max: 365 }, capacidad_lote: { min: 1, max: 500 }, seguimiento_dias: { min: 1, max: 180 }, uma_diaria: { min: 1, max: 10000 } }, puede_editar: true })

    const w = montar(Configuracion)

    await flushPromises()
    await flushPromises()
    expect(document.body.textContent).toContain('Valor diario de la UMA')
    expect(document.querySelector<HTMLInputElement>('input[step="0.01"]')?.value).toBe('113.14')
    w.unmount()
  })
})

describe('pantallas de cartera y del núcleo', () => {
  it.each([
    ['Notificar', Notificar, ['Notificar', 'Se pueden notificar', '378', 'Adeudo al', '7 con convenio al corriente y 3 que ya pagaron']],
    ['Lotes', Lotes, ['LT2611-001', 'José Enrique Cota', 'Listo']],
    ['Lote', Lote, ['LT2611-001', 'NC2611-00038', '40901818', 'En fila', 'Descargar PDF']],
    ['Notificaciones', Notificaciones, ['NC2611-00038', 'LT2611-001', 'En proceso']],
    ['Configuracion', Configuracion, ['Configuración de cartera', 'Vigencia de la notificación', 'Días sin pago para pasar a seguimiento']],
    ['Seguimiento', Seguimiento, ['Seguimiento', 'Entregadas hace 15 días', 'NC2610-00012', '$1,480.10', 'Notificado $1,226.49', 'Sin pago']],
    ['Ordenes', Ordenes, ['Órdenes de trabajo', 'Notificación de cobranza', '40901818']],
    ['Agentes', Agentes, ['Agentes de campo', 'José Enrique Cota', 'jcota', 'Notificación de cobranza', 'Activa · ', 'Falta su primer ingreso', 'Sin usuario', 'Activo']],
    ['Pestaña de cobranza en Soporte', { render: () => h(PestanaCobranzaContrato, { activa: true }) }, ['NC2611-00038', 'Recibida', 'Entregada', '$726.49', 'vigente', 'Notificación y acta']],
    ['Evidencia de la notificación', { render: () => h(EvidenciaNotificacion, { aviso: 'n1' }) }, ['Evidencia', 'Acta firmada', 'Fachada', 'Subir']],
    ['Puente', Puente, ['Puente con Aquasoft Comercial', 'Crear ticket', 'Pendiente', 'Tickets apagados', '6 nov 11:00']],
  ] as const)('%s se monta con datos reales, sin avisos ni claves sin traducir', async (_nombre, vista, textos) => {
    const w = montar(vista as Component)

    await flushPromises()
    await flushPromises()

    const texto = document.body.textContent ?? ''
    for (const t of textos)
      expect(texto).toContain(t)
    expect(texto).not.toMatch(/\b(cartera|ordenes)\.[a-z]+\.[a-zA-Z]+/)
    expect(avisos.filter(a => a.includes('[Vue warn]'))).toEqual([])
    w.unmount()
  })
})
