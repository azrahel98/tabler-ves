<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch, defineAsyncComponent } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from '@/components/ui/button/Button.vue'
import PerfilHeader from '@/components/perfil/general/PerfilHeader.vue'
import PerfilInfoContacto from '@/components/perfil/general/PerfilInfoContacto.vue'
import PerfilSearchModal from '@/components/perfil/general/PerfilSearchModal.vue'
import PerfilEditModal from '@/components/perfil/general/PerfilEditModal.vue'
import PerfilContactoEmergenciaModal, { type ContactoEmergenciaForm } from '@/components/perfil/general/PerfilContactoEmergenciaModal.vue'
import PerfilVinculoActualCard from '@/components/perfil/vinculos/PerfilVinculoActualCard.vue'
import { useAuthStore } from '@/stores/auth'
import PerfilHistorialCard from '@/components/perfil/historial/PerfilHistorialCard.vue'
import PerfilHistorialVinculosCard from '@/components/perfil/vinculos/PerfilHistorialVinculosCard.vue'
import PerfilEventoModal from '@/components/perfil/vinculos/PerfilEventoModal.vue'
import PerfilLegajoCard from '@/components/perfil/legajo/PerfilLegajoCard.vue'
import PerfilDocumentoModal from '@/components/perfil/legajo/PerfilDocumentoModal.vue'
import PerfilGradosCard from '@/components/perfil/grados/PerfilGradosCard.vue'
import PerfilBancoCard from '@/components/perfil/banco/PerfilBancoCard.vue'

const PerfilEventosDrawer = defineAsyncComponent(() => import('@/components/perfil/vinculos/PerfilEventosDrawer.vue'))
const PerfilRenunciaModal = defineAsyncComponent(() => import('@/components/perfil/vinculos/PerfilRenunciaModal.vue'))
const PerfilDocumentoDrawer = defineAsyncComponent(() => import('@/components/perfil/legajo/PerfilDocumentoDrawer.vue'))
const PerfilDocumentoVisorModal = defineAsyncComponent(() => import('@/components/perfil/legajo/PerfilDocumentoVisorModal.vue'))
const PerfilSubirArchivoModal = defineAsyncComponent(() => import('@/components/perfil/legajo/PerfilSubirArchivoModal.vue'))
const PerfilVincularUrlModal = defineAsyncComponent(() => import('@/components/perfil/legajo/PerfilVincularUrlModal.vue'))
const PerfilEliminarVinculoModal = defineAsyncComponent(() => import('@/components/perfil/vinculos/PerfilEliminarVinculoModal.vue'))
const PerfilEliminarArchivoModal = defineAsyncComponent(() => import('@/components/perfil/legajo/PerfilEliminarArchivoModal.vue'))
import {
  fetchPersonalPerfil,
  fetchPersonalBanco,
  fetchPersonalGrados,
  fetchPersonalContacto,
  fetchPersonalVinculos,
  fetchPersonalArchivos,
  fetchPersonalDocumentos,
  fetchEventosVinculo,
  upsertEventoVinculo,
  updatePersonalPerfil,
  registrarRenunciaPorVinculo,
  guardarContactoEmergencia,
  eliminarContactoEmergencia,
  eliminarVinculo,
  crearDocumento,
  registrarUrlArchivo,
  uploadArchivoLegajo,
  eliminarArchivoLegajo,
  eliminarEventoVinculo,
  type PersonalPerfil,
  type PersonalBanco,
  type PersonalGrado,
  type PersonalContacto,
  type PersonalVinculo,
  type PersonalArchivo,
  type PersonalDocumento,
  type EventoVinculoDetalle,
  type EventoVinculoPayload,
  type RenunciaPayload,
  type DocumentoData,
  type RegistrarUrlPayload,
} from '@/services/personal'
import { swr, peek, TTL_CORTO } from '@/services/cache'
import {
  type DocumentoVinculoInfo,
  type TipoDocumentoVinculo,
} from '@/components/perfil/types'
import {
  IconUser,
  IconSearch,
  IconAlertCircle,
  IconRefresh,
} from '@tabler/icons-vue'
import { useToastStore } from '@/stores/toast'

const route = useRoute()
const router = useRouter()
const toast = useToastStore()

const currentDni = ref<string>('45892134')
const isLoading = ref<boolean>(true)
const loadError = ref<string | null>(null)
const authStore = useAuthStore()
const esAdmin = computed(() => authStore.user?.role?.toUpperCase() === 'ADMIN')
const activeTab = ref<'perfil' | 'vinculos' | 'legajo' | 'grados' | 'banco' | 'historial'>('perfil')

const perfil = ref<PersonalPerfil | null>(null)
const banco = ref<PersonalBanco | null>(null)
const grados = ref<PersonalGrado[]>([])
const contacto = ref<PersonalContacto | null>(null)
const vinculos = ref<PersonalVinculo[]>([])
const archivos = ref<PersonalArchivo[]>([])
const documentos = ref<PersonalDocumento[]>([])

const isSearchModalOpen = ref<boolean>(false)
const isEditModalOpen = ref<boolean>(false)
const isContactoModalOpen = ref<boolean>(false)
const isSavingContacto = ref<boolean>(false)
const isDeletingContacto = ref<boolean>(false)
const isRenunciaModalOpen = ref<boolean>(false)
const modoRenuncia = ref<'renuncia' | 'docSalida'>('renuncia')
const isDocumentoModalOpen = ref<boolean>(false)
const isVincularUrlModalOpen = ref<boolean>(false)
const isSubirArchivoModalOpen = ref<boolean>(false)
const isEliminarArchivoModalOpen = ref<boolean>(false)
const archivoAEliminar = ref<PersonalArchivo | null>(null)
const documentoAVincular = ref<PersonalDocumento | null>(null)
const vinculoARenunciar = ref<PersonalVinculo | null>(null)
const vinculoAEliminar = ref<PersonalVinculo | null>(null)
const isEliminarVinculoModalOpen = ref<boolean>(false)
const isDeletingVinculo = ref<boolean>(false)
const isSaving = ref<boolean>(false)
const isSavingRenuncia = ref<boolean>(false)
const isSavingDocumento = ref<boolean>(false)
const isSavingVincular = ref<boolean>(false)
const isSavingSubirArchivo = ref<boolean>(false)
const isDeletingArchivo = ref<boolean>(false)
const copiedField = ref<string | null>(null)

const isDocumentoDrawerOpen = ref<boolean>(false)
const documentoDrawerInfo = ref<DocumentoVinculoInfo | null>(null)
const isDeletingEvento = ref<boolean>(false)

const isEventosDrawerOpen = ref<boolean>(false)
const eventosVinculoSeleccionado = ref<EventoVinculoDetalle[]>([])
const eventosVinculoActivo = ref<EventoVinculoDetalle[]>([])
const vinculoParaEventos = ref<PersonalVinculo | null>(null)
const isLoadingEventos = ref<boolean>(false)

const isEventoModalOpen = ref<boolean>(false)
const eventoAEditar = ref<EventoVinculoDetalle | null>(null)
const isSavingEvento = ref<boolean>(false)

const isVisorOpen = ref<boolean>(false)
const archivoSeleccionadoVisor = ref<PersonalArchivo | null>(null)
const tituloVisor = ref<string>('')

const archivoAsociadoAlDrawer = computed(() => {
  if (!documentoDrawerInfo.value?.documentoId) return null
  return archivos.value.find((a) => a.documento_id === documentoDrawerInfo.value?.documentoId) || null
})

const vinculoActivo = computed(() => {
  const validos = vinculos.value.filter((v) => v.origen !== 'SUNAT')
  return validos.find((v) => v.estado.toLowerCase() === 'activo') || validos[0] || null
})

const copyToClipboard = async (text: string, fieldId: string) => {
  try {
    await navigator.clipboard.writeText(text)
    copiedField.value = fieldId
    setTimeout(() => {
      copiedField.value = null
    }, 2000)
  } catch {}
}

interface LegajoCompleto {
  perfil: PersonalPerfil
  banco: PersonalBanco | null
  grados: PersonalGrado[]
  contacto: PersonalContacto | null
  vinculos: PersonalVinculo[]
  archivos: PersonalArchivo[]
  documentos: PersonalDocumento[]
  eventosVinculoActivo: EventoVinculoDetalle[]
}

const pedirLegajo = async (dni: string): Promise<LegajoCompleto> => {
  const [p, b, g, c, v, a, d] = await Promise.all([
    fetchPersonalPerfil(dni),
    fetchPersonalBanco(dni),
    fetchPersonalGrados(dni),
    fetchPersonalContacto(dni),
    fetchPersonalVinculos(dni),
    fetchPersonalArchivos(dni),
    fetchPersonalDocumentos(dni),
  ])

  const vActivo =
    v.filter((item) => item.origen !== 'SUNAT').find((item) => item.estado.toLowerCase() === 'activo') ||
    v.filter((item) => item.origen !== 'SUNAT')[0] ||
    null

  let eventos: EventoVinculoDetalle[] = []
  if (vActivo?.eventos) eventos = vActivo.eventos
  else if (vActivo?.id) eventos = await fetchEventosVinculo(vActivo.id)

  return {
    perfil: p,
    banco: b,
    grados: g,
    contacto: c,
    vinculos: v,
    archivos: a,
    documentos: d,
    eventosVinculoActivo: eventos,
  }
}

const aplicarLegajo = (l: LegajoCompleto) => {
  perfil.value = l.perfil
  banco.value = l.banco
  grados.value = l.grados
  contacto.value = l.contacto
  vinculos.value = l.vinculos
  archivos.value = l.archivos
  documentos.value = l.documentos
  eventosVinculoActivo.value = l.eventosVinculoActivo
}

const loadWorkerData = async (dni: string) => {
  const clave = `legajo:${dni}`
  // Volver a un legajo ya consultado (o al que se venía) se pinta al instante
  // y la revalidación llega por detrás, sin esqueleto de carga de por medio.
  isLoading.value = !peek<LegajoCompleto>(clave)
  loadError.value = null
  currentDni.value = dni
  try {
    aplicarLegajo(
      await swr(clave, () => pedirLegajo(dni), {
        ttl: TTL_CORTO,
        onUpdate: (fresco) => {
          // Solo si el usuario sigue en ese mismo legajo.
          if (currentDni.value === dni) aplicarLegajo(fresco)
        },
      }),
    )
  } catch (err) {
    loadError.value = err instanceof Error ? err.message : 'No se pudo conectar con el servicio de legajo digital. Verifique la conexión con el servidor.'
  } finally {
    isLoading.value = false
  }
}

const getDniFromRoute = () => {
  const param = route.params.dni
  if (param && typeof param === 'string') return param
  const query = route.query.dni
  if (query && typeof query === 'string') return query
  return ''
}

const selectWorker = (dni: string) => {
  router.push({ name: 'perfil', params: { dni } })
  loadWorkerData(dni)
}

const onGuardarContacto = async (form: ContactoEmergenciaForm) => {
  isSavingContacto.value = true
  try {
    await guardarContactoEmergencia({
      persona_dni: currentDni.value,
      nombre: form.nombre,
      relacion: form.relacion,
      telefono: form.telefono || null,
    })
    contacto.value = await fetchPersonalContacto(currentDni.value)
    isContactoModalOpen.value = false
    toast.success('Contacto de emergencia guardado.')
  } catch (err) {
    toast.error(err instanceof Error ? err.message : 'No se pudo guardar el contacto de emergencia.')
  } finally {
    isSavingContacto.value = false
  }
}

const onEliminarContacto = async () => {
  isDeletingContacto.value = true
  try {
    await eliminarContactoEmergencia(currentDni.value)
    contacto.value = null
    isContactoModalOpen.value = false
    toast.success('Contacto de emergencia eliminado.')
  } catch (err) {
    toast.error(err instanceof Error ? err.message : 'No se pudo eliminar el contacto de emergencia.')
  } finally {
    isDeletingContacto.value = false
  }
}

const onSavePerfil = async (form: PersonalPerfil) => {
  isSaving.value = true
  try {
    const ok = await updatePersonalPerfil(form)
    if (ok) {
      perfil.value = { ...form }
      isEditModalOpen.value = false
      toast.success('Ficha del servidor actualizada con éxito.')
    } else {
      toast.error('No fue posible guardar los cambios. Intente nuevamente.')
    }
  } catch (err) {
    toast.error(err instanceof Error ? err.message : 'Error al comunicarse con el servicio.')
  } finally {
    isSaving.value = false
  }
}

const abrirModalRenuncia = (vinculo: PersonalVinculo) => {
  modoRenuncia.value = 'renuncia'
  vinculoARenunciar.value = vinculo
  isRenunciaModalOpen.value = true
}

// Vínculo ya concluido al que solo le falta el documento de salida: mismo
// formulario y endpoint, que deja el vínculo en estado inactivo.
const abrirModalDocSalida = (vinculo: PersonalVinculo) => {
  modoRenuncia.value = 'docSalida'
  vinculoARenunciar.value = vinculo
  isRenunciaModalOpen.value = true
}

const abrirModalEliminarVinculo = (vinculo: PersonalVinculo) => {
  vinculoAEliminar.value = vinculo
  isEliminarVinculoModalOpen.value = true
}

const onConfirmarEliminarVinculo = async () => {
  if (!vinculoAEliminar.value) return
  isDeletingVinculo.value = true
  try {
    await eliminarVinculo(vinculoAEliminar.value.id)
    isEliminarVinculoModalOpen.value = false
    toast.success('Vínculo laboral eliminado correctamente.')
    await loadWorkerData(currentDni.value)
  } catch (err) {
    toast.error(err instanceof Error ? err.message : 'Error al eliminar el vínculo.')
  } finally {
    isDeletingVinculo.value = false
  }
}

const onSaveRenuncia = async (payload: RenunciaPayload) => {
  isSavingRenuncia.value = true
  try {
    const res = await registrarRenunciaPorVinculo(payload)
    isRenunciaModalOpen.value = false
    const msg = modoRenuncia.value === 'docSalida'
      ? res?.documento
        ? `Documento de salida ${res.documento} registrado. El vínculo quedó inactivo.`
        : 'Documento de salida registrado. El vínculo quedó inactivo.'
      : res?.documento
        ? `Renuncia registrada con documento ${res.documento}.`
        : 'Renuncia del vínculo registrada con éxito.'
    toast.success(msg)
    await loadWorkerData(currentDni.value)
  } catch (err) {
    toast.error(
      err instanceof Error
        ? err.message
        : modoRenuncia.value === 'docSalida'
          ? 'Error al registrar el documento de salida.'
          : 'Error al registrar la renuncia.',
    )
  } finally {
    isSavingRenuncia.value = false
  }
}

const onSaveDocumento = async (data: DocumentoData) => {
  isSavingDocumento.value = true
  try {
    const res = await crearDocumento({
      dni: currentDni.value,
      documento: data,
    })
    isDocumentoModalOpen.value = false
    toast.success(`Documento registrado con éxito (ID ${res.id}).`)
    documentos.value = await fetchPersonalDocumentos(currentDni.value)
  } catch (err) {
    toast.error(err instanceof Error ? err.message : 'Error al registrar el documento.')
  } finally {
    isSavingDocumento.value = false
  }
}

const onAbrirVincularUrl = (doc: PersonalDocumento) => {
  documentoAVincular.value = doc
  isVincularUrlModalOpen.value = true
}

const onSaveVincularUrl = async (payload: RegistrarUrlPayload) => {
  isSavingVincular.value = true
  try {
    await registrarUrlArchivo(payload)
    isVincularUrlModalOpen.value = false
    toast.success('PDF vinculado exitosamente al documento.')
    archivos.value = await fetchPersonalArchivos(currentDni.value)
  } catch (err) {
    toast.error(err instanceof Error ? err.message : 'Error al vincular el PDF.')
  } finally {
    isSavingVincular.value = false
  }
}

const onUploadFile = async ({
  file,
  customName,
  documentoId,
}: {
  file: File
  customName: string
  documentoId: number | null
}) => {
  isSavingSubirArchivo.value = true
  try {
    const formData = new FormData()
    formData.append('dni_asociado', currentDni.value)
    const nameToUse = customName || file.name
    formData.append('file', file, nameToUse)
    if (documentoId) {
      formData.append('documento_id', String(documentoId))
    }
    await uploadArchivoLegajo(formData)
    isSubirArchivoModalOpen.value = false
    toast.success('Archivo PDF subido exitosamente al legajo.')
    archivos.value = await fetchPersonalArchivos(currentDni.value)
  } catch (err) {
    toast.error(err instanceof Error ? err.message : 'Error al subir el archivo PDF.')
  } finally {
    isSavingSubirArchivo.value = false
  }
}

const onUploadUrlFromModal = async (payload: RegistrarUrlPayload) => {
  isSavingSubirArchivo.value = true
  try {
    await registrarUrlArchivo(payload)
    isSubirArchivoModalOpen.value = false
    toast.success('Archivo registrado exitosamente en el legajo.')
    archivos.value = await fetchPersonalArchivos(currentDni.value)
  } catch (err) {
    toast.error(err instanceof Error ? err.message : 'Error al registrar el archivo.')
  } finally {
    isSavingSubirArchivo.value = false
  }
}

const onAbrirEliminarArchivo = (archivo: PersonalArchivo) => {
  archivoAEliminar.value = archivo
  isEliminarArchivoModalOpen.value = true
}

const onConfirmarEliminarArchivo = async () => {
  if (!archivoAEliminar.value) return
  isDeletingArchivo.value = true
  try {
    await eliminarArchivoLegajo(archivoAEliminar.value.id)
    isEliminarArchivoModalOpen.value = false
    toast.success('Archivo eliminado del legajo correctamente.')
    archivos.value = await fetchPersonalArchivos(currentDni.value)
  } catch (err) {
    toast.error(err instanceof Error ? err.message : 'Error al eliminar el archivo.')
  } finally {
    isDeletingArchivo.value = false
  }
}

const abrirDocumentoDrawer = (payload: { tipo: TipoDocumentoVinculo; vinculo: PersonalVinculo; evento?: EventoVinculoDetalle; doc?: 'inicio' | 'salida' }) => {
  const { tipo, vinculo, evento } = payload
  if (tipo === 'ingreso') {
    documentoDrawerInfo.value = {
      tipo: 'ingreso',
      titulo: 'Documento de Inicio / Ingreso',
      subtitulo: vinculo.cargo,
      tipoDocumentoNombre: vinculo.doc_ingreso,
      numeroDocumento: vinculo.numero_doc_ingreso,
      documentoId: vinculo.doc_ingreso_id,
      descripcion: vinculo.descrip_ingreso,
      fecha: vinculo.fecha_ingreso,
      vinculo,
    }
  } else if (tipo === 'salida') {
    documentoDrawerInfo.value = {
      tipo: 'salida',
      titulo: 'Documento de Salida',
      subtitulo: vinculo.cargo,
      tipoDocumentoNombre: vinculo.doc_salida,
      numeroDocumento: vinculo.numero_doc_salida,
      documentoId: vinculo.doc_salida_id,
      descripcion: vinculo.descrip_salida,
      fecha: vinculo.fecha_salida,
      vinculo,
    }
  } else {
    if (payload.doc === 'salida') {
      documentoDrawerInfo.value = {
        tipo: 'evento',
        titulo: 'Documento de Cierre del Evento',
        subtitulo: evento ? `${evento.tipo_evento} - ${vinculo.cargo}` : vinculo.cargo,
        tipoDocumentoNombre: evento?.tipo_doc_salida,
        numeroDocumento: evento?.numero_doc_salida,
        documentoId: evento?.doc_salida_id,
        descripcion: evento?.descrip_salida,
        fecha: evento?.fecha_salida,
        eventoId: evento?.id || vinculo.id_evento,
        tipoEvento: evento?.tipo_evento || vinculo.tipo_evento,
        estadoEvento: evento?.estado || vinculo.estado_evento,
        vinculo,
      }
    } else {
      documentoDrawerInfo.value = {
        tipo: 'evento',
        titulo: 'Documento de Evento',
        subtitulo: evento ? `${evento.tipo_evento} - ${vinculo.cargo}` : vinculo.cargo,
        tipoDocumentoNombre: evento?.tipo_doc_inicio || vinculo.doc_evento_tipo,
        numeroDocumento: evento?.numero_doc_inicio || vinculo.numero_doc_evento,
        documentoId: evento?.doc_inicio_id || vinculo.doc_evento_id,
        descripcion: evento?.descrip_inicio || (vinculo.tipo_evento ? `${vinculo.tipo_evento}${vinculo.estado_evento ? ` (${vinculo.estado_evento})` : ''}` : null),
        fecha: evento?.fecha_inicio || vinculo.fecha_evento,
        eventoId: evento?.id || vinculo.id_evento,
        tipoEvento: evento?.tipo_evento || vinculo.tipo_evento,
        estadoEvento: evento?.estado || vinculo.estado_evento,
        vinculo,
      }
    }
  }
  isDocumentoDrawerOpen.value = true
}

const onEliminarEvento = async (eventoId: number) => {
  isDeletingEvento.value = true
  try {
    await eliminarEventoVinculo(eventoId)
    isDocumentoDrawerOpen.value = false
    documentoDrawerInfo.value = null
    toast.success('Evento laboral eliminado exitosamente.')
    await loadWorkerData(currentDni.value)
  } catch (err) {
    toast.error(err instanceof Error ? err.message : 'Error al eliminar el evento de vínculo.')
  } finally {
    isDeletingEvento.value = false
  }
}

const onDocumentoActualizado = async (actualizado: {
  documentoId: number
  tipoDocumentoNombre: string
  numeroDocumento: string
  fecha: string
  descripcion: string
}) => {
  if (documentoDrawerInfo.value && documentoDrawerInfo.value.documentoId === actualizado.documentoId) {
    documentoDrawerInfo.value = {
      ...documentoDrawerInfo.value,
      tipoDocumentoNombre: actualizado.tipoDocumentoNombre,
      numeroDocumento: actualizado.numeroDocumento,
      fecha: actualizado.fecha,
      descripcion: actualizado.descripcion,
    }
  }
  await loadWorkerData(currentDni.value)
  if (isEventosDrawerOpen.value && vinculoParaEventos.value?.id) {
    eventosVinculoSeleccionado.value = await fetchEventosVinculo(vinculoParaEventos.value.id)
  }
}

const abrirVisorArchivo = (archivo: PersonalArchivo, titulo?: string) => {
  archivoSeleccionadoVisor.value = archivo
  tituloVisor.value = titulo || archivo.original_name
  isVisorOpen.value = true
}

const onAbrirEventosDrawer = async (vinculo: PersonalVinculo) => {
  vinculoParaEventos.value = vinculo
  isEventosDrawerOpen.value = true
  if (vinculo.eventos) {
    eventosVinculoSeleccionado.value = vinculo.eventos
    if (vinculo.id === vinculoActivo.value?.id) {
      eventosVinculoActivo.value = vinculo.eventos
    }
  }
  isLoadingEventos.value = !vinculo.eventos
  try {
    const evs = await fetchEventosVinculo(vinculo.id)
    eventosVinculoSeleccionado.value = evs
    vinculo.eventos = evs
    if (vinculo.id === vinculoActivo.value?.id) {
      eventosVinculoActivo.value = evs
    }
  } finally {
    isLoadingEventos.value = false
  }
}

const onAbrirCrearEvento = (vinculo?: PersonalVinculo) => {
  if (vinculo) {
    vinculoParaEventos.value = vinculo
  } else if (!vinculoParaEventos.value && vinculoActivo.value) {
    vinculoParaEventos.value = vinculoActivo.value
  }
  eventoAEditar.value = null
  isEventoModalOpen.value = true
}

const onAbrirEditarEvento = (evento: EventoVinculoDetalle) => {
  eventoAEditar.value = evento
  isEventoModalOpen.value = true
}

const onGuardarEvento = async (payload: EventoVinculoPayload) => {
  isSavingEvento.value = true
  try {
    await upsertEventoVinculo(payload)
    isEventoModalOpen.value = false
    eventoAEditar.value = null
    toast.success(payload.id ? 'Evento laboral actualizado exitosamente.' : 'Evento laboral registrado exitosamente.')
    if (vinculoParaEventos.value) {
      eventosVinculoSeleccionado.value = await fetchEventosVinculo(vinculoParaEventos.value.id)
      if (vinculoParaEventos.value.id === vinculoActivo.value?.id) {
        eventosVinculoActivo.value = eventosVinculoSeleccionado.value
      }
    }
    await loadWorkerData(currentDni.value)
  } catch (err) {
    toast.error(err instanceof Error ? err.message : 'Error al guardar el evento de vínculo.')
  } finally {
    isSavingEvento.value = false
  }
}

const onEliminarEventoFromList = async (eventoId: number) => {
  isDeletingEvento.value = true
  try {
    await eliminarEventoVinculo(eventoId)
    toast.success('Evento laboral eliminado exitosamente.')
    if (vinculoParaEventos.value) {
      eventosVinculoSeleccionado.value = await fetchEventosVinculo(vinculoParaEventos.value.id)
      if (vinculoParaEventos.value.id === vinculoActivo.value?.id) {
        eventosVinculoActivo.value = eventosVinculoSeleccionado.value
      }
    }
    await loadWorkerData(currentDni.value)
  } catch (err) {
    toast.error(err instanceof Error ? err.message : 'Error al eliminar el evento de vínculo.')
  } finally {
    isDeletingEvento.value = false
  }
}

const handleKeyDown = (e: KeyboardEvent) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    isSearchModalOpen.value = true
  } else if (e.key === 'Escape') {
    if (isVisorOpen.value) {
      isVisorOpen.value = false
    } else if (isDocumentoDrawerOpen.value) {
      isDocumentoDrawerOpen.value = false
    } else if (isEditModalOpen.value) {
      isEditModalOpen.value = false
    } else if (isRenunciaModalOpen.value) {
      isRenunciaModalOpen.value = false
    } else if (isDocumentoModalOpen.value) {
      isDocumentoModalOpen.value = false
    } else if (isVincularUrlModalOpen.value) {
      isVincularUrlModalOpen.value = false
    } else if (isSubirArchivoModalOpen.value) {
      isSubirArchivoModalOpen.value = false
    } else if (isEliminarArchivoModalOpen.value) {
      isEliminarArchivoModalOpen.value = false
    } else if (isSearchModalOpen.value) {
      isSearchModalOpen.value = false
    }
  }
}

onMounted(() => {
  const targetDni = getDniFromRoute() || '45892134'
  loadWorkerData(targetDni)
  window.addEventListener('keydown', handleKeyDown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeyDown)
})

watch(
  () => [route.params.dni, route.query.dni],
  () => {
    const targetDni = getDniFromRoute()
    if (targetDni && targetDni !== currentDni.value) {
      loadWorkerData(targetDni)
    }
  },
)
</script>

<template>
  <div class="mx-auto w-full max-w-6xl space-y-4 px-4 pb-16">
    <div
      v-if="loadError"
      role="alert"
      class="p-4 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive flex items-center justify-between gap-3 text-meta"
    >
      <div class="flex items-center gap-2.5">
        <IconAlertCircle class="size-4.5 shrink-0" aria-hidden="true" />
        <div>
          <p class="font-semibold text-foreground">Error al cargar la información del servidor</p>
          <p class="text-muted-foreground mt-0.5">{{ loadError }}</p>
        </div>
      </div>
      <Button
        variant="outline"
        size="sm"
        class="gap-1.5 shrink-0 text-meta cursor-pointer"
        @click="loadWorkerData(currentDni)"
      >
        <IconRefresh class="size-3.5" aria-hidden="true" />
        <span>Reintentar</span>
      </Button>
    </div>

    <div v-if="isLoading" class="space-y-6 animate-pulse" aria-busy="true" aria-label="Cargando perfil del servidor">
      <div class="bg-card border border-border rounded-2xl overflow-hidden shadow-xs">
        <div class="border-b border-border bg-muted/20 px-6 py-3 flex justify-end">
          <div class="h-6 w-24 bg-muted rounded"></div>
        </div>
        <div class="p-6">
          <div class="flex flex-wrap items-center gap-4">
            <div class="size-18 rounded-2xl bg-muted/70 shrink-0"></div>
            <div class="space-y-2 flex-1">
              <div class="h-6 w-64 bg-muted rounded"></div>
              <div class="flex gap-2">
                <div class="h-6 w-24 bg-muted/50 rounded-md"></div>
                <div class="h-6 w-32 bg-muted/50 rounded-md"></div>
              </div>
            </div>
          </div>
          <div class="border-t border-border mt-6 pt-3 flex gap-3 overflow-hidden">
            <div class="h-8 w-28 bg-muted rounded"></div>
            <div class="h-8 w-28 bg-muted rounded"></div>
            <div class="h-8 w-28 bg-muted rounded"></div>
            <div class="h-8 w-28 bg-muted rounded"></div>
          </div>
        </div>
      </div>

      <div class="flex flex-wrap gap-6">
        <div class="basis-[16rem] grow min-w-0 space-y-6">
          <div class="h-80 bg-card border border-border rounded-2xl p-5"></div>
          <div class="h-44 bg-card border border-border rounded-2xl p-5"></div>
        </div>
        <div class="basis-[30rem] grow-[5] min-w-0 space-y-6">
          <div class="h-64 bg-card border border-border rounded-2xl p-6"></div>
          <div class="h-48 bg-card border border-border rounded-2xl p-6"></div>
        </div>
      </div>
    </div>

    <div
      v-else-if="!perfil && !loadError"
      class="text-center py-16 bg-card border border-border rounded-2xl p-8 space-y-3"
    >
      <IconUser class="size-12 mx-auto text-muted-foreground/40" />
      <h3 class="text-sm font-bold text-foreground">Ficha del servidor no encontrada</h3>
      <p class="text-meta text-muted-foreground max-w-sm mx-auto">
        No se encontró información registrada para el DNI solicitado. Puede buscar otro servidor en el sistema.
      </p>
      <Button size="sm" variant="primary" @click="isSearchModalOpen = true">
        <IconSearch class="size-3.5" />
        <span>Buscar Servidor Público</span>
      </Button>
    </div>

    <div v-else class="space-y-4">
      <PerfilHeader
        :perfil="perfil"
        :vinculo-activo="vinculoActivo"
        :current-dni="currentDni"
        :active-tab="activeTab"
        :vinculos-count="vinculos.length"
        :archivos-count="archivos.length"
        :grados-count="grados.length"
        :copied-field="copiedField"
        @update:active-tab="activeTab = $event"
        @open-edit-modal="isEditModalOpen = true"
        @registrar-renuncia="abrirModalRenuncia"
        @crear-evento="onAbrirCrearEvento"
        @copy-to-clipboard="copyToClipboard"
      />

      <div class="flex flex-col lg:flex-row lg:items-start gap-4">
        <aside class="lg:w-64 xl:w-72 shrink-0 bg-card border border-border rounded-xl shadow-xs p-3 sm:p-4">
          <PerfilInfoContacto
            :perfil="perfil"
            :contacto="contacto"
            :copied-field="copiedField"
            @open-edit-modal="isEditModalOpen = true"
            @open-contacto-modal="isContactoModalOpen = true"
            @copy-to-clipboard="copyToClipboard"
          />
        </aside>

        <div class="perfil-scope flex-1 min-w-0">
          <PerfilVinculoActualCard
            v-if="activeTab === 'perfil'"
            :vinculo-activo="vinculoActivo"
            :vinculos="vinculos"
            :cantidad-eventos="eventosVinculoActivo.length"
            @ver-historial="activeTab = 'vinculos'"
            @registrar-renuncia="abrirModalRenuncia"
            @ver-documento="abrirDocumentoDrawer"
            @ver-eventos="onAbrirEventosDrawer"
            @crear-evento="onAbrirCrearEvento"
          />

          <PerfilHistorialVinculosCard
            v-else-if="activeTab === 'vinculos'"
            :vinculos="vinculos"
            @registrar-renuncia="abrirModalRenuncia"
            @agregar-doc-salida="abrirModalDocSalida"
            @eliminar-vinculo="abrirModalEliminarVinculo"
            @ver-documento="abrirDocumentoDrawer"
            @ver-eventos="onAbrirEventosDrawer"
            @crear-evento="onAbrirCrearEvento"
          />

          <PerfilLegajoCard
            v-else-if="activeTab === 'legajo'"
            :archivos="archivos"
            :documentos="documentos"
            @nuevo-documento="isDocumentoModalOpen = true"
            @vincular-url="onAbrirVincularUrl"
            @subir-archivo="isSubirArchivoModalOpen = true"
            @eliminar-archivo="onAbrirEliminarArchivo"
            @abrir-visor="abrirVisorArchivo"
          />

          <PerfilGradosCard
            v-else-if="activeTab === 'grados'"
            :grados="grados"
          />

          <PerfilBancoCard
            v-else-if="activeTab === 'banco'"
            :banco="banco"
            :copied-field="copiedField"
            @copy-to-clipboard="copyToClipboard"
          />

          <PerfilHistorialCard
            v-else-if="activeTab === 'historial' && esAdmin"
            :dni="currentDni"
          />
        </div>
      </div>
    </div>

    <PerfilSearchModal
      :is-open="isSearchModalOpen"
      @close="isSearchModalOpen = false"
      @select-worker="selectWorker"
    />

    <PerfilContactoEmergenciaModal
      :is-open="isContactoModalOpen"
      :contacto="contacto"
      :is-saving="isSavingContacto"
      :is-deleting="isDeletingContacto"
      @close="isContactoModalOpen = false"
      @save="onGuardarContacto"
      @delete="onEliminarContacto"
    />

    <PerfilEditModal
      :is-open="isEditModalOpen"
      :perfil="perfil"
      :is-saving="isSaving"
      @close="isEditModalOpen = false"
      @save="onSavePerfil"
    />

    <PerfilRenunciaModal
      :is-open="isRenunciaModalOpen"
      :vinculo="vinculoARenunciar"
      :modo="modoRenuncia"
      :servidor-nombre="perfil?.nombre || ''"
      :servidor-dni="perfil?.dni || currentDni"
      :is-saving="isSavingRenuncia"
      @close="isRenunciaModalOpen = false"
      @save="onSaveRenuncia"
    />

    <PerfilDocumentoModal
      :is-open="isDocumentoModalOpen"
      :servidor-nombre="perfil?.nombre || ''"
      :servidor-dni="perfil?.dni || currentDni"
      :is-saving="isSavingDocumento"
      @close="isDocumentoModalOpen = false"
      @save="onSaveDocumento"
    />

    <PerfilVincularUrlModal
      :is-open="isVincularUrlModalOpen"
      :documento="documentoAVincular"
      :dni="currentDni"
      :is-saving="isSavingVincular"
      @close="isVincularUrlModalOpen = false"
      @save="onSaveVincularUrl"
    />

    <PerfilSubirArchivoModal
      :is-open="isSubirArchivoModalOpen"
      :dni="currentDni"
      :documentos="documentos"
      :archivos="archivos"
      :is-saving="isSavingSubirArchivo"
      @close="isSubirArchivoModalOpen = false"
      @upload-file="onUploadFile"
      @upload-url="onUploadUrlFromModal"
    />

    <PerfilEliminarVinculoModal
      :is-open="isEliminarVinculoModalOpen"
      :vinculo="vinculoAEliminar"
      :is-deleting="isDeletingVinculo"
      @close="isEliminarVinculoModalOpen = false"
      @confirm="onConfirmarEliminarVinculo"
    />

    <PerfilEliminarArchivoModal
      :is-open="isEliminarArchivoModalOpen"
      :archivo="archivoAEliminar"
      :is-deleting="isDeletingArchivo"
      @close="isEliminarArchivoModalOpen = false"
      @confirm="onConfirmarEliminarArchivo"
    />

    <PerfilDocumentoDrawer
      :is-open="isDocumentoDrawerOpen"
      :documento="documentoDrawerInfo"
      :archivo="archivoAsociadoAlDrawer"
      :is-deleting="isDeletingEvento"
      :dni="currentDni"
      @close="isDocumentoDrawerOpen = false"
      @eliminar-evento="onEliminarEvento"
      @abrir-visor="abrirVisorArchivo"
      @subir-archivo="isSubirArchivoModalOpen = true"
      @documento-actualizado="onDocumentoActualizado"
    />

    <PerfilEventosDrawer
      :is-open="isEventosDrawerOpen"
      :vinculo="vinculoParaEventos || vinculoActivo"
      :eventos="eventosVinculoSeleccionado"
      :is-loading="isLoadingEventos"
      :is-deleting="isDeletingEvento"
      @close="isEventosDrawerOpen = false"
      @crear-evento="onAbrirCrearEvento"
      @editar-evento="onAbrirEditarEvento"
      @eliminar-evento="onEliminarEventoFromList"
      @ver-documento="abrirDocumentoDrawer"
    />

    <PerfilEventoModal
      :is-open="isEventoModalOpen"
      :vinculo="vinculoParaEventos || vinculoActivo"
      :evento="eventoAEditar"
      :is-saving="isSavingEvento"
      @close="isEventoModalOpen = false"
      @save="onGuardarEvento"
    />

    <PerfilDocumentoVisorModal
      :is-open="isVisorOpen"
      :archivo="archivoSeleccionadoVisor"
      :titulo="tituloVisor"
      @close="isVisorOpen = false"
    />
  </div>
</template>
