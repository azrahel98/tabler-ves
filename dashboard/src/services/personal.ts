import { api, getApiBaseUrl } from './api'
import { swr, TTL_LARGO, TTL_MEDIO } from './cache'

/**
 * Las funciones de listado aceptan un onUpdate opcional: devuelven al
 * instante lo que haya en caché y, si estaba vencido, vuelven a llamar con los
 * datos frescos cuando la revalidación en segundo plano termina. La vista solo
 * tiene que pasar su propio setter.
 */
export type OnUpdate<T> = (data: T) => void

export interface PersonalPerfil {
  dni: string
  nombre: string
  telf: string | null
  direccion: string | null
  email: string | null
  ruc: string | null
  nacimiento: string | null
  sexo: string | null
  region: string | null
  distrito: string | null
}

export interface PersonalBanco {
  id: number
  numero_cuenta: string
  tipo_cuenta: string
  cci: string
  banco: string
  estado: number
  dni?: string
}

export interface PersonalGrado {
  id: number
  profesion: string
  universidad: string
  nivel_academico: string
  abrv: string
  dni: string
  fecha: string
}

export interface PersonalContacto {
  persona_dni: string
  nombre: string
  relacion: string
  telefono: string
}

export interface EventoVinculoDetalle {
  id: number
  vinculo_id: number
  tipo_evento: string
  estado?: string | null
  nueva_area_id?: number | null
  nueva_area?: string | null
  nuevo_cargo_id?: number | null
  nuevo_cargo?: string | null
  doc_inicio_id?: number | null
  tipo_doc_inicio?: string | null
  numero_doc_inicio?: string | null
  fecha_inicio?: string | null
  fecha_documento_inicio?: string | null
  descrip_inicio?: string | null
  doc_salida_id?: number | null
  tipo_doc_salida?: string | null
  numero_doc_salida?: string | null
  fecha_salida?: string | null
  fecha_documento_salida?: string | null
  descrip_salida?: string | null
  fecha_desde?: string | null
  fecha_hasta?: string | null
  estado_vigencia?: string | null
  dias_para_vencer?: number | null
}

export type EstadoVigenciaEvento = 'cerrado' | 'sin_fechas' | 'futuro' | 'vencido' | 'vigente'

const ESTADOS_VIGENCIA_VALIDOS = new Set<string>([
  'cerrado',
  'sin_fechas',
  'futuro',
  'vencido',
  'vigente',
])

function getHoyDateString(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function getEstadoVigencia(ev: EventoVinculoDetalle): EstadoVigenciaEvento {
  const estadoNormalizado = (ev.estado ?? '').toLowerCase().trim()
  const tieneDocSalida = Boolean(
    ev.doc_salida_id || ev.fecha_salida || (ev.numero_doc_salida && ev.numero_doc_salida.trim()),
  )
  if (tieneDocSalida || (estadoNormalizado && estadoNormalizado !== 'activo')) {
    return 'cerrado'
  }
  if (ev.estado_vigencia && ESTADOS_VIGENCIA_VALIDOS.has(ev.estado_vigencia)) {
    return ev.estado_vigencia as EstadoVigenciaEvento
  }
  if (!ev.fecha_desde && !ev.fecha_hasta) {
    return 'sin_fechas'
  }
  const hoy = getHoyDateString()
  if (ev.fecha_desde && ev.fecha_desde.substring(0, 10) > hoy) {
    return 'futuro'
  }
  if (ev.fecha_hasta && ev.fecha_hasta.substring(0, 10) < hoy) {
    return 'vencido'
  }
  return 'vigente'
}

export function getEstadoVigenciaLabel(estado: EstadoVigenciaEvento | string | null | undefined): string {
  switch (estado) {
    case 'cerrado':
      return 'Finalizado'
    case 'sin_fechas':
      return 'Activo'
    case 'futuro':
      return 'Programado'
    case 'vencido':
      return 'Vencido - pendiente de cierre'
    case 'vigente':
      return 'Activo'
    default:
      return '-'
  }
}

export function getDiasParaVencer(ev: EventoVinculoDetalle): number | null {
  if (typeof ev.dias_para_vencer === 'number') {
    return ev.dias_para_vencer
  }
  if (!ev.fecha_hasta) return null
  const hoy = getHoyDateString()
  const hasta = ev.fecha_hasta.substring(0, 10)
  const hastaDate = new Date(`${hasta}T00:00:00`)
  const hoyDate = new Date(`${hoy}T00:00:00`)
  const diffMs = hastaDate.getTime() - hoyDate.getTime()
  return Math.round(diffMs / (1000 * 60 * 60 * 24))
}

export function formatDiasParaVencer(dias: number): string {
  if (dias === 0) return 'vence hoy'
  if (dias === 1) return 'vence mañana'
  return 'vence en ' + dias + ' días'
}

export function getTipoEventoLabel(tipo: string | null | undefined): string {
  if (!tipo) return '-'
  const map: Record<string, string> = {
    rotacion: 'Rotación',
    destaque: 'Destaque',
    encargo_puesto: 'Encargo de Puesto',
    encargo_funciones: 'Encargo de Funciones',
    abandono: 'Abandono de Cargo',
    suspension: 'Suspensión',
    licencia: 'Licencia',
    vacaciones: 'Vacaciones',
    encargatura: 'Encargatura',
    otro: 'Otro Evento',
  }
  return map[tipo.toLowerCase()] || tipo
}

export interface PersonalVinculo {
  id: number
  dni: string
  area: string
  cargo: string
  regimen: string
  sueldo: number
  codigo: string
  estado: string
  fecha_ingreso: string
  fecha_salida: string | null
  sindicato: string | null
  tipo_evento: string | null
  estado_evento: string | null
  id_evento: number | null
  doc_ingreso_id?: number | null
  doc_ingreso?: string | null
  numero_doc_ingreso?: string | null
  descrip_ingreso?: string | null
  cargo_estructural?: string | null
  grupo_ocupacional?: string | null
  doc_salida_id?: number | null
  doc_salida?: string | null
  descrip_salida?: string | null
  numero_doc_salida?: string | null
  doc_evento_id?: number | null
  doc_evento_tipo?: string | null
  numero_doc_evento?: string | null
  fecha_evento?: string | null
  origen?: string
  eventos?: EventoVinculoDetalle[]
}

export interface PersonalArchivo {
  id: number
  documento_id: number | null
  dni_asociado: string
  original_name: string
  file_hash: string
  extension: string
  external_url: string | null
  usuario_subida: string
  fecha_subida: string
  size?: string
  access?: string
  access_members?: number
}

export interface PersonalDocumento {
  id: number
  sigla: string
  fecha: string
  descripcion: string
}

export interface PersonalSearchResult {
  nombre: string
  dni: string
  estado: string
  sexo: string
}

export function getFileDownloadUrl(hash: string): string {
  const baseUrl = getApiBaseUrl()
  return `${baseUrl}/fileserver/${hash}`
}

export async function fetchPersonalPerfil(dni: string): Promise<PersonalPerfil> {
  return await api<PersonalPerfil>(`/personal/perfil/${dni}`)
}

export async function fetchPersonalBanco(dni: string): Promise<PersonalBanco | null> {
  try {
    return await api<PersonalBanco | null>(`/personal/banco/${dni}`)
  } catch {
    return null
  }
}

export async function fetchPersonalGrados(dni: string): Promise<PersonalGrado[]> {
  try {
    return await api<PersonalGrado[]>(`/personal/grado/${dni}`)
  } catch {
    return []
  }
}

export async function fetchPersonalContacto(dni: string): Promise<PersonalContacto | null> {
  try {
    return await api<PersonalContacto | null>(`/personal/contacto/${dni}`)
  } catch {
    return null
  }
}

export async function fetchPersonalVinculos(dni: string): Promise<PersonalVinculo[]> {
  try {
    return await api<PersonalVinculo[]>(`/personal/vinculos/${dni}`)
  } catch {
    return []
  }
}

export async function fetchPersonalArchivos(dni: string): Promise<PersonalArchivo[]> {
  try {
    return await api<PersonalArchivo[]>(`/fileserver/archivos_por_dni/${dni}`)
  } catch {
    return []
  }
}

export async function fetchPersonalDocumentos(dni: string): Promise<PersonalDocumento[]> {
  try {
    return await api<PersonalDocumento[]>(`/fileserver/documentos/${dni}`)
  } catch {
    return []
  }
}

export async function buscarTrabajadores(
  nombre: string,
  signal?: AbortSignal,
): Promise<PersonalSearchResult[]> {
  try {
    return await api<PersonalSearchResult[]>('/personal/buscar', {
      query: { nombre },
      signal,
    })
  } catch (err: unknown) {
    if (signal?.aborted) {
      throw err
    }
    return []
  }
}

export async function buscarTrabajadoresActivos(
  nombre: string,
  signal?: AbortSignal,
): Promise<PersonalSearchResult[]> {
  const resultados = await buscarTrabajadores(nombre, signal)
  return resultados.filter((r) => r.estado?.toLowerCase() === 'activo')
}

export async function updatePersonalPerfil(perfil: PersonalPerfil): Promise<boolean> {
  await api('/personal/editar_por_dni', {
    method: 'PUT',
    body: perfil,
  })
  return true
}

export function getPersonalAvatarUrl(dni: string): string {
  const baseUrl = getApiBaseUrl()
  return `${baseUrl}/personal/avatar/${dni}`
}

export function formatMoneda(val: number | null | undefined): string {
  if (val === null || val === undefined) return 'S/ 0.00'
  return new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(val)
}

export type VinculoStatusType = 'success' | 'warning' | 'normal'

export function getVinculoStatusType(v: PersonalVinculo | null | undefined): VinculoStatusType {
  if (!v) return 'normal'
  if (v.estado?.toLowerCase() === 'activo') return 'success'
  const hasDocSalida = Boolean(
    (v.doc_salida && v.doc_salida.trim()) ||
    (v.numero_doc_salida && v.numero_doc_salida.trim())
  )
  return hasDocSalida ? 'normal' : 'warning'
}

export interface RenunciaPayload {
  id: number
  tipoDocumento: string
  areaId?: number | null
  numeroDocumento?: number | null
  añoDocumento?: number | null
  fecha: string
  fechaValida?: string | null
  descripcion: string
}

export interface RenunciaResponse {
  dni: string
  nombre: string
  estado: string
  fecha: string
  descripcion: string
  documento: string
}

export interface TipoDocumentoOption {
  id: number
  nombre: string
  sigla: string
}

export async function registrarRenunciaPorVinculo(payload: RenunciaPayload): Promise<RenunciaResponse> {
  return await api<RenunciaResponse>('/personal/renuncia_por_vinculo', {
    method: 'POST',
    body: payload,
  })
}

export async function fetchTiposDocumentos(): Promise<TipoDocumentoOption[]> {
  return swr('catalogo:tipos-documento', async () => {
    try {
      const data = await api<TipoDocumentoOption[]>('/api/dash/documentos')
      return Array.isArray(data) && data.length > 0 ? data : []
    } catch {
      return []
    }
  }, { ttl: TTL_LARGO })
}

export interface AreaOption {
  id: number
  nombre: string
  activo: boolean
  nivel: number
  sigla: string
}

export interface DocumentoData {
  tipoDocumento: string
  areaId: number | null
  numeroDocumento: number
  añoDocumento: number
  fecha: string
  fechaValida?: string | null
  descripcion: string
}

export interface CrearDocumentoPayload {
  dni?: string
  documento: DocumentoData
}

export interface CrearDocumentoResponse {
  message: string
  id: number
}

const TIPOS_SIN_AREA: readonly number[] = [6, 9]

export function requiereArea(tipoId: number | string): boolean {
  const parsed = Number(tipoId)
  return !TIPOS_SIN_AREA.includes(parsed)
}

export async function fetchAreas(): Promise<AreaOption[]> {
  return swr('catalogo:areas', async () => {
    try {
      const data = await api<AreaOption[]>('/personal/buscar_areas')
      return Array.isArray(data) ? data : []
    } catch {
      return []
    }
  }, { ttl: TTL_LARGO })
}

export async function crearDocumento(payload: CrearDocumentoPayload): Promise<CrearDocumentoResponse> {
  return await api<CrearDocumentoResponse>('/personal/crear_documento', {
    method: 'POST',
    body: payload,
  })
}

export interface DocumentoDetalle {
  id: number
  tipoDocumento: string | null
  areaId: number | null
  numeroDocumento: number | null
  añoDocumento: number | null
  fecha: string
  fechaDocumento?: string | null
  conv?: number | null
  descripcion: string
}

export interface EditarDocumentoPayload {
  dni: string
  documento: DocumentoData & { id: number }
}

export async function obtenerDocumentoPorId(id: number): Promise<DocumentoDetalle> {
  return await api<DocumentoDetalle>(`/personal/documento/${id}`)
}

export async function editarDocumento(payload: EditarDocumentoPayload): Promise<string> {
  return await api<string>('/personal/editar_documento', {
    method: 'PUT',
    body: payload,
  })
}

export interface RegistrarUrlPayload {
  dni_asociado: string
  original_name: string
  external_url: string
  documento_id?: number | null
}

export interface RegistrarUrlResponse {
  id: number
  original_name: string
  file_hash: string
  external_url: string
  extension: string
}

export async function registrarUrlArchivo(payload: RegistrarUrlPayload): Promise<RegistrarUrlResponse> {
  return await api<RegistrarUrlResponse>('/fileserver/registrar_url', {
    method: 'POST',
    body: payload,
  })
}

export interface UploadArchivoResponse {
  id: number
  original_name: string
  file_hash: string
  extension: string
}

export async function uploadArchivoLegajo(formData: FormData): Promise<UploadArchivoResponse[]> {
  return await api<UploadArchivoResponse[]>('/fileserver/upload', {
    method: 'POST',
    body: formData,
  })
}

export interface HistorialEntrada {
  dni: string
  operacion: string
  fecha: string
  nombre: string
  detalle:
    | {
        data?: unknown
        metadata?: { ip?: string; user_agent?: string }
      }
    | string
    | null
}

export interface HistorialPaginado {
  items: HistorialEntrada[]
  total: number
  page: number
  limit: number
  total_pages: number
}

export async function fetchHistorialPersona(dni: string, page = 1, limit = 8): Promise<HistorialPaginado> {
  return await api<HistorialPaginado>(
    `/api/dash/historial?dni=${encodeURIComponent(dni)}&page=${page}&limit=${limit}`,
  )
}

export interface ContactoEmergenciaPayload {
  persona_dni: string
  nombre: string
  relacion: string
  telefono: string | null
}

/** Alta y edición: el backend hace upsert (un contacto por persona). */
export async function guardarContactoEmergencia(payload: ContactoEmergenciaPayload): Promise<void> {
  await api('/personal/agregar_contacto', { method: 'POST', body: payload })
}

export async function eliminarContactoEmergencia(dni: string): Promise<void> {
  await api(`/personal/eliminar_contacto/${encodeURIComponent(dni)}`, { method: 'DELETE' })
}

export async function eliminarVinculo(id: number): Promise<void> {
  await api(`/personal/eliminar_vinculo/${id}`, { method: 'DELETE' })
}

export async function eliminarArchivoLegajo(id: number): Promise<boolean> {
  await api(`/fileserver/eliminar_archivo/${id}`, {
    method: 'DELETE',
  })
  return true
}

export async function eliminarEventoVinculo(id: number): Promise<boolean> {
  await api(`/personal/delete_evento_vinculo/${id}`, {
    method: 'DELETE',
  })
  return true
}

export interface CargoOption {
  id: number
  nombre: string
  activo: boolean
}


export interface EventoVinculoPayload {
  id?: number | null
  vinculo_id: number
  tipo_evento: string
  nueva_area_id?: number | null
  nuevo_cargo_id?: number | null
  documento_inicio?: DocumentoData | null
  documento_salida?: DocumentoData | null
  mismo_documento?: boolean | null
  estado?: string | null
  fecha_desde?: string | null
  fecha_hasta?: string | null
  encargado_dni?: string | null
  solo_datos?: boolean | null
}

export interface EncargoVigente {
  id: number
  tipo_evento: string
  fecha_desde: string | null
  fecha_hasta: string | null
  vinculo_id: number
  titular_dni: string | null
  titular_nombre: string | null
  encargado_dni: string | null
  encargado_nombre: string | null
  area_encargada: string | null
  cargo_encargado: string | null
  documento_numero: number | null
  documento_year: number | null
  documento_tipo: string | null
}

export async function fetchEncargosVigentes(): Promise<EncargoVigente[]> {
  return swr('encargos-vigentes', async () => {
    try {
      const data = await api<EncargoVigente[]>('/personal/encargos_vigentes')
      return Array.isArray(data) ? data : []
    } catch {
      return []
    }
  }, { ttl: TTL_MEDIO })
}

export async function fetchEventosVinculo(vinculoId: number): Promise<EventoVinculoDetalle[]> {
  try {
    const data = await api<EventoVinculoDetalle[]>(`/personal/eventos_vinculo/${vinculoId}`)
    return Array.isArray(data) ? data : []
  } catch {
    return []
  }
}

export async function upsertEventoVinculo(payload: EventoVinculoPayload): Promise<unknown> {
  return await api('/personal/upsert_evento_vinculo', {
    method: 'PUT',
    body: payload,
  })
}

export async function fetchCargos(): Promise<CargoOption[]> {
  return swr('catalogo:cargos', async () => {
    try {
      const data = await api<CargoOption[]>('/personal/buscar_cargos')
      return Array.isArray(data) ? data : []
    } catch {
      return []
    }
  }, { ttl: TTL_LARGO })
}

export interface RegimenCatalogo {
  id: number
  nombre: string
  decreto?: string | null
}

export async function fetchRegimenes(): Promise<RegimenCatalogo[]> {
  return swr('catalogo:regimenes', async () => {
    try {
      const data = await api<RegimenCatalogo[]>('/personal/buscar_regimenes')
      return Array.isArray(data) ? data : []
    } catch {
      return []
    }
  }, { ttl: TTL_LARGO })
}

export interface NuevoTrabajadorPersonal {
  dni: string
  nombre: string
  apaterno: string
  amaterno: string
  nacimiento: string
  sexo?: string | null
  telf?: string | null
  direccion?: string | null
  email?: string | null
  ruc?: string | null
  region?: string | null
  distrito?: string | null
}

export interface NuevoTrabajadorDocumento {
  tipoDocumento: string
  areaId?: number | null
  numeroDocumento: number
  añoDocumento: number
  fecha: string
  fechaValida?: string | null
  descripcion: string
}

export interface NuevoTrabajadorPayload {
  personal: NuevoTrabajadorPersonal
  documento: NuevoTrabajadorDocumento
  regimen: number
  cargo: number
  area: number
  sueldo: number
}

export interface VacanteOption {
  id?: number | null
  codigo: string
  area_id?: number | null
  area?: string | null
  cargo_id?: number | null
  cargo?: string | null
  sueldo?: number | null
  nombre?: string | null
}

export interface PlazaDetalleOption {
  codigo: string
  cargo_estructural?: string | null
  cargo_descripcion?: string | null
  grupo_ocupacional?: string | null
  grupo_descripcion?: string | null
  condicion?: string | null
  regimen_id: number
  regimen: string
}

export interface ReniecConsultaResult {
  dni: string
  nombre: string
  apaterno: string
  amaterno: string
  nacimiento: string
  sexo?: string | null
  telf?: string | null
  direccion?: string | null
  email?: string | null
  ruc?: string | null
  region?: string | null
  distrito?: string | null
}

export async function consultarDniReniec(dni: string): Promise<ReniecConsultaResult | null> {
  try {
    return await api<ReniecConsultaResult>(`/personal/consultar_dni/${dni}`)
  } catch {
    return null
  }
}

export async function fetchPlazasVacantes(): Promise<VacanteOption[]> {
  try {
    const data = await api<VacanteOption[]>('/personal/buscar_vacantes')
    return Array.isArray(data) ? data : []
  } catch {
    return []
  }
}

export async function fetchPlazaDetalle(codigo: string): Promise<PlazaDetalleOption | null> {
  try {
    return await api<PlazaDetalleOption>('/personal/buscar_por_plaza', {
      query: { codigo },
    })
  } catch {
    return null
  }
}

export async function registrarNuevoTrabajador(payload: NuevoTrabajadorPayload): Promise<string> {
  return await api<string>('/personal/registrar_trabajador', {
    method: 'POST',
    body: payload,
  })
}

export type Alerta70Estado = 'Atiempo' | 'AlLimite' | 'Excedido' | 'Excepcional' | 'Diciembre' | string

export interface Alerta70Servidor {
  dni: string
  nombre: string
  nacimiento: string
  edad_actual: number
  area: string
  cargo: string
  regimen: string
  plaza?: string | null
  avatar?: string | null
  estado: Alerta70Estado
}

export async function fetchAlerta70(onUpdate?: OnUpdate<Alerta70Servidor[]>): Promise<Alerta70Servidor[]> {
  return swr('alerta70', async () => {
    try {
      const data = await api<Alerta70Servidor[]>('/api/dash/alerta_70')
      return Array.isArray(data) ? data : []
    } catch {
      return []
    }
  }, { ttl: TTL_MEDIO, onUpdate })
}
export interface DistritoConteo {
  distrito: string
  cantidad: number
}

export async function fetchActivosPorDistrito(onUpdate?: OnUpdate<DistritoConteo[]>): Promise<DistritoConteo[]> {
  return swr('activos:distrito', async () => {
    const data = await api<DistritoConteo[]>('/api/dash/activos/distrito')
    return Array.isArray(data) ? data : []
  }, { ttl: TTL_MEDIO, onUpdate })
}

export interface PersonaDistrito {
  dni: string
  nombre: string
  ingreso: string | null
  direccion: string | null
  area: { id: number; nombre: string } | null
  cargo: { id: number; nombre: string } | null
  regimen: { id: number; nombre: string } | null
  sindicato: string | null
  distrito: string | null
  avatar: string | null
}

export interface DetalleDistrito {
  distrito: string
  total: number
  areas: { id: number; nombre: string; cantidad: number }[]
  rangos_edad: { nombre: string; cantidad: number }[]
  personas: PersonaDistrito[]
}

export async function fetchPersonalPorDistrito(
  distrito: string,
  onUpdate?: OnUpdate<DetalleDistrito>,
): Promise<DetalleDistrito> {
  return swr(
    `distrito:${distrito}`,
    () => api<DetalleDistrito>(`/personal/activos_por_distrito?distrito=${encodeURIComponent(distrito)}`),
    { ttl: TTL_MEDIO, onUpdate },
  )
}

export interface PersonaArea {
  dni: string
  nombre: string
  ingreso: string | null
  renuncia: string | null
  area: string | null
  cargo: string | null
  sindicato: string | null
  regimen: string | null
  avatar: string | null
}

export async function fetchPersonalPorArea(
  filtro: { areaId: number } | { area: string },
  onUpdate?: OnUpdate<PersonaArea[]>,
): Promise<PersonaArea[]> {
  const query = 'areaId' in filtro
    ? `area_id=${filtro.areaId}`
    : `area=${encodeURIComponent(filtro.area)}`
  return swr(`area:${query}`, async () => {
    const data = await api<PersonaArea[]>(`/api/dash/activos/area?${query}`)
    return Array.isArray(data) ? data : []
  }, { ttl: TTL_MEDIO, onUpdate })
}

export interface SindicatoOption {
  id: number
  nombre: string
  cantidad?: number
}

export interface PersonaSindicato {
  vinculo_id?: number | null
  dni: string
  nombre: string
  ingreso: string | null
  renuncia: string | null
  area: string | null
  cargo: string | null
  sindicato_id?: number | null
  sindicato: string | null
  regimen: string | null
  avatar?: string | null
  documento_afiliacion?: number | null
}

export interface VinculoSindicatoItem {
  id_vinculo: number
  dni: string
}

export interface AgregarSindicatoPayload {
  tipoDocumento?: string | null
  areaId?: number | null
  numeroDocumento?: number | null
  añoDocumento?: number | null
  fecha: string
  fechaDocumento?: string | null
  descripcion: string
  sindicato: number
  vinculos: VinculoSindicatoItem[]
}

export interface EliminarSindicatoPayload {
  vinculo_id: number
  dni: string
  tipoDocumento?: string | null
  numeroDocumento?: number | null
  añoDocumento?: number | null
  fecha: string
  fechaDocumento?: string | null
  descripcion: string
}

export async function fetchSindicatosCatalogo(): Promise<SindicatoOption[]> {
  try {
    const data = await api<SindicatoOption[]>('/personal/buscar_sindicatos')
    if (Array.isArray(data) && data.length > 0) return data
  } catch {
    // Fallback para backends donde aún no esté desplegado /personal/buscar_sindicatos
  }

  const encontrados: SindicatoOption[] = []
  let resumenPorSindicato: { nombre: string; cantidad: number }[] = []

  try {
    const res = await api<{ por_sindicato?: { nombre: string; cantidad: number }[] }>('/api/dash/resumen')
    if (Array.isArray(res?.por_sindicato)) {
      resumenPorSindicato = res.por_sindicato
    }
  } catch {
    // Ignorar error de resumen
  }

  const probes = await Promise.all(
    [1, 2, 3, 4, 5].map(async (id) => {
      try {
        const rows = await api<PersonaSindicato[]>(`/api/dash/activos/sindicato?sindicato_id=${id}`)
        if (Array.isArray(rows) && rows.length > 0 && rows[0].sindicato) {
          return {
            id,
            nombre: rows[0].sindicato,
            cantidad: rows.length,
          }
        }
      } catch {
        // ID no existe o sin filas
      }
      return null
    }),
  )

  for (const p of probes) {
    if (p && !encontrados.some((e) => e.id === p.id)) {
      encontrados.push(p)
    }
  }

  for (const item of resumenPorSindicato) {
    if (!encontrados.some((e) => e.nombre.toLowerCase() === item.nombre.toLowerCase())) {
      const nextId = encontrados.length > 0 ? Math.max(...encontrados.map((e) => e.id)) + 1 : 1
      encontrados.push({
        id: nextId,
        nombre: item.nombre,
        cantidad: item.cantidad,
      })
    }
  }

  return encontrados
}

export async function fetchPersonalPorSindicato(
  filtro: { sindicatoId: number } | { sindicato: string },
  onUpdate?: OnUpdate<PersonaSindicato[]>,
): Promise<PersonaSindicato[]> {
  const query =
    'sindicatoId' in filtro
      ? `sindicato_id=${filtro.sindicatoId}`
      : `sindicato=${encodeURIComponent(filtro.sindicato)}`
  return swr(`sindicato:${query}`, async () => {
    const data = await api<PersonaSindicato[]>(`/api/dash/activos/sindicato?${query}`)
    return Array.isArray(data) ? data : []
  }, { ttl: TTL_MEDIO, onUpdate })
}

export async function fetchPersonalActivos(onUpdate?: OnUpdate<PersonaSindicato[]>): Promise<PersonaSindicato[]> {
  return swr('GET:/api/dash/activos', async () => {
    try {
      const data = await api<PersonaSindicato[]>('/api/dash/activos')
      return Array.isArray(data) ? data : []
    } catch {
      return []
    }
  }, { ttl: TTL_MEDIO, onUpdate })
}

export async function agregarSindicatoMasivo(payload: AgregarSindicatoPayload): Promise<string> {
  return await api<string>('/personal/agregar_sindicato', {
    method: 'POST',
    body: payload,
  })
}

export async function desafiliarSindicato(payload: EliminarSindicatoPayload): Promise<string> {
  return await api<string>(`/personal/eliminar_sindicato/${payload.vinculo_id}`, {
    method: 'DELETE',
    body: payload,
  })
}

