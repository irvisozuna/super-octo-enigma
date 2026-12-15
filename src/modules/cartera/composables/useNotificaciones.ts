import { computed, reactive, ref } from 'vue'
import { cancelarNotificacion, capturarEnBloque, capturarResultado, descargarDocumentoNotificacion, generarCostos, generarCostosEnBloque, obtenerNotificacion, obtenerNotificaciones } from '../services/carteraApi'
import type { EstadoNotificacion, FichaNotificacion, FiltrosNotificaciones, Notificacion, Paginacion, RespuestaCapturaBloque, RespuestaCostosBloque, ResultadoNotificacion } from '../types/cartera'
import { admiteCostos, descargarArchivo, esCapturable, filtrosNotificacionesIniciales, parametrosNotificaciones } from '../utils/cartera'
import { normalizarError } from '@/services/errores'
import type { ErrorReporte } from '@/services/errores'

/**
 * Lista de notificaciones con filtros, paginada en el servidor, y la selección para capturar en bloque. Quien tiene
 * «Generar costos de cobranza» también marca las cerradas sin costos, para generarlos en bloque (XEL1-826).
 */
export function useNotificaciones(porPagina = 50) {
  const filtros = reactive<FiltrosNotificaciones>(filtrosNotificacionesIniciales())
  const filas = ref<Notificacion[]>([])
  const paginacion = ref<Paginacion>({ pagina: 1, por_pagina: porPagina, total: 0 })
  const puedeOperar = ref(false)
  const puedeFacturar = ref(false)
  const busquedaAmplia = ref(false)
  const conteos = ref<Partial<Record<EstadoNotificacion, number>>>({})
  const cargando = ref(false)
  const error = ref<ErrorReporte | null>(null)
  const seleccion = ref<Set<string>>(new Set())
  let controlador: AbortController | null = null

  const capturables = computed(() => filas.value.filter(esCapturable))
  const marcable = (f: Notificacion) => (puedeOperar.value && esCapturable(f)) || (puedeFacturar.value && admiteCostos(f))
  const marcables = computed(() => filas.value.filter(marcable))

  /** De lo marcado: lo que se captura y lo que admite costos. */
  const marcadas = computed(() => filas.value.filter(f => seleccion.value.has(f.id)))
  const paraCapturar = computed(() => marcadas.value.filter(esCapturable).map(f => f.id))
  const paraCostos = computed(() => marcadas.value.filter(admiteCostos).map(f => f.id))
  const activos = computed(() => Object.entries(filtros).filter(([, v]) => v !== null && v !== '').length)

  async function cargar(pagina = 1) {
    controlador?.abort()
    controlador = new AbortController()
    cargando.value = true
    try {
      const r = await obtenerNotificaciones(parametrosNotificaciones(filtros, pagina, porPagina), { signal: controlador.signal })

      filas.value = r.notificaciones
      paginacion.value = r.paginacion
      puedeOperar.value = r.puede_operar
      puedeFacturar.value = r.puede_facturar ?? false
      busquedaAmplia.value = r.busqueda_amplia ?? false
      conteos.value = r.conteos ?? {}
      error.value = null

      // La selección solo conserva lo que sigue a la vista y se puede marcar
      const visibles = new Set(marcables.value.map(f => f.id))

      seleccion.value = new Set([...seleccion.value].filter(id => visibles.has(id)))
    }
    catch (e) {
      if ((e as { name?: string }).name === 'AbortError')
        return
      error.value = normalizarError(e)
    }
    finally {
      cargando.value = false
    }
  }

  function aplicar(parcial: Partial<FiltrosNotificaciones>) {
    Object.assign(filtros, parcial)

    return cargar(1)
  }

  function limpiar() {
    return aplicar(filtrosNotificacionesIniciales())
  }

  function alternar(id: string) {
    const s = new Set(seleccion.value)

    s.has(id) ? s.delete(id) : s.add(id)
    seleccion.value = s
  }

  function marcarTodas(todas: boolean) {
    seleccion.value = todas ? new Set(marcables.value.map(f => f.id)) : new Set()
  }

  function detener() {
    controlador?.abort()
  }

  return { filtros, filas, paginacion, puedeOperar, puedeFacturar, busquedaAmplia, conteos, cargando, error, seleccion, capturables, marcable, marcables, paraCapturar, paraCostos, activos, cargar, aplicar, limpiar, alternar, marcarTodas, detener }
}

/** Costos de ejecución y cobranza para varias notificaciones cerradas; devuelve cuántas y cuáles no (XEL1-826). */
export function useCostosBloque() {
  const enviando = ref(false)
  const error = ref<ErrorReporte | null>(null)

  async function generar(ids: string[]): Promise<RespuestaCostosBloque | null> {
    enviando.value = true
    error.value = null
    try {
      return await generarCostosEnBloque(ids)
    }
    catch (e) {
      error.value = normalizarError(e)

      return null
    }
    finally {
      enviando.value = false
    }
  }

  return { enviando, error, generar }
}

/** Captura del mismo resultado para varias notificaciones; devuelve cuántas y cuáles no se pudieron. */
export function useCapturaBloque() {
  const enviando = ref(false)
  const error = ref<ErrorReporte | null>(null)
  const resultado = ref<RespuestaCapturaBloque | null>(null)

  async function capturar(ids: string[], resultadoNotificacion: ResultadoNotificacion, fecha: string, observacion?: string | null, conCostos = false) {
    enviando.value = true
    error.value = null
    try {
      resultado.value = await capturarEnBloque(ids, resultadoNotificacion, fecha, observacion, conCostos)

      return resultado.value
    }
    catch (e) {
      error.value = normalizarError(e)

      return null
    }
    finally {
      enviando.value = false
    }
  }

  return { enviando, error, resultado, capturar }
}

/** Ficha de una notificación: datos, historial, captura de resultado, cancelación y reimpresión. */
export function useFichaNotificacion() {
  const ficha = ref<FichaNotificacion | null>(null)
  const cargando = ref(false)
  const error = ref<ErrorReporte | null>(null)
  const errorAccion = ref<ErrorReporte | null>(null)
  const accionando = ref<'resultado' | 'cancelar' | 'documento' | 'costos' | null>(null)

  const capturable = computed(() => !!ficha.value && ficha.value.puede_operar && esCapturable(ficha.value))

  async function cargar(id: string) {
    cargando.value = true
    try {
      ficha.value = await obtenerNotificacion(id)
      error.value = null
    }
    catch (e) {
      error.value = normalizarError(e)
    }
    finally {
      cargando.value = false
    }
  }

  async function accion<T>(tipo: 'resultado' | 'cancelar' | 'documento' | 'costos', fn: () => Promise<T>): Promise<T | null> {
    accionando.value = tipo
    errorAccion.value = null
    try {
      return await fn()
    }
    catch (e) {
      errorAccion.value = normalizarError(e)

      return null
    }
    finally {
      accionando.value = null
    }
  }

  async function capturar(resultado: ResultadoNotificacion, fecha: string, observacion?: string | null, conCostos = false) {
    if (!ficha.value)
      return null
    const r = await accion('resultado', () => capturarResultado(ficha.value!.id, resultado, fecha, observacion, conCostos))
    if (r)
      ficha.value = r

    return r
  }

  async function cancelar(motivo: string) {
    if (!ficha.value)
      return null
    const r = await accion('cancelar', () => cancelarNotificacion(ficha.value!.id, motivo))
    if (r)
      ficha.value = r

    return r
  }

  /** Costos de ejecución y cobranza de la notificación ya cerrada (XEL1-826). */
  async function costos() {
    if (!ficha.value)
      return null
    const r = await accion('costos', () => generarCostos(ficha.value!.id))
    if (r)
      ficha.value = r

    return r
  }

  async function reimprimir() {
    if (!ficha.value)
      return
    const blob = await accion('documento', () => descargarDocumentoNotificacion(ficha.value!.id))
    if (blob)
      descargarArchivo(blob, `${ficha.value.ref}.pdf`)
  }

  return { ficha, cargando, error, errorAccion, accionando, capturable, cargar, capturar, cancelar, costos, reimprimir }
}
