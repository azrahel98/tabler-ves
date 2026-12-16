import { nextTick } from 'vue'
import { HSStaticMethods } from 'preline/non-auto'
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


router.afterEach(async (_to, _from, failure) => {
  if (failure) return
  await nextTick()
  ensurePrelineCollections()
  HSStaticMethods.autoInit(['dropdown', 'tooltip', 'tabs', 'collapse', 'accordion'])
})
