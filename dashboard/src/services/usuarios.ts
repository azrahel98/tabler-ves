import { api } from './api'
import { swr, TTL_MEDIO } from './cache'
import type { AuthUser } from '@/stores/auth'

export type RolUsuario = 'ADMIN' | 'EDITOR' | 'USER'
export type EstadoUsuario = 'PENDING' | 'APPROVED' | 'REJECTED'

export type Usuario = AuthUser

export async function listarUsuarios(onUpdate?: (data: Usuario[]) => void): Promise<Usuario[]> {
  return swr('usuarios', () => api<Usuario[]>('/usuarios/listar'), { ttl: TTL_MEDIO, onUpdate })
}

export async function editarUsuario(payload: {
  id: number
  role: RolUsuario | string
  status: EstadoUsuario | string
}): Promise<string> {
  return await api<string>('/usuarios/editar', { method: 'PUT', body: payload })
}

export async function eliminarUsuario(id: number): Promise<string> {
  return await api<string>(`/usuarios/eliminar/${id}`, { method: 'DELETE' })
}
