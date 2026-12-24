import { ref, computed, onMounted, onUnmounted } from 'vue'
import {
  Chart as ChartJS,
  Title,
  Tooltip,
  Legend,
  BarElement,
  CategoryScale,
  LinearScale,
  ArcElement,
  PointElement,
  LineElement,
  Filler,
} from 'chart.js'

let isRegistered = false

export function getRootFontSize(): number {
  if (typeof window === 'undefined') return 16
  return parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
}

function syncChartGlobalFont() {
  const root = getRootFontSize()
  ChartJS.defaults.font.family = 'Inter, ui-sans-serif, system-ui, sans-serif'
  ChartJS.defaults.font.size = Math.max(11, Math.round(root * 0.75))
}

export const setupCharts = () => {
  if (isRegistered) return
  ChartJS.register(
    Title,
    Tooltip,
    Legend,
    BarElement,
    CategoryScale,
    LinearScale,
    ArcElement,
    PointElement,
    LineElement,
    Filler
  )
  syncChartGlobalFont()
  if (typeof window !== 'undefined') {
    window.addEventListener('resize', syncChartGlobalFont, { passive: true })
    window.visualViewport?.addEventListener('resize', syncChartGlobalFont, { passive: true })
  }
  isRegistered = true
}

export function useChartScale() {
  // Registra Chart.js la primera vez que un componente de gráfico lo necesita.
  // Así chart.js vive en los chunks de las vistas con gráficos y no en el
  // bundle de entrada.
  setupCharts()
  const rootFontSize = ref(getRootFontSize())
  const update = () => {
    rootFontSize.value = getRootFontSize()
    syncChartGlobalFont()
  }
  onMounted(() => {
    update()
    window.addEventListener('resize', update, { passive: true })
    window.visualViewport?.addEventListener('resize', update, { passive: true })
  })
  onUnmounted(() => {
    window.removeEventListener('resize', update)
    window.visualViewport?.removeEventListener('resize', update)
  })
  // Tamaño de fuente de ejes y leyendas: equivalente a --text-micro (0.6875rem)
  const chartFontSize = computed(() => Math.max(10, Math.round(rootFontSize.value * 0.6875)))
  // Grosor de barra proporcional al root font-size (1.125rem = 18px @ 16px)
  const chartBarThickness = computed(() => Math.max(14, Math.round(rootFontSize.value * 1.125)))
  return { rootFontSize, chartFontSize, chartBarThickness }
}

