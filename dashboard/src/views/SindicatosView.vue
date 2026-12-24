<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue'
import { useRouter } from 'vue-router'
import Card from '@/components/ui/card/Card.vue'
import Button from '@/components/ui/button/Button.vue'
import PageHeader from '@/components/ui/page-header/PageHeader.vue'
import Badge from '@/components/ui/badge/Badge.vue'
import Modal from '@/components/ui/modal/Modal.vue'
import DataTable, { type DataTableColumn } from '@/components/ui/datatable/DataTable.vue'
import AdvancedSelect, { type AdvancedOption } from '@/components/ui/form/AdvancedSelect.vue'
import SearchSelect, { type SelectOption } from '@/components/ui/form/SearchSelect.vue'
import NumberInput from '@/components/ui/form/NumberInput.vue'
import DatePicker from '@/components/ui/form/DatePicker.vue'
import { api } from '@/services/api'
import {
  fetchSindicatosCatalogo,
  fetchPersonalPorSindicato,
  buscarTrabajadoresActivos,
  fetchPersonalVinculos,
  fetchTiposDocumentos,
  fetchAreas,
  requiereArea,
  agregarSindicatoMasivo,
  desafiliarSindicato,
  type SindicatoOption,
  type PersonaSindicato,
  type PersonalSearchResult,
  type PersonalVinculo,
  type TipoDocumentoOption,
  type AreaOption,
  type VinculoSindicatoItem,
} from '@/services/personal'
import { resolveAvatarUrl } from '@/components/dashboard/types'
import { formatDate } from '@/utils/date'
import { useToastStore } from '@/stores/toast'
import {
  IconShieldCheck,
  IconUserPlus,
  IconUsersGroup,
  IconRefresh,
  IconSearch,
  IconFileText,
  IconCheck,
  IconX,
  IconTrash,
  IconAlertTriangle,
  IconLoader2,
  IconExternalLink,
  IconUserMinus,
} from '@tabler/icons-vue'

const router = useRouter()
const toast = useToastStore()

type VistaModo = 'afiliar' | 'padron'
const modo = ref<VistaModo>('afiliar')

const sindicatos = ref<SindicatoOption[]>([])
const selectedSindicatoId = ref<number>(1)
const tiposDocumento = ref<TipoDocumentoOption[]>([])
const areas = ref<AreaOption[]>([])
const totalActivosGlobal = ref<number>(0)
const totalAfiliadosGlobal = ref<number>(0)
const afiliadosSindicato = ref<PersonaSindicato[]>([])

const isLoadingCatalogos = ref<boolean>(true)
const isLoadingPadron = ref<boolean>(false)
const isBuscandoTrabajadores = ref<boolean>(false)
const isSubmittingAfiliacion = ref<boolean>(false)
const isResolverVinculos = ref<boolean>(false)

const getTodayDateString = (): string => {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

// Formulario de documento para afiliación masiva
const docForm = ref<{
  tipoDocumento: number | string
  areaId: number | ''
  numeroDocumento: number | ''
  añoDocumento: number
  fecha: string
  fechaDocumento: string
  descripcion: string
}>({
  tipoDocumento: '4',
  areaId: '',
  numeroDocumento: '',
  añoDocumento: new Date().getFullYear(),
  fecha: getTodayDateString(),
  fechaDocumento: '',
  descripcion: '',
})

const formErrors = ref<Record<string, string>>({})

// Selección de trabajadores para afiliar
export interface TrabajadorSeleccionado {
  dni: string
  nombre: string
  area: string
  cargo: string
  regimen: string
  sindicatoActual: string | null
  vinculoId: number | null
  resolviendoVinculo?: boolean
}

const seleccionados = ref<TrabajadorSeleccionado[]>([])
const busquedaTrabajador = ref<string>('')
const resultadosBusqueda = ref<PersonalSearchResult[]>([])
const ocultarYaAfiliados = ref<boolean>(true)
let searchTimer: ReturnType<typeof setTimeout> | null = null
let searchAbortController: AbortController | null = null

// Modal de desafiliación
const isDesafiliarModalOpen = ref<boolean>(false)
const trabajadorADesafiliar = ref<PersonaSindicato | null>(null)
const isSubmittingDesafiliar = ref<boolean>(false)
const docDesafiliar = ref<{
  tipoDocumento: number | string
  numeroDocumento: number | ''
  añoDocumento: number
  fecha: string
  fechaDocumento: string
  descripcion: string
}>({
  tipoDocumento: '4',
  numeroDocumento: '',
  añoDocumento: new Date().getFullYear(),
  fecha: getTodayDateString(),
  fechaDocumento: '',
  descripcion: '',
})
const desafiliarErrors = ref<Record<string, string>>({})

const sindicatoActual = computed<SindicatoOption | null>(() => {
  return sindicatos.value.find((s) => s.id === selectedSindicatoId.value) || sindicatos.value[0] || null
})

const tipoDocumentoOptions = computed<AdvancedOption[]>(() =>
  tiposDocumento.value.map((td) => ({
    value: td.id,
    label: td.sigla ? `${td.nombre} (${td.sigla})` : td.nombre,
  })),
)

const areaOptions = computed<SelectOption<number>[]>(() =>
  areas.value.map((a) => ({
    value: a.id,
    label: a.nombre,
    sublabel: a.sigla ? `Sigla: ${a.sigla}` : undefined,
    badge: a.sigla || undefined,
  })),
)

const necesitaAreaDoc = computed(() => {
  if (!docForm.value.tipoDocumento) return false
  return requiereArea(docForm.value.tipoDocumento)
})

watch(
  () => docForm.value.tipoDocumento,
  (nuevo) => {
    if (nuevo && !requiereArea(nuevo)) {
      docForm.value.areaId = ''
    }
  },
)

const dnisSeleccionadosSet = computed(() => new Set(seleccionados.value.map((s) => s.dni)))
const dnisAfiliadosActualSet = computed(() => new Set(afiliadosSindicato.value.map((a) => a.dni)))

const candidatosFiltrados = computed<PersonalSearchResult[]>(() => {
  return resultadosBusqueda.value.filter((p) => {
    if (dnisSeleccionadosSet.value.has(p.dni)) return false
    if (ocultarYaAfiliados.value && dnisAfiliadosActualSet.value.has(p.dni)) return false
    return true
  })
})

watch(busquedaTrabajador, (valor) => {
  if (searchTimer) {
    clearTimeout(searchTimer)
    searchTimer = null
  }
  searchAbortController?.abort()
  searchAbortController = null

  const q = valor.trim()
  if (q.length < 2) {
    resultadosBusqueda.value = []
    isBuscandoTrabajadores.value = false
    return
  }

  isBuscandoTrabajadores.value = true
  searchTimer = setTimeout(async () => {
    const controller = new AbortController()
    searchAbortController = controller
    try {
      const res = await buscarTrabajadoresActivos(q, controller.signal)
      if (!controller.signal.aborted) {
        resultadosBusqueda.value = res
      }
    } catch {
      // Búsqueda cancelada por una entrada más reciente
    } finally {
      if (searchAbortController === controller) {
        isBuscandoTrabajadores.value = false
      }
    }
  }, 280)
})

const cargarResumenMetricas = async () => {
  try {
    const res = await api<{ activos?: number; por_sindicato?: { cantidad: number }[] }>('/api/dash/resumen')
    totalActivosGlobal.value = Number(res?.activos ?? 0)
    totalAfiliadosGlobal.value = Array.isArray(res?.por_sindicato)
      ? res.por_sindicato.reduce((acc, s) => acc + Number(s.cantidad ?? 0), 0)
      : 0
  } catch {
    // Mantener valores actuales si falla el resumen
  }
}

const cargarDatosIniciales = async () => {
  isLoadingCatalogos.value = true
  try {
    const [sindsRes, tiposRes, areasRes] = await Promise.all([
      fetchSindicatosCatalogo(),
      fetchTiposDocumentos(),
      fetchAreas(),
      cargarResumenMetricas(),
    ])
    sindicatos.value = sindsRes
    tiposDocumento.value = tiposRes
    areas.value = areasRes

    const firstSind = sindsRes[0]
    if (firstSind && !sindsRes.some((s) => s.id === selectedSindicatoId.value)) {
      selectedSindicatoId.value = firstSind.id
    }

    if (tiposRes.length > 0) {
      const tiene4 = tiposRes.some((t) => t.id === 4)
      const firstTipo = tiposRes[0]
      docForm.value.tipoDocumento = tiene4 ? 4 : (firstTipo ? firstTipo.id : '')
      docDesafiliar.value.tipoDocumento = tiene4 ? 4 : (firstTipo ? firstTipo.id : '')
    }

    await cargarPadronSindicato()
  } finally {
    isLoadingCatalogos.value = false
  }
}

const cargarPadronSindicato = async () => {
  const sind = sindicatoActual.value
  if (!sind) return
  isLoadingPadron.value = true
  try {
    const rows = await fetchPersonalPorSindicato({ sindicatoId: sind.id })
    afiliadosSindicato.value = rows
    const idx = sindicatos.value.findIndex((s) => s.id === sind.id)
    const target = sindicatos.value[idx]
    if (target) {
      target.cantidad = rows.length
    }
  } catch {
    afiliadosSindicato.value = []
  } finally {
    isLoadingPadron.value = false
  }
}

watch(selectedSindicatoId, () => {
  cargarPadronSindicato()
})

onMounted(() => {
  cargarDatosIniciales()
})

onBeforeUnmount(() => {
  if (searchTimer) clearTimeout(searchTimer)
  searchAbortController?.abort()
})

const resolverVinculoActivoDetallePorDni = async (dni: string): Promise<PersonalVinculo | null> => {
  try {
    const vinculos = await fetchPersonalVinculos(dni)
    const institucionales = vinculos.filter((v) => v.origen !== 'SUNAT')
    return (
      institucionales.find((v) => v.estado?.toLowerCase() === 'activo') || institucionales[0] || null
    )
  } catch {
    return null
  }
}

const resolverVinculoActivoPorDni = async (dni: string): Promise<number | null> => {
  const activo = await resolverVinculoActivoDetallePorDni(dni)
  return activo ? activo.id : null
}

const agregarTrabajador = async (p: PersonalSearchResult) => {
  if (dnisSeleccionadosSet.value.has(p.dni)) return

  const item: TrabajadorSeleccionado = {
    dni: p.dni,
    nombre: p.nombre,
    area: '—',
    cargo: '—',
    regimen: '—',
    sindicatoActual: null,
    vinculoId: null,
    resolviendoVinculo: true,
  }

  seleccionados.value.push(item)

  const activo = await resolverVinculoActivoDetallePorDni(p.dni)
  const target = seleccionados.value.find((s) => s.dni === p.dni)
  if (target) {
    target.vinculoId = activo ? activo.id : null
    target.area = activo?.area || '—'
    target.cargo = activo?.cargo || '—'
    target.regimen = activo?.regimen || '—'
    target.sindicatoActual = activo?.sindicato || null
    target.resolviendoVinculo = false
  }
}

const quitarTrabajador = (dni: string) => {
  seleccionados.value = seleccionados.value.filter((s) => s.dni !== dni)
}

const limpiarSeleccionados = () => {
  seleccionados.value = []
}

const validarFormularioAfiliacion = (): boolean => {
  const errors: Record<string, string> = {}

  if (!selectedSindicatoId.value) {
    errors.sindicato = 'Seleccione un sindicato.'
  }
  if (!docForm.value.tipoDocumento) {
    errors.tipoDocumento = 'Seleccione el tipo de documento.'
  }
  if (necesitaAreaDoc.value && !docForm.value.areaId) {
    errors.areaId = 'Seleccione el área emisora del documento.'
  }
  if (!docForm.value.fecha) {
    errors.fecha = 'La fecha del documento es obligatoria.'
  }
  if (!docForm.value.descripcion.trim()) {
    errors.descripcion = 'Ingrese la descripción o asunto del documento.'
  }
  if (seleccionados.value.length === 0) {
    errors.seleccionados = 'Debe agregar al menos un trabajador a la nómina del documento.'
  }

  formErrors.value = errors
  return Object.keys(errors).length === 0
}

const handleGuardarAfiliacionMasiva = async () => {
  if (!validarFormularioAfiliacion()) return

  isSubmittingAfiliacion.value = true
  isResolverVinculos.value = true

  try {
    // Asegurar que todos los trabajadores seleccionados tengan su id_vinculo resuelto
    const pendientes = seleccionados.value.filter((s) => !s.vinculoId)
    if (pendientes.length > 0) {
      await Promise.all(
        pendientes.map(async (item) => {
          item.resolviendoVinculo = true
          item.vinculoId = await resolverVinculoActivoPorDni(item.dni)
          item.resolviendoVinculo = false
        }),
      )
    }

    isResolverVinculos.value = false

    const sinVinculo = seleccionados.value.filter((s) => !s.vinculoId)
    if (sinVinculo.length > 0) {
      toast.error(
        `No se encontró vínculo activo para: ${sinVinculo.map((s) => `${s.nombre} (${s.dni})`).join(', ')}`,
      )
      isSubmittingAfiliacion.value = false
      return
    }

    const vinculosPayload: VinculoSindicatoItem[] = seleccionados.value.map((s) => ({
      id_vinculo: s.vinculoId!,
      dni: s.dni,
    }))

    await agregarSindicatoMasivo({
      tipoDocumento: docForm.value.tipoDocumento ? String(docForm.value.tipoDocumento) : null,
      areaId: docForm.value.areaId ? Number(docForm.value.areaId) : null,
      numeroDocumento: docForm.value.numeroDocumento ? Number(docForm.value.numeroDocumento) : null,
      añoDocumento: docForm.value.añoDocumento ? Number(docForm.value.añoDocumento) : null,
      fecha: docForm.value.fecha,
      fechaDocumento: docForm.value.fechaDocumento || null,
      descripcion: docForm.value.descripcion.trim(),
      sindicato: selectedSindicatoId.value,
      vinculos: vinculosPayload,
    })

    const total = vinculosPayload.length
    const sindNombre = sindicatoActual.value?.nombre || 'el sindicato'
    toast.success(
      `Se registró la afiliación de ${total} ${total === 1 ? 'servidor' : 'servidores'} a ${sindNombre}.`,
    )

    seleccionados.value = []
    docForm.value.numeroDocumento = ''
    docForm.value.descripcion = ''
    formErrors.value = {}

    await Promise.all([
      cargarPadronSindicato(),
      cargarResumenMetricas(),
    ])
  } catch (err: unknown) {
    toast.error(
      err instanceof Error ? err.message : 'No se pudo registrar la afiliación sindical.',
    )
  } finally {
    isResolverVinculos.value = false
    isSubmittingAfiliacion.value = false
  }
}

// Columnas del padrón de afiliados
const columnsPadron: DataTableColumn[] = [
  { key: 'nombre', label: 'Servidor Afiliado', sortable: true },
  { key: 'dni', label: 'DNI', sortable: true, width: '6.875rem' },
  { key: 'area', label: 'Unidad Orgánica', sortable: true },
  { key: 'cargo', label: 'Cargo', sortable: true },
  { key: 'regimen', label: 'Régimen', sortable: true, width: '8.125rem' },
  { key: 'ingreso', label: 'Ingreso', sortable: true, width: '7.5rem' },
  { key: 'acciones', label: 'Acciones', align: 'right', width: '8.125rem' },
]

const abrirModalDesafiliar = (trabajador: PersonaSindicato) => {
  trabajadorADesafiliar.value = trabajador
  desafiliarErrors.value = {}
  const tiene4 = tiposDocumento.value.some((t) => t.id === 4)
  const firstTipo = tiposDocumento.value[0]
  docDesafiliar.value = {
    tipoDocumento: tiene4 ? 4 : (firstTipo ? firstTipo.id : ''),
    numeroDocumento: '',
    añoDocumento: new Date().getFullYear(),
    fecha: getTodayDateString(),
    fechaDocumento: '',
    descripcion: `Desafiliación sindical de ${sindicatoActual.value?.nombre || 'sindicato'}`,
  }
  isDesafiliarModalOpen.value = true
}

const handleConfirmarDesafiliacion = async () => {
  if (!trabajadorADesafiliar.value) return
  const errors: Record<string, string> = {}
  if (!docDesafiliar.value.fecha) {
    errors.fecha = 'La fecha del documento es obligatoria.'
  }
  if (!docDesafiliar.value.descripcion.trim()) {
    errors.descripcion = 'La descripción o motivo de desafiliación es obligatoria.'
  }
  desafiliarErrors.value = errors
  if (Object.keys(errors).length > 0) return

  isSubmittingDesafiliar.value = true
  try {
    let vinculoId = trabajadorADesafiliar.value.vinculo_id ?? null
    if (!vinculoId) {
      vinculoId = await resolverVinculoActivoPorDni(trabajadorADesafiliar.value.dni)
    }
    if (!vinculoId) {
      toast.error('No se pudo determinar el vínculo activo del trabajador.')
      isSubmittingDesafiliar.value = false
      return
    }

    await desafiliarSindicato({
      vinculo_id: vinculoId,
      dni: trabajadorADesafiliar.value.dni,
      tipoDocumento: docDesafiliar.value.tipoDocumento ? String(docDesafiliar.value.tipoDocumento) : null,
      numeroDocumento: docDesafiliar.value.numeroDocumento ? Number(docDesafiliar.value.numeroDocumento) : null,
      añoDocumento: docDesafiliar.value.añoDocumento ? Number(docDesafiliar.value.añoDocumento) : null,
      fecha: docDesafiliar.value.fecha,
      fechaDocumento: docDesafiliar.value.fechaDocumento || null,
      descripcion: docDesafiliar.value.descripcion.trim(),
    })

    toast.success(`Se desafilió a ${trabajadorADesafiliar.value.nombre}.`)
    isDesafiliarModalOpen.value = false
    trabajadorADesafiliar.value = null

    await Promise.all([
      cargarPadronSindicato(),
      cargarResumenMetricas(),
    ])
  } catch (err: unknown) {
    toast.error(err instanceof Error ? err.message : 'Error al registrar la desafiliación.')
  } finally {
    isSubmittingDesafiliar.value = false
  }
}

const irAlPerfil = (dni: string) => {
  if (!dni) return
  router.push(`/perfil/${dni}`)
}
</script>

<template>
  <div class="mx-auto w-full max-w-6xl space-y-4 px-4 pb-16">
    <PageHeader
      title="Afiliación Sindical"
      subtitle="Registro colectivo de afiliados mediante documento único y padrón por sindicato"
    >
      <template #actions>
        <div class="flex items-center gap-2">
          <div class="inline-flex rounded-lg border border-border bg-card p-0.5 text-meta">
            <button
              type="button"
              class="inline-flex items-center gap-1.5 px-3 py-1 rounded-md font-medium transition cursor-pointer"
              :class="
                modo === 'afiliar'
                  ? 'bg-primary text-primary-foreground shadow-2xs'
                  : 'text-muted-foreground hover:text-foreground'
              "
              @click="modo = 'afiliar'"
            >
              <IconUserPlus class="size-3.5" />
              <span>Afiliación por Documento</span>
            </button>
            <button
              type="button"
              class="inline-flex items-center gap-1.5 px-3 py-1 rounded-md font-medium transition cursor-pointer"
              :class="
                modo === 'padron'
                  ? 'bg-primary text-primary-foreground shadow-2xs'
                  : 'text-muted-foreground hover:text-foreground'
              "
              @click="modo = 'padron'"
            >
              <IconUsersGroup class="size-3.5" />
              <span>Padrón de Afiliados</span>
              <span
                class="px-1.5 py-0.2 text-nano font-mono rounded-full"
                :class="
                  modo === 'padron'
                    ? 'bg-primary-foreground/20 text-primary-foreground'
                    : 'bg-muted text-foreground'
                "
              >
                {{ afiliadosSindicato.length }}
              </span>
            </button>
          </div>

          <Button
            variant="outline"
            size="xs"
            class="gap-1.5 cursor-pointer"
            :disabled="isLoadingCatalogos || isLoadingPadron"
            @click="cargarDatosIniciales"
          >
            <IconRefresh
              class="size-3.5"
              :class="isLoadingCatalogos || isLoadingPadron ? 'animate-spin' : ''"
            />
            <span class="hidden sm:inline">Actualizar</span>
          </Button>
        </div>
      </template>
    </PageHeader>

    <!-- Selector de Sindicato y métricas rápidas -->
    <div class="grid grid-cols-1 md:grid-cols-12 gap-3 items-stretch">
      <div class="md:col-span-8 flex flex-wrap items-center gap-2 bg-card border border-border rounded-xl p-3">
        <span class="text-micro font-semibold uppercase tracking-wider text-muted-foreground mr-1 flex items-center gap-1.5">
          <IconShieldCheck class="size-4 text-primary" />
          Sindicato:
        </span>

        <div v-if="isLoadingCatalogos" class="flex gap-2">
          <div class="h-8 w-36 bg-muted rounded-lg animate-pulse"></div>
          <div class="h-8 w-36 bg-muted rounded-lg animate-pulse"></div>
        </div>

        <div v-else class="flex flex-wrap items-center gap-2">
          <button
            v-for="s in sindicatos"
            :key="s.id"
            type="button"
            class="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-meta font-semibold transition cursor-pointer"
            :class="
              selectedSindicatoId === s.id
                ? 'border-primary bg-primary/10 text-primary shadow-2xs'
                : 'border-border bg-background text-foreground hover:bg-muted/60'
            "
            @click="selectedSindicatoId = s.id"
          >
            <span
              class="size-2 rounded-full"
              :class="selectedSindicatoId === s.id ? 'bg-primary' : 'bg-muted-foreground/50'"
            ></span>
            <span>{{ s.nombre }}</span>
            <Badge
              v-if="s.cantidad !== undefined"
              :variant="selectedSindicatoId === s.id ? 'default' : 'secondary'"
              size="xs"
              class="font-mono"
            >
              {{ selectedSindicatoId === s.id ? afiliadosSindicato.length : s.cantidad }}
            </Badge>
          </button>
        </div>
      </div>

      <div class="md:col-span-4 bg-card border border-border rounded-xl p-3 flex items-center justify-between gap-3">
        <div>
          <p class="text-micro text-muted-foreground font-medium">Total sindicalizados activos</p>
          <p class="text-sm font-bold font-mono tabular-nums text-foreground">
            {{ totalAfiliadosGlobal }}
            <span class="text-micro font-normal text-muted-foreground">
              / {{ totalActivosGlobal }} servidores
            </span>
          </p>
        </div>
        <div class="text-right">
          <Badge variant="outline" size="xs" class="font-mono">
            {{
              totalActivosGlobal > 0
                ? Math.round((totalAfiliadosGlobal / totalActivosGlobal) * 100)
                : 0
            }}% tasa
          </Badge>
        </div>
      </div>
    </div>

    <!-- MODO 1: AFILIACIÓN MASIVA POR DOCUMENTO -->
    <div v-if="modo === 'afiliar'" class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      <!-- Columna izquierda: Datos del Documento Único -->
      <Card class="lg:col-span-5 p-4 space-y-4">
        <div class="flex items-start justify-between gap-2 border-b border-border pb-2.5">
          <div class="flex items-center gap-2">
            <div class="size-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <IconFileText class="size-4" />
            </div>
            <div>
              <h2 class="text-xs font-bold text-foreground">1. Documento de Afiliación</h2>
              <p class="text-micro text-muted-foreground">
                Un solo documento respalda a todo el grupo seleccionado
              </p>
            </div>
          </div>
          <Badge v-if="sindicatoActual" variant="outline" size="xs" class="shrink-0">
            {{ sindicatoActual.nombre }}
          </Badge>
        </div>

        <div class="space-y-3 text-meta">
          <div>
            <label class="hs-label mb-1">
              Tipo de documento <span class="text-rose-500">*</span>
            </label>
            <AdvancedSelect
              v-model="docForm.tipoDocumento"
              :options="tipoDocumentoOptions"
              placeholder="Seleccione tipo de documento"
              has-search
              search-placeholder="Buscar tipo..."
              :invalid="Boolean(formErrors.tipoDocumento)"
            />
            <p v-if="formErrors.tipoDocumento" class="text-rose-500 text-micro mt-1">
              {{ formErrors.tipoDocumento }}
            </p>
          </div>

          <div class="grid grid-cols-2 gap-2.5">
            <div>
              <label class="hs-label mb-1">
                Número <span class="text-muted-foreground font-normal">(opc.)</span>
              </label>
              <NumberInput
                v-model="docForm.numeroDocumento"
                :min="1"
                placeholder="Ej. 045"
              />
            </div>

            <div>
              <label class="hs-label mb-1">Año</label>
              <NumberInput
                v-model="docForm.añoDocumento"
                :min="1990"
                :max="2099"
              />
            </div>
          </div>

          <div v-if="necesitaAreaDoc">
            <SearchSelect
              v-model="docForm.areaId"
              label="Área emisora / recepción"
              placeholder="Seleccione área..."
              search-placeholder="Buscar área por nombre o sigla..."
              :options="areaOptions"
              :required="true"
              :disabled="isLoadingCatalogos || isSubmittingAfiliacion"
              :error-message="formErrors.areaId"
            />
          </div>

          <div class="grid grid-cols-2 gap-2.5">
            <div>
              <label class="hs-label mb-1">
                Fecha del documento <span class="text-rose-500">*</span>
              </label>
              <DatePicker
                v-model="docForm.fecha"
                :invalid="Boolean(formErrors.fecha)"
              />
              <p v-if="formErrors.fecha" class="text-rose-500 text-micro mt-1">
                {{ formErrors.fecha }}
              </p>
            </div>

            <div>
              <label class="hs-label mb-1">
                Fecha de recepción <span class="text-muted-foreground font-normal">(opc.)</span>
              </label>
              <DatePicker v-model="docForm.fechaDocumento" />
            </div>
          </div>

          <div>
            <label class="hs-label mb-1">
              Descripción / Asunto del documento <span class="text-rose-500">*</span>
            </label>
            <textarea
              v-model="docForm.descripcion"
              rows="3"
              placeholder="Ej. Oficio N° 045-2026-SITRAMUN-VES que remite padrón de nuevos servidores afiliados para descuento por planilla..."
              class="hs-input py-1.5"
              :class="formErrors.descripcion ? 'border-rose-500 ring-rose-500' : ''"
            ></textarea>
            <p v-if="formErrors.descripcion" class="text-rose-500 text-micro mt-1">
              {{ formErrors.descripcion }}
            </p>
          </div>
        </div>

        <div class="pt-2 border-t border-border space-y-2.5">
          <div class="flex items-center justify-between text-micro">
            <span class="text-muted-foreground">Sindicato destino:</span>
            <span class="font-semibold text-foreground">{{ sindicatoActual?.nombre || '—' }}</span>
          </div>
          <div class="flex items-center justify-between text-micro">
            <span class="text-muted-foreground">Trabajadores en la nómina:</span>
            <span class="font-mono font-bold text-primary">
              {{ seleccionados.length }} {{ seleccionados.length === 1 ? 'servidor' : 'servidores' }}
            </span>
          </div>

          <Button
            variant="primary"
            size="sm"
            class="w-full justify-center gap-1.5 cursor-pointer font-semibold"
            :disabled="isSubmittingAfiliacion || seleccionados.length === 0"
            @click="handleGuardarAfiliacionMasiva"
          >
            <IconLoader2 v-if="isSubmittingAfiliacion" class="size-4 animate-spin" />
            <IconCheck v-else class="size-4" />
            <span>
              {{
                isSubmittingAfiliacion
                  ? isResolverVinculos
                    ? 'Verificando vínculos...'
                    : 'Registrando afiliación...'
                  : `Afiliar ${seleccionados.length || ''} ${seleccionados.length === 1 ? 'Servidor' : 'Servidores'} a ${sindicatoActual?.nombre || 'Sindicato'}`
              }}
            </span>
          </Button>
        </div>
      </Card>

      <!-- Columna derecha: Buscador y Nómina de trabajadores del documento -->
      <div class="lg:col-span-7 space-y-4">
        <!-- Nómina seleccionada -->
        <Card class="p-4 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
            <div class="flex items-center gap-2">
              <div class="size-8 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <IconUsersGroup class="size-4" />
              </div>
              <div>
                <div class="flex items-center gap-2">
                  <h2 class="text-xs font-bold text-foreground">
                    2. Nómina de Trabajadores del Documento
                  </h2>
                  <Badge variant="default" size="xs" class="font-mono">
                    {{ seleccionados.length }}
                  </Badge>
                </div>
                <p class="text-micro text-muted-foreground">
                  Servidores que serán afiliados con este documento
                </p>
              </div>
            </div>

            <button
              v-if="seleccionados.length > 0"
              type="button"
              class="text-micro text-rose-600 hover:underline font-medium cursor-pointer inline-flex items-center gap-1"
              @click="limpiarSeleccionados"
            >
              <IconTrash class="size-3" />
              <span>Vaciar lista</span>
            </button>
          </div>

          <p v-if="formErrors.seleccionados" class="text-rose-500 text-micro font-medium">
            {{ formErrors.seleccionados }}
          </p>

          <div
            v-if="seleccionados.length === 0"
            class="py-6 px-4 text-center rounded-xl border border-dashed border-border bg-muted/20 space-y-1"
          >
            <IconUserPlus class="size-6 mx-auto text-muted-foreground/50" />
            <p class="text-meta font-semibold text-foreground">Ningún trabajador seleccionado aún</p>
            <p class="text-micro text-muted-foreground">
              Busca y haz clic en los servidores de la lista inferior para agregarlos al documento.
            </p>
          </div>

          <div
            v-else
            class="max-h-64 overflow-y-auto divide-y divide-border border border-border rounded-xl bg-background"
          >
            <div
              v-for="(item, idx) in seleccionados"
              :key="item.dni"
              class="px-3 py-2 flex items-center justify-between gap-2 text-meta hover:bg-muted/30 transition"
            >
              <div class="flex items-center gap-2.5 min-w-0">
                <span class="text-nano font-mono text-muted-foreground w-5 text-right shrink-0">
                  {{ idx + 1 }}.
                </span>
                <div class="min-w-0">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <span class="font-semibold text-foreground truncate">{{ item.nombre }}</span>
                    <span class="font-mono text-micro text-muted-foreground">DNI {{ item.dni }}</span>
                    <Badge
                      v-if="item.sindicatoActual"
                      variant="warning"
                      size="nano"
                      title="Actualmente registra afiliación; se actualizará al nuevo sindicato/documento"
                    >
                      Actual: {{ item.sindicatoActual }}
                    </Badge>
                  </div>
                  <p class="text-micro text-muted-foreground truncate">
                    {{ item.area }} · {{ item.cargo }} ({{ item.regimen }})
                  </p>
                </div>
              </div>

              <div class="flex items-center gap-2 shrink-0">
                <span
                  v-if="item.resolviendoVinculo"
                  class="text-nano text-muted-foreground inline-flex items-center gap-1"
                >
                  <IconLoader2 class="size-3 animate-spin" />
                </span>
                <span
                  v-else-if="item.vinculoId"
                  class="text-nano font-mono text-emerald-600 dark:text-emerald-400"
                  title="ID de vínculo laboral activo"
                >
                  #{{ item.vinculoId }}
                </span>
                <button
                  type="button"
                  class="p-1 rounded-md text-muted-foreground hover:text-rose-600 hover:bg-rose-500/10 transition cursor-pointer"
                  title="Quitar de la nómina"
                  @click="quitarTrabajador(item.dni)"
                >
                  <IconX class="size-3.5" />
                </button>
              </div>
            </div>
          </div>
        </Card>

        <!-- Buscador de personal activo para agregar con un clic -->
        <Card class="p-4 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 class="text-xs font-bold text-foreground">Buscar Servidores Activos</h3>
              <p class="text-micro text-muted-foreground">
                Haz clic en <strong class="text-foreground">+ Agregar</strong> para incluirlos en el documento
              </p>
            </div>

            <label class="inline-flex items-center gap-1.5 text-micro text-muted-foreground cursor-pointer select-none">
              <input
                v-model="ocultarYaAfiliados"
                type="checkbox"
                class="size-3.5 rounded border-border text-primary focus:ring-primary cursor-pointer"
              />
              <span>Ocultar ya afiliados a {{ sindicatoActual?.nombre || 'este sindicato' }}</span>
            </label>
          </div>

          <div class="relative">
            <IconSearch class="size-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              v-model="busquedaTrabajador"
              type="search"
              placeholder="Escribe apellidos, nombres o DNI (mín. 2 caracteres)..."
              class="hs-input py-1.5 pl-8 pr-8 text-meta"
            />
            <IconLoader2
              v-if="isBuscandoTrabajadores"
              class="size-3.5 animate-spin absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
          </div>

          <div v-if="isBuscandoTrabajadores && resultadosBusqueda.length === 0" class="space-y-2 py-2">
            <div v-for="i in 3" :key="i" class="h-10 bg-muted/50 rounded-lg animate-pulse"></div>
          </div>

          <div
            v-else-if="busquedaTrabajador.trim().length < 2"
            class="py-8 text-center text-micro text-muted-foreground border border-dashed border-border rounded-xl"
          >
            Escribe al menos 2 caracteres para buscar servidores activos.
          </div>

          <div
            v-else-if="candidatosFiltrados.length === 0"
            class="py-8 text-center text-micro text-muted-foreground border border-dashed border-border rounded-xl"
          >
            No se encontraron servidores activos con ese criterio de búsqueda.
          </div>

          <div
            v-else
            class="max-h-80 overflow-y-auto divide-y divide-border border border-border rounded-xl bg-background"
          >
            <div
              v-for="cand in candidatosFiltrados"
              :key="cand.dni"
              class="px-3 py-2 flex items-center justify-between gap-2.5 hover:bg-muted/40 transition text-meta"
            >
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="font-semibold text-foreground truncate">{{ cand.nombre }}</span>
                  <span class="font-mono text-micro text-muted-foreground">{{ cand.dni }}</span>
                  <Badge variant="success" size="nano">
                    Activo
                  </Badge>
                  <Badge v-if="dnisAfiliadosActualSet.has(cand.dni)" variant="outline" size="nano">
                    {{ sindicatoActual?.nombre || 'Afiliado' }}
                  </Badge>
                </div>
              </div>

              <Button
                variant="outline"
                size="xs"
                class="shrink-0 gap-1 cursor-pointer text-primary border-primary/30 hover:bg-primary/10"
                @click="agregarTrabajador(cand)"
              >
                <IconUserPlus class="size-3.5" />
                <span>Agregar</span>
              </Button>
            </div>
          </div>
        </Card>
      </div>
    </div>

    <!-- MODO 2: PADRÓN DE AFILIADOS ACTUALES Y DESAFILIACIÓN -->
    <div v-else class="space-y-4">
      <DataTable
        :columns="columnsPadron"
        :data="afiliadosSindicato"
        row-key="dni"
        searchable
        :search-placeholder="`Buscar afiliado en ${sindicatoActual?.nombre || 'sindicato'} por nombre, DNI, área o cargo...`"
        :search-keys="['nombre', 'dni', 'area', 'cargo', 'regimen']"
        paginated
        :page-size="15"
        :page-size-options="[15, 30, 50, 100]"
        exportable
        :export-filename="`padron-${(sindicatoActual?.nombre || 'sindicato').toLowerCase()}`"
        :loading="isLoadingPadron"
        empty-message="No hay trabajadores activos afiliados a este sindicato"
        @row-click="(row) => irAlPerfil(row.dni)"
      >
        <template #cell-nombre="{ row }">
          <div class="flex items-center gap-2.5">
            <div
              class="size-7 rounded-full bg-primary/10 border border-border overflow-hidden shrink-0 flex items-center justify-center font-bold text-micro text-primary"
            >
              <img
                v-if="row.dni"
                v-auth-src="resolveAvatarUrl(row.dni)!"
                :alt="row.nombre"
                class="size-full object-cover"
                @error="($event.target as HTMLElement).style.display = 'none'"
              />
            </div>
            <router-link
              :to="`/perfil/${row.dni}`"
              class="font-semibold text-foreground hover:text-primary transition-colors text-meta truncate max-w-xs"
              :title="row.nombre"
              @click.stop
            >
              {{ row.nombre }}
            </router-link>
          </div>
        </template>

        <template #cell-dni="{ row }">
          <span class="font-mono text-meta text-muted-foreground">{{ row.dni }}</span>
        </template>

        <template #cell-area="{ row }">
          <span class="text-micro text-foreground truncate block max-w-56" :title="row.area || ''">
            {{ row.area || '—' }}
          </span>
        </template>

        <template #cell-cargo="{ row }">
          <span class="text-micro text-muted-foreground truncate block max-w-48" :title="row.cargo || ''">
            {{ row.cargo || '—' }}
          </span>
        </template>

        <template #cell-regimen="{ row }">
          <Badge v-if="row.regimen" variant="secondary" size="xs">
            {{ row.regimen }}
          </Badge>
          <span v-else class="text-muted-foreground text-meta">—</span>
        </template>

        <template #cell-ingreso="{ row }">
          <span class="font-mono text-micro text-muted-foreground">
            {{ row.ingreso ? formatDate(row.ingreso) : '—' }}
          </span>
        </template>

        <template #cell-acciones="{ row }">
          <div class="flex items-center justify-end gap-1.5" @click.stop>
            <Button
              variant="outline"
              size="xs"
              class="gap-1 text-micro cursor-pointer"
              title="Ver perfil del servidor"
              @click="irAlPerfil(row.dni)"
            >
              <IconExternalLink class="size-3" />
              <span>Perfil</span>
            </Button>
            <Button
              variant="outline"
              size="xs"
              class="gap-1 text-micro text-rose-600 hover:text-rose-700 hover:bg-rose-500/10 border-rose-500/30 cursor-pointer"
              title="Desafiliar con documento"
              @click="abrirModalDesafiliar(row)"
            >
              <IconUserMinus class="size-3" />
              <span>Desafiliar</span>
            </Button>
          </div>
        </template>
      </DataTable>
    </div>

    <!-- Modal para Desafiliar con Documento -->
    <Modal
      :is-open="isDesafiliarModalOpen"
      title="Registrar Desafiliación Sindical"
      subtitle="Sustento documental de baja del padrón sindical"
      size="lg"
      :persistent="isSubmittingDesafiliar"
      @close="isDesafiliarModalOpen = false"
    >
      <div v-if="trabajadorADesafiliar" class="p-4 space-y-4 text-meta">
        <div class="p-3 rounded-xl bg-muted/40 border border-border flex items-center justify-between gap-2">
          <div class="min-w-0">
            <p class="font-bold text-foreground truncate">{{ trabajadorADesafiliar.nombre }}</p>
            <p class="text-micro text-muted-foreground font-mono">
              DNI: {{ trabajadorADesafiliar.dni }} · {{ trabajadorADesafiliar.cargo }}
            </p>
          </div>
          <Badge variant="outline" size="xs">{{ sindicatoActual?.nombre || trabajadorADesafiliar.sindicato }}</Badge>
        </div>

        <div class="space-y-3">
          <div>
            <label class="hs-label mb-1">Tipo de documento</label>
            <AdvancedSelect
              v-model="docDesafiliar.tipoDocumento"
              :options="tipoDocumentoOptions"
              placeholder="Seleccione tipo de documento"
              has-search
            />
          </div>

          <div class="grid grid-cols-2 gap-2.5">
            <div>
              <label class="hs-label mb-1">Número <span class="text-muted-foreground font-normal">(opc.)</span></label>
              <NumberInput v-model="docDesafiliar.numeroDocumento" :min="1" placeholder="Ej. 112" />
            </div>
            <div>
              <label class="hs-label mb-1">Año</label>
              <NumberInput v-model="docDesafiliar.añoDocumento" :min="1990" :max="2099" />
            </div>
          </div>

          <div class="grid grid-cols-2 gap-2.5">
            <div>
              <label class="hs-label mb-1">
                Fecha de desafiliación <span class="text-rose-500">*</span>
              </label>
              <DatePicker v-model="docDesafiliar.fecha" :invalid="Boolean(desafiliarErrors.fecha)" />
              <p v-if="desafiliarErrors.fecha" class="text-rose-500 text-micro mt-1">
                {{ desafiliarErrors.fecha }}
              </p>
            </div>
            <div>
              <label class="hs-label mb-1">
                Fecha de documento <span class="text-muted-foreground font-normal">(opc.)</span>
              </label>
              <DatePicker v-model="docDesafiliar.fechaDocumento" />
            </div>
          </div>

          <div>
            <label class="hs-label mb-1">
              Descripción / Motivo <span class="text-rose-500">*</span>
            </label>
            <textarea
              v-model="docDesafiliar.descripcion"
              rows="2"
              placeholder="Carta de renuncia sindical o documento que comunica la desafiliación..."
              class="hs-input py-1.5"
              :class="desafiliarErrors.descripcion ? 'border-rose-500 ring-rose-500' : ''"
            ></textarea>
            <p v-if="desafiliarErrors.descripcion" class="text-rose-500 text-micro mt-1">
              {{ desafiliarErrors.descripcion }}
            </p>
          </div>
        </div>
      </div>

      <template #footer>
        <Button
          variant="outline"
          size="sm"
          class="cursor-pointer"
          :disabled="isSubmittingDesafiliar"
          @click="isDesafiliarModalOpen = false"
        >
          Cancelar
        </Button>
        <Button
          variant="danger"
          size="sm"
          class="gap-1.5 cursor-pointer"
          :disabled="isSubmittingDesafiliar"
          @click="handleConfirmarDesafiliacion"
        >
          <IconLoader2 v-if="isSubmittingDesafiliar" class="size-4 animate-spin" />
          <IconAlertTriangle v-else class="size-4" />
          <span>{{ isSubmittingDesafiliar ? 'Procesando...' : 'Confirmar Desafiliación' }}</span>
        </Button>
      </template>
    </Modal>
  </div>
</template>
