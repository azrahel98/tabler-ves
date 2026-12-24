<script setup lang="ts">
/**
 * Detalle de un vínculo laboral en un popover de Preline (hs-tooltip con
 * disparador por clic). Se instancia por fila desde Vue para que funcione con
 * filtros, orden y paginación.
 */
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import HSTooltip from 'preline/plugins/tooltip-non-auto'
import Badge from '@/components/ui/badge/Badge.vue'
import { ensurePrelineCollections, safeDestroyPreline } from '@/lib/preline'
import {
  getVinculoStatusType,
  getTipoEventoLabel,
  getEstadoVigencia,
  getEstadoVigenciaLabel,
  type PersonalVinculo,
  type EventoVinculoDetalle,
} from '@/services/personal'
import { formatDate } from '@/utils/date'
import {
  IconBriefcase,
  IconInfoCircle,
  IconDotsVertical,
  IconNotes,
  IconBuildingSkyscraper,
  IconCalendar,
  IconCalendarPlus,
  IconFileText,
  IconFileCheck,
  IconFileCertificate,
  IconFileX,
  IconTrash,
  IconFileCode,
  IconId,
  IconShieldCheck,
  IconExternalLink,
} from '@tabler/icons-vue'

const props = withDefaults(defineProps<{ vinculo: PersonalVinculo; modo?: 'info' | 'eventos' | 'acciones' }>(), { modo: 'info' })

const emit = defineEmits<{
  (e: 'registrarRenuncia', vinculo: PersonalVinculo): void
  (e: 'agregarDocSalida', vinculo: PersonalVinculo): void
  (e: 'eliminarVinculo', vinculo: PersonalVinculo): void
  (e: 'verDocumento', payload: { tipo: 'ingreso' | 'salida' | 'evento'; vinculo: PersonalVinculo; evento?: EventoVinculoDetalle; doc?: 'inicio' | 'salida' }): void
  (e: 'verEventos', vinculo: PersonalVinculo): void
  (e: 'crearEvento', vinculo: PersonalVinculo): void
}>()

const root = ref<HTMLElement | null>(null)
let instance: HSTooltip | null = null

onMounted(() => {
  if (root.value) {
    ensurePrelineCollections()
    instance = new HSTooltip(root.value)
  }
})

onBeforeUnmount(() => {
  safeDestroyPreline(instance)
  instance = null
})

// Cierra el popover antes de abrir un modal/drawer desde una acción interna.
const run = (fn: () => void) => {
  instance?.hide()
  fn()
}

const v = computed(() => props.vinculo)
const status = computed(() => getVinculoStatusType(v.value))
const badgeVariant = computed(() =>
  status.value === 'success' ? 'success' : status.value === 'warning' ? 'warning' : 'secondary',
)
const estadoLabel = computed(() =>
  status.value === 'success' ? 'Vigente' : status.value === 'warning' ? 'Sin doc. salida' : 'Concluido',
)
const docIngreso = computed(() => [v.value.doc_ingreso, v.value.numero_doc_ingreso].filter(Boolean).join(' N° '))
const docSalida = computed(() => [v.value.doc_salida, v.value.numero_doc_salida].filter(Boolean).join(' N° '))
const referencias = computed(() => [v.value.descrip_ingreso, v.value.descrip_salida].filter(Boolean).join(' · '))
// Un vínculo vigente puede cesarse; uno ya concluido pero sin documento de
// salida (estado ámbar) solo necesita que se adjunte ese documento.
const puedeRenunciar = computed(() => status.value === 'success')
const faltaDocSalida = computed(() => status.value === 'warning')
</script>

<template>
  <div ref="root" class="hs-tooltip [--trigger:click] [--placement:bottom-end] --prevent-on-load-init inline-block" @click.stop>
    <button type="button"
      class="hs-tooltip-toggle size-7 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition cursor-pointer inline-flex items-center justify-center focus:outline-hidden focus-visible:ring-2 focus-visible:ring-primary"
      aria-haspopup="dialog" :aria-label="modo === 'info' ? 'Ver información del vínculo' : modo === 'eventos' ? 'Ver eventos del vínculo' : 'Acciones del vínculo'"
      :title="modo === 'info' ? 'Información' : modo === 'eventos' ? 'Eventos' : 'Acciones'">
      <IconInfoCircle v-if="modo === 'info'" class="size-3.5" />
      <span v-else-if="modo === 'eventos'" class="relative inline-flex">
        <IconFileCode class="size-3.5" />
        <span class="absolute -top-1.5 -right-2 min-w-3.5 h-3.5 px-0.5 rounded-full bg-sky-500 text-white text-nano font-bold flex items-center justify-center">{{ v.eventos?.length || 0 }}</span>
      </span>
      <IconDotsVertical v-else class="size-3.5" />
    </button>

    <!-- Popover de información: solo muestra los datos que existen -->
    <div v-if="modo === 'info'"
      @mousedown.prevent
      class="hs-tooltip-content hs-tooltip-shown:opacity-100 hs-tooltip-shown:visible hidden invisible opacity-0 transition-opacity z-50 w-[min(20rem,calc(100vw-2rem))] text-meta"
      role="dialog" aria-label="Información del vínculo laboral">
      <div class="bg-card border border-border rounded-2xl shadow-xl overflow-hidden text-left">
        <div class="px-3 py-2 flex items-center justify-between gap-2">
          <div class="min-w-0">
            <h4 class="font-semibold text-foreground text-micro leading-snug truncate" :title="v.cargo || ''">
              {{ v.cargo || 'Vínculo laboral' }}
            </h4>
            <p v-if="v.codigo" class="text-muted-foreground font-mono text-nano">Plaza AIRHSP: {{ v.codigo }}</p>
          </div>
          <Badge :variant="badgeVariant" size="xs" class="shrink-0 rounded-full">{{ estadoLabel }}</Badge>
        </div>

        <div class="px-3 py-2 border-t border-border space-y-1.5 text-micro max-h-72 overflow-y-auto">
          <div v-if="v.area" class="flex items-start gap-3" title="Área">
            <IconBuildingSkyscraper class="size-3.5 text-muted-foreground shrink-0 mt-0.5" />
            <span class="text-foreground wrap-break-word min-w-0">{{ v.area }}</span>
          </div>
          <div v-if="v.regimen" class="flex items-center gap-3" title="Régimen">
            <IconFileCertificate class="size-3.5 text-muted-foreground shrink-0" />
            <span class="text-foreground">{{ v.regimen }}</span>
          </div>
          <div v-if="v.fecha_ingreso" class="flex items-center gap-3" title="Periodo del vínculo">
            <IconCalendar class="size-3.5 text-muted-foreground shrink-0" />
            <span class="text-foreground font-mono">
              {{ formatDate(v.fecha_ingreso) }}
              <span class="text-muted-foreground">→</span>
              <span :class="v.fecha_salida ? '' : 'text-emerald-600 dark:text-emerald-400 font-sans font-medium'">
                {{ v.fecha_salida ? formatDate(v.fecha_salida) : 'Vigente' }}
              </span>
            </span>
          </div>
          <div v-if="docIngreso" class="flex items-center gap-3" title="Documento de ingreso">
            <IconFileText class="size-3.5 text-muted-foreground shrink-0" />
            <button type="button" class="text-primary hover:underline inline-flex items-center gap-1 min-w-0 cursor-pointer"
              @click="run(() => emit('verDocumento', { tipo: 'ingreso', vinculo: v }))">
              <span class="truncate">{{ docIngreso }}</span>
              <IconExternalLink class="size-3 shrink-0 opacity-70" />
            </button>
          </div>
          <div v-if="docSalida" class="flex items-center gap-3" title="Documento de salida">
            <IconFileCheck class="size-3.5 text-muted-foreground shrink-0" />
            <button type="button"
              class="text-amber-600 dark:text-amber-400 hover:underline inline-flex items-center gap-1 min-w-0 cursor-pointer"
              @click="run(() => emit('verDocumento', { tipo: 'salida', vinculo: v }))">
              <span class="truncate">{{ docSalida }}</span>
              <IconExternalLink class="size-3 shrink-0 opacity-70" />
            </button>
          </div>
          <div v-if="v.grupo_ocupacional" class="flex items-center gap-3" title="Grupo ocupacional">
            <IconBriefcase class="size-3.5 text-muted-foreground shrink-0" />
            <span class="text-foreground capitalize">{{ v.grupo_ocupacional }}</span>
          </div>
          <div v-if="v.cargo_estructural" class="flex items-start gap-3" title="Cargo estructural">
            <IconId class="size-3.5 text-muted-foreground shrink-0 mt-0.5" />
            <span class="text-foreground wrap-break-word min-w-0">{{ v.cargo_estructural }}</span>
          </div>
          <div v-if="v.sindicato" class="flex items-center gap-3" title="Afiliación sindical">
            <IconShieldCheck class="size-3.5 text-muted-foreground shrink-0" />
            <span class="text-foreground">{{ v.sindicato }}</span>
          </div>
          <div v-if="referencias" class="flex items-start gap-3" title="Referencias">
            <IconNotes class="size-3.5 text-muted-foreground shrink-0 mt-0.5" />
            <span class="text-muted-foreground wrap-break-word min-w-0">{{ referencias }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Popover de eventos -->
    <div v-else-if="modo === 'eventos'"
      @mousedown.prevent
      class="hs-tooltip-content hs-tooltip-shown:opacity-100 hs-tooltip-shown:visible hidden invisible opacity-0 transition-opacity z-50 w-[min(24rem,calc(100vw-2rem))] text-meta"
      role="dialog" aria-label="Eventos del vínculo laboral">
      <div class="bg-card border border-border rounded-2xl shadow-xl overflow-hidden text-left">
        <div class="px-4 py-3 flex items-center justify-between gap-2 border-b border-border">
          <div class="min-w-0">
            <p class="font-semibold text-foreground text-meta">Eventos laborales ({{ v.eventos?.length || 0 }})</p>
            <p class="text-muted-foreground truncate" :title="v.cargo || ''">{{ v.cargo || 'Vínculo laboral' }}</p>
          </div>
          <button type="button"
            class="text-micro text-primary hover:underline font-medium inline-flex items-center gap-1 cursor-pointer shrink-0"
            @click="run(() => emit('verEventos', v))">
            Gestionar <IconExternalLink class="size-3 opacity-70" />
          </button>
        </div>
        <div class="p-3 max-h-80 overflow-y-auto">
          <ul class="space-y-1.5">
            <li v-for="ev in v.eventos" :key="ev.id"
              class="p-2 rounded-lg bg-muted/50 border border-border/50 text-micro space-y-1">
              <div class="flex flex-wrap items-center gap-1.5">
                <Badge variant="outline" size="xs" class="font-semibold uppercase text-micro">
                  {{ getTipoEventoLabel(ev.tipo_evento) }}
                </Badge>
                <span class="text-micro font-medium text-muted-foreground">
                  {{ getEstadoVigenciaLabel(getEstadoVigencia(ev)) }}
                </span>
              </div>
              <p v-if="ev.fecha_desde" class="text-muted-foreground text-micro">
                {{ ev.fecha_hasta ? `${formatDate(ev.fecha_desde)} - ${formatDate(ev.fecha_hasta)}` : `desde ${formatDate(ev.fecha_desde)}` }}
              </p>
              <p v-if="ev.nueva_area" class="text-foreground truncate" :title="ev.nueva_area">Área: {{ ev.nueva_area }}</p>
              <p v-if="ev.nuevo_cargo" class="text-foreground truncate" :title="ev.nuevo_cargo">Cargo: {{ ev.nuevo_cargo }}</p>
              <div class="flex flex-wrap items-center gap-3">
                <button v-if="ev.tipo_doc_inicio || ev.numero_doc_inicio" type="button"
                  class="text-primary hover:underline font-medium cursor-pointer"
                  @click="run(() => emit('verDocumento', { tipo: 'evento', vinculo: v, evento: ev }))">
                  {{ [ev.tipo_doc_inicio, ev.numero_doc_inicio].filter(Boolean).join(' N° ') }}
                </button>
                <button v-if="ev.doc_salida_id || ev.numero_doc_salida" type="button"
                  class="text-primary hover:underline font-medium cursor-pointer"
                  @click="run(() => emit('verDocumento', { tipo: 'evento', vinculo: v, evento: ev, doc: 'salida' }))">
                  Doc. cierre
                </button>
              </div>
            </li>
          </ul>
        </div>
      </div>
    </div>

    <!-- Popover de acciones -->
    <div v-else
      @mousedown.prevent
      class="hs-tooltip-content hs-tooltip-shown:opacity-100 hs-tooltip-shown:visible hidden invisible opacity-0 transition-opacity z-50 w-44 text-meta"
      role="menu" aria-label="Acciones del vínculo laboral">
      <div class="bg-card border border-border rounded-lg shadow-lg overflow-hidden text-left p-1">
          <button type="button" role="menuitem"
            class="w-full flex items-center gap-2 px-2 py-1 rounded-md text-foreground hover:bg-muted transition cursor-pointer text-left"
            @click="run(() => emit('crearEvento', v))">
            <IconCalendarPlus class="size-3.5 text-muted-foreground" />
            Agregar evento
          </button>
          <button v-if="puedeRenunciar" type="button" role="menuitem"
            class="w-full flex items-center gap-2 px-2 py-1 rounded-md text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer text-left"
            @click="run(() => emit('registrarRenuncia', v))">
            <IconFileX class="size-3.5" />
            Registrar renuncia
          </button>
          <button v-if="faltaDocSalida" type="button" role="menuitem"
            class="w-full flex items-center gap-2 px-2 py-1 rounded-md text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 transition cursor-pointer text-left"
            @click="run(() => emit('agregarDocSalida', v))">
            <IconFileCheck class="size-3.5" />
            Agregar doc. de salida
          </button>
          <div class="my-1 border-t border-border" role="separator"></div>
          <button type="button" role="menuitem"
            class="w-full flex items-center gap-2 px-2 py-1 rounded-md text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer text-left"
            @click="run(() => emit('eliminarVinculo', v))">
            <IconTrash class="size-3.5" />
            Eliminar vínculo
          </button>
      </div>
    </div>
  </div>
</template>
