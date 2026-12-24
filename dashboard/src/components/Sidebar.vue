<script setup lang="ts">
import { useRoute } from 'vue-router'
import { prefetchRuta } from '@/router'
import { useAuthStore } from '@/stores/auth'
import {
  IconX,
  IconLayoutDashboard,
  IconLayoutSidebarLeftCollapse,
  IconLayoutSidebarLeftExpand,
  IconUser,
  IconUserPlus,
  IconSitemap,
  IconAlertTriangle,
  IconCalendarEvent,
  IconMap,
  IconFileSpreadsheet,
  IconUsersGroup,
  IconShieldCheck,
} from '@tabler/icons-vue'

withDefaults(
  defineProps<{
    isOpen: boolean
    isCollapsed?: boolean
  }>(),
  {
    isCollapsed: false,
  }
)

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'toggleCollapse'): void
}>()

const route = useRoute()
const authStore = useAuthStore()

/**
 * Prefetch delegado: un solo listener en el <nav> en vez de uno por enlace.
 * Para cuando el usuario suelta el clic, el chunk de la vista ya está en
 * memoria y la navegación es inmediata.
 */
const precargarDesdeEvento = (e: Event) => {
  const enlace = (e.target as HTMLElement | null)?.closest('a')
  const href = enlace?.getAttribute('href')
  if (href && href.startsWith('/')) prefetchRuta(href)
}
</script>

<template>
  <div v-if="isOpen" class="fixed inset-0 z-40 bg-neutral-900/50 backdrop-blur-xs lg:hidden transition-opacity"
    @click="emit('close')"></div>

  <aside
    class="fixed inset-y-0 inset-s-0 z-50 bg-sidebar border-e border-sidebar-line flex flex-col transition-all duration-200 ease-in-out lg:translate-x-0"
    :class="[
      isOpen ? 'translate-x-0' : '-translate-x-full',
      isCollapsed ? 'lg:w-20 w-64' : 'w-64',
    ]" aria-label="Sidebar">
    <div class="h-16 px-4 flex items-center justify-between shrink-0 border-b border-sidebar-line/40"
      :class="isCollapsed ? 'lg:px-0 lg:justify-center' : ''">
      <router-link to="/panel" class="flex items-center gap-3 overflow-hidden"
        :class="isCollapsed ? 'lg:justify-center' : ''" @click="emit('close')">
        <div
          class="size-9 rounded-xl bg-primary text-primary-foreground flex items-center justify-center font-black shrink-0 shadow-xs transition-opacity hover:opacity-90">
          <svg class="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="9" cy="7.5" r="2.75" />
            <path d="M3.75 18.5a5.25 5.25 0 0 1 10.5 0" />
            <path d="M16.5 18.5v-5" />
            <path d="M19.75 18.5v-8.5" />
          </svg>
        </div>
        <div v-if="!isCollapsed" class="flex flex-col min-w-0">
          <span class="text-sm font-bold tracking-tight text-foreground">RH DASH</span>
          <span class="text-micro font-medium text-muted-foreground -mt-0.5 tracking-wider uppercase">Recursos Humanos</span>
        </div>
      </router-link>

      <button v-if="!isCollapsed" type="button"
        class="hidden lg:flex p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition"
        title="Colapsar barra lateral" aria-label="Colapsar barra lateral" @click="emit('toggleCollapse')">
        <IconLayoutSidebarLeftCollapse class="size-4" :stroke-width="2" />
      </button>

      <button type="button"
        class="lg:hidden p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted focus:outline-hidden"
        aria-label="Cerrar navegación" @click="emit('close')">
        <IconX class="size-5" :stroke-width="2" />
      </button>
    </div>

    <div class="flex-1 overflow-y-auto p-3 space-y-4">
      <div v-if="isCollapsed" class="hidden lg:flex justify-center mb-1">
        <button type="button"
          class="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition"
          title="Expandir barra lateral" aria-label="Expandir barra lateral" @click="emit('toggleCollapse')">
          <IconLayoutSidebarLeftExpand class="size-5" :stroke-width="1.8" />
        </button>
      </div>

      <nav class="space-y-0.5" @pointerover="precargarDesdeEvento" @focusin="precargarDesdeEvento">
        <router-link to="/panel"
          class="flex items-center rounded-lg text-meta font-medium transition-colors text-sidebar-nav-foreground hover:bg-sidebar-nav-hover"
          :class="isCollapsed ? 'lg:justify-center lg:px-0 px-3 py-2' : 'px-2.5 py-1.5 gap-2'"
          :title="isCollapsed ? 'Dashboard' : undefined" @click="emit('close')">
          <IconLayoutDashboard class="shrink-0" :class="isCollapsed ? 'lg:size-5 size-3.5' : 'size-3.5'" :stroke-width="1.6" />
          <span :class="isCollapsed ? 'lg:hidden truncate' : 'truncate'">Dashboard</span>
        </router-link>

        <router-link to="/organigrama"
          class="flex items-center rounded-lg text-meta font-medium transition-colors text-sidebar-nav-foreground hover:bg-sidebar-nav-hover"
          :class="isCollapsed ? 'lg:justify-center lg:px-0 px-3 py-2' : 'px-2.5 py-1.5 gap-2'"
          :title="isCollapsed ? 'Organigrama' : undefined" @click="emit('close')">
          <IconSitemap class="shrink-0" :class="isCollapsed ? 'lg:size-5 size-3.5' : 'size-3.5'" :stroke-width="1.6" />
          <span :class="isCollapsed ? 'lg:hidden truncate' : 'truncate'">Organigrama</span>
        </router-link>

        <router-link to="/distritos"
          class="flex items-center rounded-lg text-meta font-medium transition-colors text-sidebar-nav-foreground hover:bg-sidebar-nav-hover"
          :class="isCollapsed ? 'lg:justify-center lg:px-0 px-3 py-2' : 'px-2.5 py-1.5 gap-2'"
          :title="isCollapsed ? 'Mapa de Distritos' : undefined" @click="emit('close')">
          <IconMap class="shrink-0" :class="isCollapsed ? 'lg:size-5 size-3.5' : 'size-3.5'" :stroke-width="1.6" />
          <span :class="isCollapsed ? 'lg:hidden truncate' : 'truncate'">Mapa de Distritos</span>
        </router-link>


        <router-link to="/personal/nuevo"
          class="flex items-center rounded-lg text-meta font-medium transition-colors text-sidebar-nav-foreground hover:bg-sidebar-nav-hover"
          :class="isCollapsed ? 'lg:justify-center lg:px-0 px-3 py-2' : 'px-2.5 py-1.5 gap-2'"
          :title="isCollapsed ? 'Nuevo Registro' : undefined" @click="emit('close')">
          <IconUserPlus class="shrink-0" :class="isCollapsed ? 'lg:size-5 size-3.5' : 'size-3.5'" :stroke-width="1.6" />
          <span :class="isCollapsed ? 'lg:hidden truncate' : 'truncate'">Nuevo Servidor</span>
        </router-link>

        <router-link to="/sindicatos"
          class="flex items-center rounded-lg text-meta font-medium transition-colors text-sidebar-nav-foreground hover:bg-sidebar-nav-hover"
          :class="isCollapsed ? 'lg:justify-center lg:px-0 px-3 py-2' : 'px-2.5 py-1.5 gap-2'"
          :title="isCollapsed ? 'Sindicatos' : undefined" @click="emit('close')">
          <IconShieldCheck class="shrink-0" :class="isCollapsed ? 'lg:size-5 size-3.5' : 'size-3.5'" :stroke-width="1.6" />
          <span :class="isCollapsed ? 'lg:hidden truncate' : 'truncate'">Sindicatos</span>
        </router-link>

        <router-link to="/calendario"
          class="flex items-center rounded-lg text-meta font-medium transition-colors text-sidebar-nav-foreground hover:bg-sidebar-nav-hover"
          :class="isCollapsed ? 'lg:justify-center lg:px-0 px-3 py-2' : 'px-2.5 py-1.5 gap-2'"
          :title="isCollapsed ? 'Calendario' : undefined" @click="emit('close')">
          <IconCalendarEvent class="shrink-0" :class="isCollapsed ? 'lg:size-5 size-3.5' : 'size-3.5'" :stroke-width="1.6" />
          <span :class="isCollapsed ? 'lg:hidden truncate' : 'truncate'">Calendario</span>
        </router-link>

        <router-link to="/alerta-70"
          class="flex items-center rounded-lg text-meta font-medium transition-colors text-sidebar-nav-foreground hover:bg-sidebar-nav-hover"
          :class="isCollapsed ? 'lg:justify-center lg:px-0 px-3 py-2' : 'px-2.5 py-1.5 gap-2'"
          :title="isCollapsed ? 'Alerta 70 Años' : undefined" @click="emit('close')">
          <IconAlertTriangle class="shrink-0 text-amber-500" :class="isCollapsed ? 'lg:size-5 size-3.5' : 'size-3.5'" :stroke-width="1.6" />
          <span :class="isCollapsed ? 'lg:hidden truncate' : 'truncate'">Alerta 70 Años</span>
        </router-link>

        <router-link to="/airhsp"
          class="flex items-center rounded-lg text-meta font-medium transition-colors text-sidebar-nav-foreground hover:bg-sidebar-nav-hover"
          :class="isCollapsed ? 'lg:justify-center lg:px-0 px-3 py-2' : 'px-2.5 py-1.5 gap-2'"
          :title="isCollapsed ? 'Comparar AIRHSP' : undefined" @click="emit('close')">
          <IconFileSpreadsheet class="shrink-0" :class="isCollapsed ? 'lg:size-5 size-3.5' : 'size-3.5'" :stroke-width="1.6" />
          <span :class="isCollapsed ? 'lg:hidden truncate' : 'truncate'">Comparar AIRHSP</span>
        </router-link>

        <router-link v-if="authStore.isSuperAdmin" to="/usuarios"
          class="flex items-center rounded-lg text-meta font-medium transition-colors text-sidebar-nav-foreground hover:bg-sidebar-nav-hover"
          :class="isCollapsed ? 'lg:justify-center lg:px-0 px-3 py-2' : 'px-2.5 py-1.5 gap-2'"
          :title="isCollapsed ? 'Usuarios' : undefined" @click="emit('close')">
          <IconUsersGroup class="shrink-0" :class="isCollapsed ? 'lg:size-5 size-3.5' : 'size-3.5'" :stroke-width="1.6" />
          <span :class="isCollapsed ? 'lg:hidden truncate' : 'truncate'">Usuarios</span>
        </router-link>

        <router-link :to="route.fullPath" v-if="route.path.startsWith('/perfil')"
          class="flex items-center rounded-lg text-meta font-medium transition-colors text-sidebar-nav-foreground hover:bg-sidebar-nav-hover"
          :class="isCollapsed ? 'lg:justify-center lg:px-0 px-3 py-2' : 'px-2.5 py-1.5 gap-2'"
          :title="isCollapsed ? 'Perfil' : undefined" @click="emit('close')">
          <IconUser class="shrink-0" :class="isCollapsed ? 'lg:size-5 size-3.5' : 'size-3.5'" :stroke-width="1.6" />
          <span :class="isCollapsed ? 'lg:hidden truncate' : 'truncate'">Perfil</span>
        </router-link>
      </nav>
    </div>

    <div class="p-3 border-t border-sidebar-line shrink-0">
      <div class="flex items-center" :class="isCollapsed ? 'lg:justify-center' : 'gap-3'"
        :title="isCollapsed ? (authStore.user?.name || 'Administrador') : undefined">
        <img
          :src="authStore.user?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=256&auto=format&fit=crop'"
          alt="Usuario" class="size-8 rounded-full object-cover border border-border shrink-0" />
        <div :class="isCollapsed ? 'lg:hidden flex-1 min-w-0' : 'flex-1 min-w-0'">
          <p class="text-xs font-semibold text-foreground wrap-break-word">
            {{ authStore.user?.name || 'Administrador' }}
          </p>
          <p class="text-meta text-muted-foreground truncate">
            {{ authStore.user?.email || 'admin@crmpulse.com' }}
          </p>
        </div>
      </div>
    </div>
  </aside>
</template>
