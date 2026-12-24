import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { router } from './router'
import { getApiBaseUrl } from './services/api'
import { ensurePrelineCollections } from './lib/preline'
import './styles/main.css'
import App from './App.vue'

import { vAuthSrc } from './directives/authSrc'

ensurePrelineCollections()

/**
 * La API vive en otro origen: abrir la conexión (DNS + TLS) mientras Vue
 * arranca ahorra ese ida y vuelta a la primera petición de datos.
 */
function preconectarApi() {
  try {
    const base = getApiBaseUrl()
    if (!base.startsWith('http')) return
    const origen = new URL(base).origin
    if (origen === window.location.origin) return
    const link = document.createElement('link')
    link.rel = 'preconnect'
    link.href = origen
    link.crossOrigin = ''
    document.head.appendChild(link)
  } catch {
    // Si la URL base no es válida simplemente no se precalienta nada.
  }
}

preconectarApi()

const app = createApp(App)
const pinia = createPinia()

app.directive('auth-src', vAuthSrc)
app.use(pinia)
app.use(router)
app.mount('#app')

