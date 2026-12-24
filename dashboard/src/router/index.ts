import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { ensurePrelineCollections } from '@/lib/preline'
import DashboardLayout from '@/components/DashboardLayout.vue'
const DashboardView = () => import('@/views/DashboardView.vue')
const PerfilView = () => import('@/views/PerfilView.vue')
const OrganigramaView = () => import('@/views/OrganigramaView.vue')
const LoginView = () => import('@/views/LoginView.vue')
const NuevoTrabajadorView = () => import('@/views/NuevoTrabajadorView.vue')
const Alerta70View = () => import('@/views/Alerta70View.vue')
const CalendarioView = () => import('@/views/CalendarioView.vue')
const DistritosView = () => import('@/views/DistritosView.vue')
const PersonalDistritoView = () => import('@/views/PersonalDistritoView.vue')
const PersonalAreaView = () => import('@/views/PersonalAreaView.vue')
const SindicatosView = () => import('@/views/SindicatosView.vue')
const ComparacionAirhspView = () => import('@/views/ComparacionAirhspView.vue')
const UsuariosView = () => import('@/views/UsuariosView.vue')

/**
 * Chunks de vista indexados por ruta, para poder descargarlos antes de que el
 * usuario haga clic (al pasar el puntero por el menú, o en los ratos muertos
 * tras arrancar). El import() ya cachea: llamarlo dos veces no repite descarga.
 */
const chunksPorRuta: Record<string, () => Promise<unknown>> = {
  '/panel': DashboardView,
  '/perfil': PerfilView,
  '/organigrama': OrganigramaView,
  '/distritos': DistritosView,
  '/personal/nuevo': NuevoTrabajadorView,
  '/personal/distrito': PersonalDistritoView,
  '/personal/area': PersonalAreaView,
  '/sindicatos': SindicatosView,
  '/calendario': CalendarioView,
  '/alerta-70': Alerta70View,
  '/airhsp': ComparacionAirhspView,
  '/usuarios': UsuariosView,
}

const yaPrecargadas = new Set<string>()

/** Descarga el chunk de una ruta sin navegar a ella. */
export function prefetchRuta(path: string): void {
  const base = `/${path.split('/').filter(Boolean).slice(0, 2).join('/')}`
  const clave = chunksPorRuta[path] ? path : chunksPorRuta[base] ? base : ''
  if (!clave || yaPrecargadas.has(clave)) return
  yaPrecargadas.add(clave)
  void chunksPorRuta[clave]().catch(() => {
    // Si falla, el router lo volverá a intentar en la navegación real.
    yaPrecargadas.delete(clave)
  })
}

/**
 * Tras arrancar, y solo cuando el navegador está ocioso, va bajando el resto
 * de vistas para que la primera navegación a cualquiera de ellas ya no tenga
 * que esperar a la red.
 */
export function prefetchRutasEnReposo(): void {
  if (typeof window === 'undefined') return
  const pendientes = Object.keys(chunksPorRuta)
  const programar =
    window.requestIdleCallback ??
    ((cb: IdleRequestCallback) => window.setTimeout(() => cb({ didTimeout: false, timeRemaining: () => 0 }), 300))

  const siguiente = () => {
    const path = pendientes.shift()
    if (!path) return
    prefetchRuta(path)
    programar(siguiente)
  }
  programar(siguiente)
}

const routes: RouteRecordRaw[] = [
  {
    path: '/iniciar-sesion',
    alias: '/login',
    name: 'iniciar-sesion',
    component: LoginView,
  },
  {
    path: '/',
    component: DashboardLayout,
    children: [
      {
        path: '',
        redirect: '/panel',
      },
      {
        path: 'panel',
        alias: 'dashboard',
        name: 'panel',
        component: DashboardView,
        meta: { requiresAuth: true },
      },
      {
        path: 'perfil/:dni?',
        alias: ['perfilview', 'perfilview/:dni?'],
        name: 'perfil',
        component: PerfilView,
        meta: { requiresAuth: true },
      },
      {
        path: 'organigrama',
        name: 'organigrama',
        component: OrganigramaView,
        meta: { requiresAuth: true },
      },
      {
        path: 'personal/distrito',
        name: 'personal-distrito',
        component: PersonalDistritoView,
        meta: { requiresAuth: true },
      },
      {
        path: 'personal/area',
        name: 'personal-area',
        component: PersonalAreaView,
        meta: { requiresAuth: true },
      },
      {
        path: 'personal/nuevo',
        alias: 'nuevo-trabajador',
        name: 'nuevo-trabajador',
        component: NuevoTrabajadorView,
        meta: { requiresAuth: true },
      },
      {
        path: 'sindicatos',
        alias: 'personal/sindicatos',
        name: 'sindicatos',
        component: SindicatosView,
        meta: { requiresAuth: true },
      },
      {
        path: 'alerta-70',
        alias: ['jubilacion-70', 'personal/alerta-70'],
        name: 'alerta-70',
        component: Alerta70View,
        meta: { requiresAuth: true },
      },
      {
        path: 'calendario',
        name: 'calendario',
        component: CalendarioView,
        meta: { requiresAuth: true },
      },
      {
        path: 'distritos',
        name: 'distritos',
        component: DistritosView,
        meta: { requiresAuth: true },
      },
      {
        path: 'airhsp',
        alias: 'comparar-airhsp',
        name: 'comparar-airhsp',
        component: ComparacionAirhspView,
        meta: { requiresAuth: true },
      },
      {
        path: 'usuarios',
        alias: 'admin/usuarios',
        name: 'usuarios',
        component: UsuariosView,
        meta: { requiresAuth: true, requiresSuperAdmin: true },
      },
    ],
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/panel',
  },
]

export const router = createRouter({
  history: createWebHistory(),
  routes,
  linkActiveClass: 'bg-sidebar-nav-active',
  sensitive: true,
})

ensurePrelineCollections()

router.beforeEach((to) => {
  const authStore = useAuthStore()

  if (to.meta.requiresAuth) {
    if (!authStore.checkAuth()) {
      return { name: 'iniciar-sesion' }
    }
    if (to.meta.requiresSuperAdmin && !authStore.isSuperAdmin) {
      return { name: 'panel' }
    }
    return true
  }

  if (to.name === 'iniciar-sesion' || to.path === '/login' || to.path === '/iniciar-sesion') {
    if (authStore.checkAuth()) {
      return { name: 'panel' }
    }
    return true
  }

  return true
})

