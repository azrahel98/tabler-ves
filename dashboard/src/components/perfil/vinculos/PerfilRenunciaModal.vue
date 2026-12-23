<script setup lang="ts">
import Modal from '@/components/ui/modal/Modal.vue'
import { ref, watch, computed } from 'vue'
import Button from '@/components/ui/button/Button.vue'
import Badge from '@/components/ui/badge/Badge.vue'
import {
  fetchTiposDocumentos,
  fetchAreas,
  requiereArea,
  type PersonalVinculo,
  type RenunciaPayload,
  type TipoDocumentoOption,
  type AreaOption,
} from '@/services/personal'
import { formatDate } from '@/utils/date'
import {
  IconFileX,
  IconAlertTriangle,
  IconBriefcase,
  IconBuildingSkyscraper,
  IconCalendar,
  IconId,
  IconSearch,
  IconCheck,
  IconFileCheck,
} from '@tabler/icons-vue'

interface Props {
  isOpen: boolean
  vinculo: PersonalVinculo | null
  isSaving?: boolean
  servidorNombre?: string
  servidorDni?: string
  /**
   * 'renuncia': cierra un vínculo vigente (cese + documento).
   * 'docSalida': el vínculo ya figura concluido y solo falta adjuntar el
   * documento de salida que lo formaliza.
   */
  modo?: 'renuncia' | 'docSalida'
}

const props = withDefaults(defineProps<Props>(), {
  isSaving: false,
  servidorNombre: '',
  servidorDni: '',
  modo: 'renuncia',
})

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'save', payload: RenunciaPayload): void
}>()

const esDocSalida = computed(() => props.modo === 'docSalida')

const textos = computed(() =>
  esDocSalida.value
    ? {
        titulo: 'Agregar Documento de Salida',
        subtitulo: 'El vínculo ya figura concluido: registre el acto administrativo que lo formaliza',
        badge: 'Sin documento de salida',
        descripcionDefault: 'Conclusión de vínculo laboral',
        labelFecha: 'Fecha de Cese',
        accion: 'Guardar Documento de Salida',
        accionCargando: 'Guardando...',
      }
    : {
        titulo: 'Registrar Renuncia / Cese de Vínculo',
        subtitulo: 'Formalización de la conclusión laboral mediante acto administrativo',
        badge: 'Vínculo Actual',
        descripcionDefault: 'Renuncia voluntaria',
        labelFecha: 'Fecha de Renuncia / Cese',
        accion: 'Confirmar Renuncia',
        accionCargando: 'Registrando...',
      },
)

const tiposDocumento = ref<TipoDocumentoOption[]>([])
const areas = ref<AreaOption[]>([])
const searchAreaQuery = ref<string>('')
const formErrors = ref<Record<string, string>>({})
const isLoadingCatalogos = ref<boolean>(false)

const getTodayDateString = (): string => {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const formData = ref<{
  tipoDocumento: number | string
  areaId: number | ''
  numeroDocumento: number | ''
  añoDocumento: number
  fecha: string
  fechaValida: string
  descripcion: string
}>({
  tipoDocumento: '',
  areaId: '',
  numeroDocumento: '',
  añoDocumento: new Date().getFullYear(),
  fecha: getTodayDateString(),
  fechaValida: '',
  descripcion: 'Renuncia voluntaria',
})

const tipoDocumentoActual = computed(() => {
  return tiposDocumento.value.find((t) => String(t.id) === String(formData.value.tipoDocumento)) || null
})

const esSunat = computed(() => {
  if (!tipoDocumentoActual.value) return false
  const nombre = (tipoDocumentoActual.value.nombre || '').toLowerCase()
  const sigla = (tipoDocumentoActual.value.sigla || '').toLowerCase()
  return nombre.includes('sunat') || sigla.includes('sunat')
})

const necesitaArea = computed(() => {
  if (esSunat.value) return false
  if (!formData.value.tipoDocumento) return false
  return requiereArea(formData.value.tipoDocumento)
})

const areasFiltradas = computed(() => {
  const query = searchAreaQuery.value.trim().toLowerCase()
  if (!query) return areas.value
  return areas.value.filter((a) => {
    const nombre = a.nombre ? a.nombre.toLowerCase() : ''
    const sigla = a.sigla ? a.sigla.toLowerCase() : ''
    return nombre.includes(query) || sigla.includes(query)
  })
})

const areaSeleccionada = computed(() => {
  if (!formData.value.areaId) return null
  return areas.value.find((a) => a.id === Number(formData.value.areaId)) || null
})

const loadCatalogos = async () => {
  isLoadingCatalogos.value = true
  try {
    const [tiposRes, areasRes] = await Promise.all([
      fetchTiposDocumentos(),
      fetchAreas(),
    ])
    tiposDocumento.value = tiposRes
    areas.value = areasRes

    if (!formData.value.tipoDocumento && tiposRes.length > 0) {
      formData.value.tipoDocumento = tiposRes[0].id
    }
  } finally {
    isLoadingCatalogos.value = false
  }
}

watch(
  () => formData.value.tipoDocumento,
  (nuevoTipo) => {
    if (esSunat.value) {
      formData.value.numeroDocumento = ''
      formData.value.fechaValida = ''
      formData.value.areaId = ''
      formData.value.descripcion = 'Registrado desde la SUNAT'
      delete formErrors.value.numeroDocumento
      delete formErrors.value.añoDocumento
      delete formErrors.value.areaId
    } else {
      if (formData.value.descripcion === 'Registrado desde la SUNAT') {
        formData.value.descripcion = textos.value.descripcionDefault
      }
      if (!formData.value.añoDocumento) {
        formData.value.añoDocumento = new Date().getFullYear()
      }
      if (nuevoTipo && !requiereArea(nuevoTipo)) {
        formData.value.areaId = ''
        delete formErrors.value.areaId
      }
    }
  }
)

watch(
  () => props.isOpen,
  async (open) => {
    if (open) {
      formErrors.value = {}
      searchAreaQuery.value = ''
      const fechaCese = props.vinculo?.fecha_salida
        ? String(props.vinculo.fecha_salida).slice(0, 10)
        : getTodayDateString()
      formData.value = {
        tipoDocumento: tiposDocumento.value[0]?.id || '',
        areaId: '',
        numeroDocumento: '',
        añoDocumento: new Date().getFullYear(),
        fecha: esDocSalida.value ? fechaCese : getTodayDateString(),
        fechaValida: '',
        descripcion: textos.value.descripcionDefault,
      }
      await loadCatalogos()
      if (esSunat.value) {
        formData.value.numeroDocumento = ''
        formData.value.fechaValida = ''
        formData.value.areaId = ''
        formData.value.descripcion = 'Registrado desde la SUNAT'
      }
    }
  },
)

const validateForm = (): boolean => {
  const errors: Record<string, string> = {}

  if (!props.vinculo?.id) {
    errors.general = 'No se ha seleccionado un vínculo laboral válido para registrar la renuncia.'
  }

  if (!formData.value.tipoDocumento) {
    errors.tipoDocumento = 'Seleccione el tipo de documento.'
  }

  if (necesitaArea.value && (!formData.value.areaId || Number(formData.value.areaId) <= 0)) {
    errors.areaId = 'El área es requerida para este tipo de documento.'
  }

  if (!esSunat.value) {
    const num = Number(formData.value.numeroDocumento)
    if (!formData.value.numeroDocumento || isNaN(num) || num <= 0) {
      errors.numeroDocumento = 'Ingrese un número de documento válido y mayor a cero.'
    }

    const anio = Number(formData.value.añoDocumento)
    if (!formData.value.añoDocumento || isNaN(anio) || anio < 1990 || anio > 2050) {
      errors.añoDocumento = 'Ingrese un año válido (entre 1990 y 2050).'
    }
  }

  if (!formData.value.fecha || !formData.value.fecha.trim()) {
    errors.fecha = esDocSalida.value
      ? 'La fecha de cese es obligatoria.'
      : 'La fecha de renuncia o cese es obligatoria.'
  }

  if (!formData.value.descripcion || !formData.value.descripcion.trim()) {
    errors.descripcion = 'La descripción o motivo es obligatoria.'
  }

  formErrors.value = errors
  return Object.keys(errors).length === 0
}

const handleClose = () => {
  if (props.isSaving) return
  emit('close')
}

const handleSubmit = () => {
  if (!validateForm() || !props.vinculo?.id) return

  const payload: RenunciaPayload = {
    id: props.vinculo.id,
    tipoDocumento: String(formData.value.tipoDocumento),
    areaId: necesitaArea.value ? Number(formData.value.areaId) : null,
    numeroDocumento: esSunat.value ? null : Number(formData.value.numeroDocumento),
    añoDocumento: esSunat.value ? null : Number(formData.value.añoDocumento),
    fecha: formData.value.fecha.trim(),
    fechaValida: esSunat.value ? null : (formData.value.fechaValida.trim() ? formData.value.fechaValida.trim() : null),
    descripcion: formData.value.descripcion.trim(),
  }

  emit('save', payload)
}
</script>

<template>
  <Modal :is-open="isOpen" @close="handleClose" :title="textos.titulo" :subtitle="textos.subtitulo" size="xl">

      <div class="p-4 overflow-y-auto space-y-4 flex-1">
        <div
          v-if="formErrors.general"
          class="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-meta flex items-center gap-2"
        >
          <IconAlertTriangle class="size-4 shrink-0" />
          <span>{{ formErrors.general }}</span>
        </div>

        <div
          v-if="esDocSalida"
          class="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-300 text-meta flex items-start gap-2"
        >
          <IconAlertTriangle class="size-4 shrink-0 mt-0.5" />
          <span>
            Este vínculo figura como concluido pero sin documento de salida. Al registrarlo, el vínculo
            quedará en estado <strong>inactivo</strong> y la plaza se liberará.
          </span>
        </div>

        <div v-if="vinculo" class="p-3.5 rounded-xl bg-muted/40 border border-border/80 space-y-2.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2 min-w-0">
              <span class="font-bold text-foreground text-meta truncate">{{ servidorNombre || 'Servidor' }}</span>
              <span v-if="servidorDni" class="font-mono text-muted-foreground text-micro">
                (DNI {{ servidorDni }})
              </span>
            </div>
            <Badge variant="warning" size="xs">{{ textos.badge }}</Badge>
          </div>

          <div
            class="grid grid-cols-[repeat(auto-fit,minmax(14rem,1fr))] gap-2 text-micro text-muted-foreground pt-1 border-t border-border/60"
          >
            <div class="flex items-center gap-1.5 truncate">
              <IconBriefcase class="size-3.5 text-muted-foreground shrink-0" />
              <span class="font-medium text-foreground truncate">{{ vinculo.cargo }}</span>
            </div>
            <div class="flex items-center gap-1.5 truncate">
              <IconBuildingSkyscraper class="size-3.5 text-muted-foreground shrink-0" />
              <span class="truncate">{{ vinculo.area }}</span>
            </div>
            <div class="flex items-center gap-1.5 truncate">
              <IconId class="size-3.5 text-muted-foreground shrink-0" />
              <span>{{ vinculo.regimen }} &bull; {{ vinculo.codigo ? `Plaza ${vinculo.codigo}` : 'Sin plaza' }}</span>
            </div>
            <div class="flex items-center gap-1.5 truncate">
              <IconCalendar class="size-3.5 text-muted-foreground shrink-0" />
              <span>Ingreso: {{ formatDate(vinculo.fecha_ingreso) }}</span>
            </div>
          </div>
        </div>

        <form id="renuncia-form" class="space-y-4" @submit.prevent="handleSubmit">
          <div class="grid grid-cols-[repeat(auto-fit,minmax(14rem,1fr))] gap-3">
            <div class="space-y-1">
              <label for="renuncia-tipo-doc" class="hs-label">
                Tipo de Documento <span class="text-rose-500">*</span>
              </label>
              <select
                id="renuncia-tipo-doc"
                v-model="formData.tipoDocumento"
                :disabled="isLoadingCatalogos || isSaving"
                class="hs-input px-2.5"
                :class="formErrors.tipoDocumento ? 'border-destructive' : ''"
              >
                <option v-if="isLoadingCatalogos" disabled value="">
                  Cargando tipos de documentos...
                </option>
                <option v-for="t in tiposDocumento" :key="t.id" :value="t.id">
                  {{ t.nombre }}
                </option>
              </select>
              <p v-if="formErrors.tipoDocumento" class="text-micro text-destructive font-medium">
                {{ formErrors.tipoDocumento }}
              </p>
            </div>

            <div v-if="!esSunat" class="space-y-1">
              <label for="renuncia-num-doc" class="hs-label">
                Número de Documento <span class="text-rose-500">*</span>
              </label>
              <input
                id="renuncia-num-doc"
                v-model.number="formData.numeroDocumento"
                type="number"
                min="1"
                step="1"
                placeholder="Ej. 456"
                :disabled="isSaving"
                class="hs-input px-2.5 font-mono"
                :class="formErrors.numeroDocumento ? 'border-destructive' : ''"
              />
              <p v-if="formErrors.numeroDocumento" class="text-micro text-destructive font-medium">
                {{ formErrors.numeroDocumento }}
              </p>
            </div>

            <div v-if="!esSunat" class="space-y-1">
              <label for="renuncia-anio-doc" class="hs-label">
                Año <span class="text-rose-500">*</span>
              </label>
              <input
                id="renuncia-anio-doc"
                v-model.number="formData.añoDocumento"
                type="number"
                min="1990"
                max="2050"
                step="1"
                :disabled="isSaving"
                class="hs-input px-2.5 font-mono"
                :class="formErrors.añoDocumento ? 'border-destructive' : ''"
              />
              <p v-if="formErrors.añoDocumento" class="text-micro text-destructive font-medium">
                {{ formErrors.añoDocumento }}
              </p>
            </div>
          </div>

          <div
            v-if="esSunat"
            class="p-2.5 rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-700 dark:text-blue-300 text-micro flex items-center gap-2"
          >
            <IconCheck class="size-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
            <span>
              Documento SUNAT: no requiere numeración oficial, año ni fecha válida complementaria.
            </span>
          </div>

          <div v-if="necesitaArea" class="space-y-2 p-3 rounded-xl bg-muted/20 border border-border/70">
            <div class="flex items-center justify-between">
              <label for="renuncia-buscar-area" class="hs-label flex items-center gap-1.5">
                <IconBuildingSkyscraper class="size-3.5 text-muted-foreground" />
                Área de Emisión del Documento
                <span class="text-rose-500">*</span>
              </label>
              <Badge variant="secondary" size="xs">Requerido</Badge>
            </div>

            <div class="relative">
              <IconSearch class="size-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                id="renuncia-buscar-area"
                v-model="searchAreaQuery"
                type="text"
                placeholder="Buscar área por nombre o sigla (ej. Gerencia, Recursos)..."
                :disabled="isLoadingCatalogos || isSaving"
                class="hs-input pl-8 pr-3"
              />
            </div>

            <select
              id="renuncia-area-select"
              v-model="formData.areaId"
              :disabled="isLoadingCatalogos || isSaving"
              class="hs-input px-2.5"
              :class="formErrors.areaId ? 'border-destructive' : ''"
            >
              <option value="" disabled>Seleccione el área del documento...</option>
              <option
                v-for="area in areasFiltradas"
                :key="area.id"
                :value="area.id"
              >
                {{ area.nombre }} {{ area.sigla ? `(${area.sigla})` : '' }}
              </option>
            </select>

            <div v-if="areaSeleccionada" class="text-micro text-muted-foreground flex items-center gap-1.5">
              <IconCheck class="size-3.5 text-emerald-500 shrink-0" />
              <span>
                Área seleccionada:
                <strong class="text-foreground">{{ areaSeleccionada.nombre }}</strong>
                <span v-if="areaSeleccionada.sigla"> ({{ areaSeleccionada.sigla }})</span>
              </span>
            </div>

            <p v-if="formErrors.areaId" class="text-micro text-destructive font-medium">
              {{ formErrors.areaId }}
            </p>
          </div>

          <div
            v-else-if="formData.tipoDocumento && !esSunat"
            class="p-2.5 rounded-lg bg-muted/40 border border-border/60 text-muted-foreground text-micro flex items-center gap-2"
          >
            <IconCheck class="size-3.5 text-emerald-500 shrink-0" />
            <span>
              Este tipo de documento (ID {{ formData.tipoDocumento }}) está exento de asignación de área.
            </span>
          </div>

          <div class="grid grid-cols-[repeat(auto-fit,minmax(14rem,1fr))] gap-3">
            <div class="space-y-1">
              <label for="renuncia-fecha" class="hs-label">
                {{ textos.labelFecha }} <span class="text-rose-500">*</span>
              </label>
              <input
                id="renuncia-fecha"
                v-model="formData.fecha"
                type="date"
                :disabled="isSaving"
                class="hs-input px-2.5 font-mono"
                :class="formErrors.fecha ? 'border-destructive' : ''"
              />
              <p v-if="formErrors.fecha" class="text-micro text-destructive font-medium">
                {{ formErrors.fecha }}
              </p>
            </div>

            <div v-if="!esSunat" class="space-y-1">
              <label for="renuncia-fecha-valida" class="hs-label">
                Fecha Válida <span class="text-muted-foreground font-normal">(Opcional)</span>
              </label>
              <input
                id="renuncia-fecha-valida"
                v-model="formData.fechaValida"
                type="date"
                :disabled="isSaving"
                class="hs-input px-2.5 font-mono"
              />
            </div>
          </div>

          <div class="space-y-1.5">
            <div class="flex items-center justify-between">
              <label for="renuncia-descripcion" class="hs-label">
                Descripción / Motivo <span class="text-rose-500">*</span>
              </label>
              <span v-if="esSunat" class="text-micro text-muted-foreground font-medium">
                Bloqueado para SUNAT
              </span>
            </div>

            <textarea
              id="renuncia-descripcion"
              v-model="formData.descripcion"
              rows="2"
              placeholder="Indique los detalles o justificación de la renuncia o término de funciones..."
              :disabled="isSaving || esSunat"
              :readonly="esSunat"
              class="hs-input resize-none disabled:bg-muted/50 disabled:text-muted-foreground disabled:cursor-not-allowed"
              :class="formErrors.descripcion ? 'border-destructive' : ''"
            ></textarea>
            <p v-if="formErrors.descripcion" class="text-micro text-destructive font-medium">
              {{ formErrors.descripcion }}
            </p>
          </div>
        </form>
      </div>
    <template #footer>
        <Button
          variant="outline"
          size="sm"
          type="button"
          :disabled="isSaving"
          @click="handleClose"
        >
          Cancelar
        </Button>
        <Button
          :variant="esDocSalida ? 'primary' : 'danger'"
          size="sm"
          type="submit"
          form="renuncia-form"
          class="gap-1.5 shadow-xs cursor-pointer"
          :disabled="isSaving"
        >
          <IconFileCheck v-if="esDocSalida" class="size-3.5" />
          <IconFileX v-else class="size-3.5" />
          <span>{{ isSaving ? textos.accionCargando : textos.accion }}</span>
        </Button>
    </template>
  </Modal>
</template>
