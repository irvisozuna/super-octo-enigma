<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useFichaNotificacion } from '../composables/useNotificaciones'
import type { EstadoNotificacion, EventoHistorial, Opcion, ResultadoNotificacion } from '../types/cartera'
import { COLOR_COSTOS, COLOR_NOTIFICACION, COLOR_TICKET, textoCalculoCostos } from '../utils/cartera'
import DialogoResultado from './DialogoResultado.vue'
import CapturaCampo from './CapturaCampo.vue'
import EvidenciaNotificacion from './EvidenciaNotificacion.vue'
import { useNotificacion } from '@/composables/useNotificacion'
import { fecha, fechaHoraCorta, fechaIso, moneda } from '@/utils/formato'

/*
 * Ficha de una notificación en panel lateral: identidad, cifras, resultado, ticket e historial; desde aquí se captura el
 * resultado, se cancela y se reimprime la notificación con su acta. También los costos de ejecución y cobranza
 * (XEL1-826): se ofrecen al capturar y, si no se generaron, después desde aquí.
 */
const props = defineProps<{
  abierto: boolean
  id: string | null
  resultados: Opcion<ResultadoNotificacion>[]
}>()

const emit = defineEmits<{
  'update:abierto': [valor: boolean]
  'cambio': []
}>()

const { t } = useI18n()
const notificar = useNotificacion()
const f = useFichaNotificacion()
const capturando = ref(false)
const cancelando = ref(false)
const motivo = ref('')
const confirmandoCostos = ref(false)

watch(() => [props.abierto, props.id] as const, ([abierto, id]) => {
  if (abierto && id)
    f.cargar(id)
}, { immediate: true })

const n = computed(() => f.ficha.value)
const emitidaDia = computed(() => n.value?.emitida ? fechaIso(new Date(n.value.emitida)) : null)

/* Costos (XEL1-826): la sección sale si ya hay costos o si quien ve la ficha los puede generar */
const costos = computed(() => n.value?.costos ?? null)
const verCostos = computed(() => !!n.value && (!!costos.value || !!n.value.puede_facturar))

const calculoCostos = computed(() => {
  const c = costos.value
  if (c?.regla && c.base != null && c.uma != null)
    return textoCalculoCostos(t, { regla: c.regla, base: c.base, uma: c.uma })

  return n.value?.costos_calculo ? textoCalculoCostos(t, n.value.costos_calculo) : null
})

async function confirmarCostos() {
  if (await f.costos()) {
    confirmandoCostos.value = false
    notificar.exito(t('cartera.costos.generados'))
    emit('cambio')
  }
}

function textoEvento(e: EventoHistorial): string {
  const clave = `cartera.ficha.accion.${e.accion}`
  const base = t(clave) === clave ? e.accion : t(clave)
  const estado = e.despues?.estado ? ` · ${props.resultados.find(r => r.codigo === e.despues?.estado)?.nombre ?? e.despues.estado}` : ''

  // Fotos (XEL1-679): el tipo viene en el «después» al subir y en el «antes» al borrar
  const tipo = (e.despues?.tipo ?? e.antes?.tipo) as string | undefined
  const foto = tipo ? ` · ${t(`cartera.evidencia.tipos.${tipo}`)}` : ''

  // Costos (XEL1-826): el monto con IVA que se pidió facturar
  const monto = e.accion === 'costos' && typeof e.despues?.monto === 'number' ? ` · ${moneda(e.despues.monto)}` : ''

  return `${base}${e.accion === 'estado' ? estado : ''}${e.accion.includes('evidencia') ? foto : ''}${monto}`
}

function quienEvento(e: EventoHistorial): string {
  const usuario = e.usuario ?? t('cartera.ficha.sistema')

  return e.app ? t('cartera.ficha.desdeApp', { usuario }) : t('cartera.ficha.por', { usuario })
}

async function guardarResultado(datos: { resultado: ResultadoNotificacion; fecha: string; observacion: string | null; generarCostos: boolean }) {
  if (await f.capturar(datos.resultado, datos.fecha, datos.observacion, datos.generarCostos)) {
    capturando.value = false
    notificar.exito(t(datos.generarCostos ? 'cartera.costos.guardadoConCostos' : 'cartera.captura.guardado'))
    emit('cambio')
  }
}

async function confirmarCancelacion() {
  if (!motivo.value.trim())
    return
  if (await f.cancelar(motivo.value.trim())) {
    cancelando.value = false
    motivo.value = ''
    notificar.exito(t('cartera.captura.cancelada'))
    emit('cambio')
  }
}
</script>

<template>
  <AsPanelLateral
    :abierto="abierto"
    :sobrelinea="t('cartera.ficha.sobrelinea')"
    :titulo="n ? `${t('cartera.comun.cuenta')} ${n.cuenta ?? '—'}` : ''"
    :subtitulo="n ? [n.titular, n.ref].filter(Boolean).join(' · ') : undefined"
    tamano="md"
    :cargando="f.cargando.value"
    @update:abierto="(v: boolean) => emit('update:abierto', v)"
  >
    <template #acciones>
      <VBtn
        v-if="n"
        size="small"
        variant="text"
        prepend-icon="tabler-printer"
        :loading="f.accionando.value === 'documento'"
        @click="f.reimprimir()"
      >
        {{ t('cartera.ficha.reimprimir') }}
      </VBtn>
    </template>

    <template
      v-if="n"
      #subencabezado
    >
      <!-- Ubicación de la toma y, abajo, la dirección por partes del padrón (no son el mismo dato repetido) -->
      <div class="mb-2">
        <div class="as-valor">
          {{ n.domicilio[0] ?? '—' }}
        </div>
        <div
          v-for="(linea, i) in n.domicilio.slice(1)"
          :key="i"
          class="as-secundario"
        >
          {{ linea }}
        </div>
      </div>
      <div class="d-flex flex-wrap gap-1">
        <VChip
          size="small"
          label
          variant="tonal"
          :color="COLOR_NOTIFICACION[(n.estado_codigo ?? 'sin_estado') as EstadoNotificacion]"
        >
          {{ n.estado ?? '—' }}
        </VChip>
        <VChip
          size="small"
          label
          variant="tonal"
          :color="COLOR_TICKET[n.ticket.estado]"
          prepend-icon="tabler-ticket"
        >
          {{ n.ticket.estado === 'creado' ? t('cartera.ticket.creado', { id: n.ticket.id }) : t(`cartera.ticket.${n.ticket.estado}`) }}
        </VChip>
        <VChip
          v-if="n.origen === 'legado'"
          size="small"
          label
          variant="tonal"
        >
          {{ t('cartera.comun.origenLegado') }}
        </VChip>
      </div>
    </template>

    <AsEstado
      v-if="f.error.value && !n"
      tipo="error"
      :error="f.error.value"
      @reintentar="id && f.cargar(id)"
    />
    <AsEstado
      v-else-if="!n"
      tipo="cargando"
      esqueleto="tarjeta"
      :filas="3"
    />
    <template v-else>
      <VAlert
        v-if="f.errorAccion.value"
        type="error"
        variant="tonal"
        density="compact"
        class="mb-3"
        closable
        @click:close="f.errorAccion.value = null"
      >
        {{ f.errorAccion.value.mensaje }}
      </VAlert>
      <VAlert
        v-if="!n.se_captura_aqui && n.estado_codigo === 'en_proceso'"
        type="info"
        variant="tonal"
        density="compact"
        class="mb-3"
      >
        {{ t('cartera.ficha.legado') }}
      </VAlert>

      <!-- Cifras clave -->
      <div class="ficha__cifras mb-4">
        <AsIndicador
          :etiqueta="t('cartera.comun.adeudo')"
          :valor="n.adeudo"
          formato="moneda"
          :apoyo="n.meses != null ? t('cartera.ficha.mesesAdeudo', { n: n.meses }, n.meses) : undefined"
        />
        <AsIndicador
          :etiqueta="t('cartera.comun.vence')"
          :valor="fecha(n.vence)"
        />
      </div>

      <section>
        <h3 class="as-seccion">
          {{ t('cartera.ficha.sobrelinea') }}
        </h3>
        <dl class="as-datos mb-0">
          <div class="as-dato">
            <dt class="as-etiqueta">
              {{ t('cartera.comun.emitida') }}
            </dt>
            <dd class="as-valor as-num mb-0">
              {{ fechaHoraCorta(n.emitida) }}
            </dd>
          </div>
          <div class="as-dato">
            <dt class="as-etiqueta">
              {{ t('cartera.comun.notificador') }}
            </dt>
            <dd class="as-valor mb-0">
              {{ n.notificador ?? '—' }}
            </dd>
          </div>
          <div class="as-dato">
            <dt class="as-etiqueta">
              {{ t('cartera.ficha.folio') }}
            </dt>
            <dd class="as-valor as-num mb-0">
              {{ n.folio ?? '—' }}
            </dd>
          </div>
          <div class="as-dato">
            <dt class="as-etiqueta">
              {{ t('cartera.ficha.secuencia') }}
            </dt>
            <dd class="as-valor as-num mb-0">
              {{ n.secuencia ?? '—' }}
            </dd>
          </div>
          <div class="as-dato">
            <dt class="as-etiqueta">
              {{ t('cartera.ficha.entregada') }}
            </dt>
            <dd class="as-valor as-num mb-0">
              {{ fechaHoraCorta(n.entregada) }}
            </dd>
          </div>
          <div class="as-dato">
            <dt class="as-etiqueta">
              {{ t('cartera.ficha.cerrada') }}
            </dt>
            <dd class="as-valor as-num mb-0">
              {{ fechaHoraCorta(n.cerrada) }}
            </dd>
          </div>
        </dl>
        <div
          v-if="n.observacion"
          class="mt-3"
        >
          <div class="as-etiqueta">
            {{ t('cartera.ficha.observacion') }}
          </div>
          <div class="as-valor">
            {{ n.observacion }}
          </div>
        </div>
      </section>

      <section v-if="verCostos">
        <h3 class="as-seccion">
          {{ t('cartera.costos.titulo') }}
        </h3>
        <dl class="as-datos mb-0">
          <div class="as-dato">
            <dt class="as-etiqueta">
              {{ t('cartera.costos.estadoEtiqueta') }}
            </dt>
            <dd class="as-valor mb-0">
              <VChip
                v-if="costos"
                size="small"
                label
                variant="tonal"
                :color="COLOR_COSTOS[costos.estado]"
              >
                {{ t(`cartera.costos.estado.${costos.estado}`) }}
              </VChip>
              <span v-else>{{ t('cartera.costos.sinGenerar') }}</span>
            </dd>
          </div>
          <div
            v-if="costos || n.costos_calculo"
            class="as-dato"
          >
            <dt class="as-etiqueta">
              {{ costos ? t('cartera.costos.monto') : t('cartera.costos.montoAGenerar') }}
            </dt>
            <dd class="as-valor as-num mb-0">
              {{ moneda(costos?.monto ?? n.costos_calculo?.monto) }}
              <div
                v-if="calculoCostos"
                class="as-secundario"
              >
                {{ calculoCostos }}
              </div>
            </dd>
          </div>
          <div
            v-if="costos"
            class="as-dato"
          >
            <dt class="as-etiqueta">
              {{ t('cartera.costos.factura') }}
            </dt>
            <dd class="as-valor as-num mb-0">
              <a
                v-if="costos.factura && costos.factura_url"
                :href="costos.factura_url"
                target="_blank"
                rel="noopener noreferrer"
              >{{ costos.factura }}</a>
              <span v-else>{{ costos.factura ?? t('cartera.costos.facturaPendiente') }}</span>
              <div
                v-if="costos.factura_abandonada"
                class="as-secundario"
              >
                {{ t('cartera.costos.abandonada') }}
              </div>
            </dd>
          </div>
          <div
            v-if="costos"
            class="as-dato"
          >
            <dt class="as-etiqueta">
              {{ t('cartera.costos.generada') }}
            </dt>
            <dd class="as-valor mb-0">
              <span class="as-num">{{ fechaHoraCorta(costos.fecha) }}</span>
              <span class="as-secundario"> · {{ costos.origen === 'legado' ? t('cartera.costos.delModuloViejo') : (costos.por ?? t('cartera.ficha.sistema')) }}</span>
            </dd>
          </div>
        </dl>
        <VAlert
          v-if="costos?.estado === 'error'"
          type="error"
          variant="tonal"
          density="compact"
          class="mt-3"
        >
          {{ t('cartera.costos.errorAyuda') }}
          <div
            v-if="costos.error"
            class="as-secundario mt-1"
          >
            {{ costos.error }}
          </div>
        </VAlert>
        <div
          v-else-if="!costos && n.puede_facturar && n.costos_motivo && n.estado_codigo !== 'en_proceso'"
          class="as-secundario mt-2"
        >
          {{ t('cartera.costos.noSePuede', { motivo: n.costos_motivo }) }}
        </div>
        <div
          v-if="n.puede_generar_costos"
          class="d-flex justify-end mt-3"
        >
          <VBtn
            variant="tonal"
            color="primary"
            prepend-icon="tabler-receipt"
            @click="confirmandoCostos = true"
          >
            {{ t('cartera.costos.generar') }}
          </VBtn>
        </div>
      </section>

      <CapturaCampo
        :captura="n.captura_campo"
        :toma="n.toma"
        :umbral="n.umbral_lejos_m"
      />

      <EvidenciaNotificacion :aviso="n.id" />

      <section>
        <h3 class="as-seccion">
          {{ t('cartera.ficha.historial') }}
        </h3>
        <VTimeline
          density="compact"
          side="end"
          truncate-line="both"
        >
          <VTimelineItem
            v-for="(e, i) in n.historial"
            :key="i"
            size="x-small"
            dot-color="primary"
          >
            <div class="as-valor">
              {{ textoEvento(e) }}
            </div>
            <div class="as-secundario as-num">
              {{ fechaHoraCorta(e.fecha) }} · {{ quienEvento(e) }}
            </div>
            <div
              v-if="e.despues?.observacion"
              class="as-secundario"
            >
              {{ e.despues.observacion }}
            </div>
          </VTimelineItem>
        </VTimeline>
      </section>
    </template>

    <template
      v-if="f.capturable.value"
      #pie
    >
      <div class="d-flex flex-wrap gap-2 justify-end w-100">
        <VBtn
          variant="text"
          color="error"
          @click="cancelando = true"
        >
          {{ t('cartera.captura.cancelar') }}
        </VBtn>
        <VBtn
          color="primary"
          prepend-icon="tabler-clipboard-check"
          @click="capturando = true"
        >
          {{ t('cartera.captura.titulo') }}
        </VBtn>
      </div>
    </template>
  </AsPanelLateral>

  <DialogoResultado
    v-model:abierto="capturando"
    :titulo="t('cartera.captura.titulo')"
    :resultados="resultados"
    :cargando="f.accionando.value === 'resultado'"
    :minimo="emitidaDia"
    :ofrecer-costos="!!n?.costos_al_capturar"
    :calculo="n?.costos_calculo ?? null"
    @confirmar="guardarResultado"
  >
    <VAlert
      v-if="f.errorAccion.value && capturando"
      type="error"
      variant="tonal"
      density="compact"
      class="mt-3"
    >
      {{ f.errorAccion.value.mensaje }}
    </VAlert>
  </DialogoResultado>

  <AsDialogo
    v-model:abierto="confirmandoCostos"
    :titulo="t('cartera.costos.confirmarTitulo', { ref: n?.ref ?? '' })"
    tamano="sm"
    variante="confirmar"
    :cargando="f.accionando.value === 'costos'"
    :texto-confirmar="t('cartera.costos.generar')"
    :texto-cancelar="t('cartera.captura.volver')"
    @confirmar="confirmarCostos"
  >
    <p class="mb-2">
      {{ t('cartera.costos.confirmarTexto', { monto: moneda(n?.costos_calculo?.monto) }) }}
    </p>
    <p
      v-if="calculoCostos"
      class="as-secundario mb-0"
    >
      {{ calculoCostos }}
    </p>
    <VAlert
      v-if="f.errorAccion.value && confirmandoCostos"
      type="error"
      variant="tonal"
      density="compact"
      class="mt-3"
    >
      {{ f.errorAccion.value.mensaje }}
    </VAlert>
  </AsDialogo>

  <AsDialogo
    v-model:abierto="cancelando"
    :titulo="t('cartera.captura.cancelarTitulo', { ref: n?.ref ?? '' })"
    tamano="sm"
    variante="confirmar"
    color-confirmar="error"
    :cargando="f.accionando.value === 'cancelar'"
    :texto-confirmar="t('cartera.captura.confirmarCancelar')"
    :texto-cancelar="t('cartera.captura.volver')"
    :desactivar-confirmar="!motivo.trim()"
    @confirmar="confirmarCancelacion"
  >
    <VTextarea
      v-model="motivo"
      :label="t('cartera.captura.motivo')"
      :hint="t('cartera.captura.motivoAyuda')"
      persistent-hint
      rows="2"
      auto-grow
      maxlength="1000"
    />
  </AsDialogo>
</template>

<style scoped>
/* Cada sección de la ficha (datos, captura en campo, evidencia, historial) separada de la anterior */
section + section {
  margin-block-start: var(--as-sp-6);
}

/* Dos cifras: con tres, un adeudo de seis dígitos o la fecha completa no cabían en el panel (XEL1-678) */
.ficha__cifras {
  display: grid;
  gap: var(--as-sp-3);
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
</style>
