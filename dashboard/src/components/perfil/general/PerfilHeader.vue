<script setup lang="ts">
import { ref, computed } from 'vue'
import { useAuthStore } from '@/stores/auth'
import {
  getPersonalAvatarUrl,
  type PersonalPerfil,
  type PersonalVinculo,
} from '@/services/personal'
import {
  IconUser,
  IconId,
  IconBriefcase,
  IconBuildingBank,
  IconSchool,
  IconFileText,
  IconHistory,
  IconCheck,
  IconX,
  IconCopy,
} from '@tabler/icons-vue'

interface Props {
  perfil: PersonalPerfil | null
  vinculoActivo: PersonalVinculo | null
  currentDni: string
  activeTab: 'perfil' | 'vinculos' | 'legajo' | 'grados' | 'banco' | 'historial'
  vinculosCount: number
  archivosCount: number
  gradosCount: number
  copiedField: string | null
}

const props = defineProps<Props>()
const authStore = useAuthStore()
const esAdmin = computed(() => authStore.user?.role?.toUpperCase() === 'ADMIN')

const emit = defineEmits<{
  (e: 'update:activeTab', tab: 'perfil' | 'vinculos' | 'legajo' | 'grados' | 'banco' | 'historial'): void
  (e: 'openEditModal'): void
  (e: 'copyToClipboard', text: string, fieldId: string): void
  (e: 'registrarRenuncia', vinculo: PersonalVinculo): void
  (e: 'crearEvento', vinculo: PersonalVinculo): void
}>()

const avatarError = ref<boolean>(false)

const esVinculoActivo = computed(() => {
  return props.vinculoActivo?.estado?.toLowerCase() === 'activo'
})

const avatarUrl = computed(() => {
  const dni = props.perfil?.dni || props.currentDni
  if (!dni) return ''
  return getPersonalAvatarUrl(dni)
})

const userInitials = computed(() => {
  if (!props.perfil?.nombre) return 'SP'
  const clean = props.perfil.nombre.trim()
  const parts = clean.split(/\s+/).filter(Boolean)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + (parts[1]?.[0] || '')).toUpperCase()
})

const todosLosTabs = computed(() => [
  { id: 'perfil' as const, label: 'Datos Generales', icon: IconUser, count: undefined as number | undefined },
  { id: 'vinculos' as const, label: 'Vínculos Laborales', icon: IconBriefcase, count: props.vinculosCount },
  { id: 'legajo' as const, label: 'Legajo Digital', icon: IconFileText, count: props.archivosCount },
  { id: 'grados' as const, label: 'Grados Académicos', icon: IconSchool, count: props.gradosCount },
  { id: 'banco' as const, label: 'Datos Bancarios', icon: IconBuildingBank, count: undefined as number | undefined },
  { id: 'historial' as const, label: 'Historial', icon: IconHistory, count: undefined as number | undefined },
])

// El historial de auditoría solo lo ve un administrador.
const tabs = computed(() => todosLosTabs.value.filter((t) => t.id !== 'historial' || esAdmin.value))

const handleTabKeyDown = (event: KeyboardEvent) => {
  const tabList = tabs.value
  const currentIndex = tabList.findIndex((t) => t.id === props.activeTab)
  if (currentIndex === -1) return

  if (event.key === 'ArrowRight') {
    event.preventDefault()
    const nextIndex = (currentIndex + 1) % tabList.length
    emit('update:activeTab', tabList[nextIndex].id)
  } else if (event.key === 'ArrowLeft') {
    event.preventDefault()
    const prevIndex = (currentIndex - 1 + tabList.length) % tabList.length
    emit('update:activeTab', tabList[prevIndex].id)
  }
}
</script>

<template>
  <div class="mt-10 sm:mt-12 bg-card border border-border rounded-xl shadow-xs p-3 sm:p-4">
    <div class="-mt-12 sm:-mt-14 flex flex-col items-center text-center px-2">
      <div class="relative">
        <div
          class="size-20 sm:size-24 rounded-full bg-card text-primary ring-4 ring-card border border-border flex items-center justify-center overflow-hidden shadow-sm">
          <img v-if="!avatarError && avatarUrl" v-auth-src="avatarUrl" :alt="perfil?.nombre || 'Foto del servidor'"
            class="size-full object-cover" @error="avatarError = true" />
          <span v-else class="size-full bg-primary/10 flex items-center justify-center text-kpi font-bold tracking-tight select-none">{{ userInitials }}</span>
        </div>
        <span
          class="absolute bottom-0.5 right-0.5 size-4.5 rounded-full ring-2 ring-card flex items-center justify-center text-white"
          :class="esVinculoActivo ? 'bg-emerald-500' : 'bg-muted-foreground'"
          :title="esVinculoActivo ? 'Vínculo laboral activo' : 'Vínculo laboral inactivo'">
          <IconCheck v-if="esVinculoActivo" class="size-2.5" :stroke-width="3" />
          <IconX v-else class="size-2.5" :stroke-width="3" />
        </span>
      </div>

      <h1 class="mt-2 text-meta sm:text-xs font-bold text-foreground tracking-tight break-words">
        {{ perfil?.nombre || 'Cargando datos del servidor...' }}
      </h1>

      <div class="mt-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 text-micro text-muted-foreground">
        <button type="button"
          class="inline-flex items-center gap-1.5 font-mono hover:text-foreground transition cursor-pointer"
          title="Copiar número de DNI al portapapeles"
          @click="emit('copyToClipboard', perfil?.dni || currentDni, 'dni-top')">
          <IconId class="size-3.5" />
          <span>DNI: {{ perfil?.dni || currentDni }}</span>
          <IconCheck v-if="copiedField === 'dni-top'" class="size-3.5 text-emerald-600 dark:text-emerald-400" />
          <IconCopy v-else class="size-3.5" />
        </button>
        <span class="inline-flex items-center gap-1.5">
          <IconBriefcase class="size-3.5" />
          {{ vinculoActivo?.regimen || 'D.L. 276' }}
        </span>
        <span v-if="vinculoActivo?.codigo" class="inline-flex items-center gap-1.5 font-mono">
          Plaza AIRHSP: {{ vinculoActivo.codigo }}
        </span>
      </div>
    </div>

    <div class="mt-3 flex justify-center">
      <div class="overflow-x-auto -mx-1 px-1 max-w-full">
        <nav class="flex gap-1 min-w-max" role="tablist" aria-label="Pestañas del legajo" @keydown="handleTabKeyDown">
          <button v-for="t in tabs" :key="t.id" type="button" role="tab" :aria-selected="activeTab === t.id"
            :tabindex="activeTab === t.id ? 0 : -1"
            class="inline-flex items-center gap-1.5 px-2.5 h-control-sm rounded-md text-micro cursor-pointer transition focus:outline-hidden focus-visible:ring-2 focus-visible:ring-primary"
            :class="activeTab === t.id ? 'bg-muted text-foreground font-semibold' : 'text-muted-foreground hover:text-foreground hover:bg-muted/50 font-medium'"
            @click="emit('update:activeTab', t.id)">
            <component :is="t.icon" class="size-3.5" />
            <span>{{ t.label }}</span>
            <span v-if="t.count !== undefined" class="px-1.5 py-0.5 text-nano leading-none rounded-full bg-card border border-border text-foreground">
              {{ t.count }}
            </span>
          </button>
        </nav>
      </div>
    </div>
  </div>
</template>
