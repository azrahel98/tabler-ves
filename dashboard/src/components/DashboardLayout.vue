<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import Sidebar from '@/components/Sidebar.vue'
import Navbar from '@/components/Navbar.vue'
import NotificationToast from '@/components/NotificationToast.vue'
import AppToaster from '@/components/AppToaster.vue'
import { useNotificacionesStore } from '@/stores/notificaciones'
import { prefetchRutasEnReposo } from '@/router'

const isSidebarOpen = ref(false)
const isSidebarCollapsed = ref(false)
const notifStore = useNotificacionesStore()

const evaluateSidebarResponsiveState = () => {
  const savedState = localStorage.getItem('crm_sidebar_collapsed')
  if (savedState !== null) {
    isSidebarCollapsed.value = savedState === 'true'
  } else {
    isSidebarCollapsed.value = window.innerWidth < 1366
  }
}

const onWindowResize = () => {
  if (localStorage.getItem('crm_sidebar_collapsed') === null) {
    isSidebarCollapsed.value = window.innerWidth < 1366
  }
}

onMounted(() => {
  evaluateSidebarResponsiveState()
  window.addEventListener('resize', onWindowResize)
  notifStore.inicializar()
  prefetchRutasEnReposo()
})

onUnmounted(() => {
  window.removeEventListener('resize', onWindowResize)
  notifStore.detenerStream()
})

const toggleCollapse = () => {
  isSidebarCollapsed.value = !isSidebarCollapsed.value
  localStorage.setItem('crm_sidebar_collapsed', String(isSidebarCollapsed.value))
}
</script>

<template>
  <div class="h-dvh overflow-hidden bg-background-1 text-foreground flex">
    <Sidebar :is-open="isSidebarOpen" :is-collapsed="isSidebarCollapsed" @close="isSidebarOpen = false"
      @toggle-collapse="toggleCollapse" />

    <div class="flex-1 flex flex-col min-w-0 h-dvh transition-all duration-300 ease-in-out"
      :class="isSidebarCollapsed ? 'lg:ps-20' : 'lg:ps-64'">
      <Navbar @toggle-sidebar="isSidebarOpen = !isSidebarOpen" @toggle-collapse="toggleCollapse" />

      <div class="flex-1 min-h-0 overflow-y-auto">
        <main class="flex-1 h-full p-4 pb-8 max-w-[96rem] w-full mx-auto">
          <router-view />
        </main>
      </div>
    </div>

    <NotificationToast />
    <AppToaster />
  </div>
</template>
