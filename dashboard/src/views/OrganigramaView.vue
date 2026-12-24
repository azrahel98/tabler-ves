<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import Button from '@/components/ui/button/Button.vue'
import PageHeader from '@/components/ui/page-header/PageHeader.vue'
import OrganigramaCard, { type CardNodeData } from '@/components/organigrama/OrganigramaCard.vue'
import OrganigramaBranch from '@/components/organigrama/OrganigramaBranch.vue'
import { api } from '@/services/api'
import { swr, TTL_MEDIO } from '@/services/cache'
import { getPersonalAvatarUrl, fetchEncargosVigentes } from '@/services/personal'
import {
  IconSitemap,
  IconBuildingSkyscraper,
  IconUser,
  IconSearch,
  IconRefresh,
  IconExternalLink,
  IconAlertCircle,
  IconZoomIn,
  IconZoomOut,
  IconMaximize,
  IconMinimize,
  IconX,
  IconChevronDown,
  IconChevronUp,
  IconFocus2,
  IconPrinter,
  IconUserOff,
  IconArrowNarrowUp,
  IconArrowNarrowDown,
} from '@tabler/icons-vue'

const router = useRouter()

const isLoading = ref<boolean>(true)
const errorMessage = ref<string | null>(null)
const searchQuery = ref<string>('')
const organigramaRaw = ref<CardNodeData[]>([])
const selectedGerenciaId = ref<number | 'all'>('all')
const zoomLevel = ref<number>(1)
const isFullscreen = ref<boolean>(false)
const organigramaContainer = ref<HTMLElement | null>(null)
const organigramaScrollArea = ref<HTMLElement | null>(null)
const organigramaContent = ref<HTMLElement | null>(null)
const selectedNodeDetail = ref<CardNodeData | null>(null)
const areAllExpanded = ref<boolean>(false)
const expandedNodes = ref<Record<string | number, boolean>>({})

const isPanning = ref<boolean>(false)
const panStartX = ref<number>(0)
const panStartY = ref<number>(0)
const panStartScrollLeft = ref<number>(0)
const panStartScrollTop = ref<number>(0)

let resizeObserver: ResizeObserver | null = null

const CARGOS_JEFATURA = new Set([
  'ALCALDE',
  'GERENTE MUNICIPAL',
  'SUBGERENTE',
])

const isEncargoVigente = (e: {
  tipo_evento?: string | null
  estado?: string | null
  fecha_salida?: string | null
  fecha_desde?: string | null
  fecha_hasta?: string | null
}): boolean => {
  const tipo = (e.tipo_evento || '').toLowerCase()
  if (!['encargatura', 'encargo_puesto', 'encargo_funciones'].includes(tipo)) return false
  if ((e.estado || '').toLowerCase() !== 'activo') return false
  if (e.fecha_salida) return false
  const now = new Date()
  const hoy = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const desde = e.fecha_desde ? e.fecha_desde.substring(0, 10) : null
  const hasta = e.fecha_hasta ? e.fecha_hasta.substring(0, 10) : null
  if (desde && desde > hoy) return false
  if (hasta && hasta < hoy) return false
  return true
}

const loadData = async () => {
  isLoading.value = true
  errorMessage.value = null
  try {
    const [data, encargosVigentes, eventosRaw, activosRaw] = await Promise.all([
      swr('GET:/api/dash/organigrama', () => api<CardNodeData[]>('/api/dash/organigrama'), { ttl: TTL_MEDIO }),
      fetchEncargosVigentes().catch(() => null),
      swr('GET:/api/dash/reporte_eventos', () => api<Array<{
        id: number
        tipo_evento: string
        estado: string | null
        nombre: string
        dni: string
        area_original: string
        area_nueva: string | null
        fecha_salida: string | null
        fecha_desde: string | null
        fecha_hasta: string | null
      }>>('/api/dash/reporte_eventos'), { ttl: TTL_MEDIO }).catch(() => null),
      swr('GET:/api/dash/activos', () => api<Array<{
        dni: string
        nombre: string
        area: string
        cargo: string
      }>>('/api/dash/activos'), { ttl: TTL_MEDIO }).catch(() => null),
    ])

    const tree = Array.isArray(data) ? data : []

    if (encargosVigentes || eventosRaw) {
      const encargosPorArea = new Map<string, { jefe: string; dni: string; condicion: string }>()
      const titularesPorArea = new Map<string, { jefe: string; dni: string }>()

      if (Array.isArray(activosRaw)) {
        for (const t of activosRaw) {
          const cargoNorm = normalize(t.cargo)
          const areaNorm = normalize(t.area)
          if (areaNorm && CARGOS_JEFATURA.has(cargoNorm)) {
            titularesPorArea.set(areaNorm, { jefe: t.nombre, dni: t.dni })
          }
        }
      }

      if (Array.isArray(eventosRaw)) {
        const vigentes = eventosRaw.filter(isEncargoVigente).sort((a, b) => a.id - b.id)
        for (const ev of vigentes) {
          const areaDestino = normalize(ev.area_nueva || ev.area_original)
          if (!areaDestino) continue
          const esFunciones = ev.tipo_evento.toLowerCase() === 'encargo_funciones'
          encargosPorArea.set(areaDestino, {
            jefe: `${ev.nombre} (${esFunciones ? 'Encargado de Funciones' : 'Encargado'})`,
            dni: ev.dni,
            condicion: esFunciones ? 'ENCARGADO DE FUNCIONES' : 'ENCARGADO',
          })
        }
      }

      if (Array.isArray(encargosVigentes)) {
        for (const enc of encargosVigentes) {
          const areaDestino = normalize(enc.area_encargada)
          if (!areaDestino || !enc.encargado_nombre || !enc.encargado_dni) continue
          const esFunciones = (enc.tipo_evento || '').toLowerCase() === 'encargo_funciones'
          encargosPorArea.set(areaDestino, {
            jefe: `${enc.encargado_nombre} (${esFunciones ? 'Encargado de Funciones' : 'Encargado'})`,
            dni: enc.encargado_dni,
            condicion: esFunciones ? 'ENCARGADO DE FUNCIONES' : 'ENCARGADO',
          })
        }
      }

      const reconcileNodes = (nodes: CardNodeData[]): CardNodeData[] =>
        nodes.map((node) => {
          const areaNorm = normalize(node.area)
          const subgerencias = node.subgerencias ? reconcileNodes(node.subgerencias) : []
          const encargo = encargosPorArea.get(areaNorm)
          const esNodoEncargado =
            (node.condicion || '').toUpperCase().includes('ENCARGADO') ||
            /\(ENCARGAD/i.test(node.jefe || '')

          if (encargo) {
            return {
              ...node,
              jefe: encargo.jefe,
              dni: encargo.dni,
              condicion: encargo.condicion,
              subgerencias,
            }
          }

          if (esNodoEncargado) {
            const titular = titularesPorArea.get(areaNorm)
            return {
              ...node,
              jefe: titular ? titular.jefe : null,
              dni: titular ? titular.dni : null,
              condicion: titular ? 'TITULAR' : null,
              subgerencias,
            }
          }

          return {
            ...node,
            subgerencias,
          }
        })

      organigramaRaw.value = reconcileNodes(tree)
    } else {
      organigramaRaw.value = tree
    }
  } catch (err: unknown) {
    organigramaRaw.value = []
    errorMessage.value = err instanceof Error ? err.message : 'Error al cargar la estructura del organigrama.'
  } finally {
    isLoading.value = false
    nextTick(() => {
      setTimeout(() => {
        fitToScreen()
      }, 80)
    })
  }
}

let rafId: number | null = null

const debouncedFitToScreen = () => {
  if (rafId !== null) cancelAnimationFrame(rafId)
  rafId = requestAnimationFrame(() => {
    fitToScreen()
    rafId = null
  })
}

const onFullscreenChange = () => {
  isFullscreen.value = !!document.fullscreenElement
  nextTick(() => {
    setTimeout(() => {
      fitToScreen()
    }, 120)
  })
}

onMounted(() => {
  loadData()
  window.addEventListener('resize', debouncedFitToScreen)
  document.addEventListener('fullscreenchange', onFullscreenChange)
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      debouncedFitToScreen()
    })
    watch(organigramaContainer, (el) => {
      if (el) resizeObserver?.observe(el)
    }, { immediate: true })
  }
})

onUnmounted(() => {
  window.removeEventListener('resize', debouncedFitToScreen)
  document.removeEventListener('fullscreenchange', onFullscreenChange)
  if (rafId !== null) cancelAnimationFrame(rafId)
  resizeObserver?.disconnect()
})

const normalize = (text?: string | null): string => {
  if (!text) return ''
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .trim()
}

const findInTree = (nodes: CardNodeData[], predicate: (n: CardNodeData) => boolean): CardNodeData | null => {
  for (const n of nodes) {
    if (predicate(n)) return n
    if (n.subgerencias) {
      const sub = findInTree(n.subgerencias, predicate)
      if (sub) return sub
    }
  }
  return null
}

const gerenciaMunicipalNode = computed<CardNodeData | null>(() => {
  const byRaw = organigramaRaw.value.find((item) => normalize(item.area).includes('GERENCIA MUNICIPAL'))
  if (byRaw) return byRaw
  return findInTree(organigramaRaw.value, (n) => normalize(n.area).includes('GERENCIA MUNICIPAL'))
})

const alcaldiaNode = computed<CardNodeData | null>(() => {
  const byRaw = organigramaRaw.value.find((item) => {
    const norm = normalize(item.area)
    return norm.includes('ALCALD') && !norm.includes('CONCEJO')
  })
  if (byRaw) return byRaw
  return findInTree(organigramaRaw.value, (n) => {
    const norm = normalize(n.area)
    return norm.includes('ALCALD') && !norm.includes('CONCEJO')
  })
})

const topLeaderNode = computed<CardNodeData | null>(() => {
  if (alcaldiaNode.value && gerenciaMunicipalNode.value && alcaldiaNode.value.id !== gerenciaMunicipalNode.value.id) {
    return alcaldiaNode.value
  }
  if (gerenciaMunicipalNode.value) return gerenciaMunicipalNode.value
  if (alcaldiaNode.value) return alcaldiaNode.value
  if (organigramaRaw.value.length > 0) return organigramaRaw.value[0]
  return null
})

const allDirectChildrenOfTop = computed<CardNodeData[]>(() => {
  const top = topLeaderNode.value
  if (!top) return []

  const list: CardNodeData[] = []
  if (top.subgerencias && top.subgerencias.length > 0) {
    list.push(...top.subgerencias)
  }

  for (const item of organigramaRaw.value) {
    if (item.id !== top.id && !list.some((c) => c.id === item.id)) {
      list.push(item)
    }
  }

  return list
})

const controlNodes = computed<CardNodeData[]>(() => {
  return allDirectChildrenOfTop.value.filter((item) => {
    const n = normalize(item.area)
    return n.includes('CONTROL') || n.includes('OCI') || n.includes('PROCURADUR')
  })
})

const secretariaNodes = computed<CardNodeData[]>(() => {
  return allDirectChildrenOfTop.value.filter((item) => {
    const n = normalize(item.area)
    return n.includes('SECRETAR')
  })
})

const apoyoNodes = computed<CardNodeData[]>(() => {
  return allDirectChildrenOfTop.value.filter((item) => {
    const n = normalize(item.area)
    return (n.includes('ADMINISTRACION') && !n.includes('TRIBUTARIA')) || n.includes('RECURSOS HUMANOS')
  })
})

const asesoramientoNodes = computed<CardNodeData[]>(() => {
  return allDirectChildrenOfTop.value.filter((item) => {
    const n = normalize(item.area)
    return n.includes('ASESORIA') || n.includes('JURIDIC') || n.includes('PLANEAMIENTO') || n.includes('PRESUPUESTO') || n.includes('INTEGRIDAD')
  })
})

const gerenciasLineaNodes = computed<CardNodeData[]>(() => {
  const handledIds = new Set<number>()

  if (topLeaderNode.value) handledIds.add(topLeaderNode.value.id || 0)
  if (gerenciaMunicipalNode.value) handledIds.add(gerenciaMunicipalNode.value.id || 0)
  if (alcaldiaNode.value) handledIds.add(alcaldiaNode.value.id || 0)

  for (const node of controlNodes.value) handledIds.add(node.id || 0)
  for (const node of secretariaNodes.value) handledIds.add(node.id || 0)
  for (const node of apoyoNodes.value) handledIds.add(node.id || 0)
  for (const node of asesoramientoNodes.value) handledIds.add(node.id || 0)

  return allDirectChildrenOfTop.value.filter((item) => !handledIds.has(item.id || 0))
})


const displayedGerenciasLinea = computed<CardNodeData[]>(() => {
  if (selectedGerenciaId.value === 'all') {
    return gerenciasLineaNodes.value
  }
  const found = findInTree(organigramaRaw.value, (n) => n.id === selectedGerenciaId.value)
  if (found) return [found]
  return gerenciasLineaNodes.value
})

const normalizedSearchQuery = computed(() => normalize(searchQuery.value))

const isSearchMatch = (text?: string | null, jefe?: string | null, dni?: string | null): boolean => {
  const q = normalizedSearchQuery.value
  if (!q) return false
  const matchArea = normalize(text).includes(q)
  const matchJefe = normalize(jefe).includes(q)
  const matchDni = normalize(dni).includes(q)
  return matchArea || matchJefe || matchDni
}

interface FlatNode {
  node: CardNodeData
  ancestors: number[]
}

const flattenTree = (nodes: CardNodeData[], ancestors: number[] = [], out: FlatNode[] = []): FlatNode[] => {
  for (const n of nodes) {
    out.push({ node: n, ancestors })
    if (n.subgerencias && n.subgerencias.length > 0) {
      flattenTree(n.subgerencias, n.id !== undefined ? [...ancestors, n.id] : ancestors, out)
    }
  }
  return out
}

const flatNodes = computed<FlatNode[]>(() => flattenTree(organigramaRaw.value))

const treeStats = computed(() => {
  const all = flatNodes.value
  const conTitular = all.filter((f) => !!f.node.jefe).length
  return { total: all.length, conTitular, sinTitular: all.length - conTitular }
})

const searchMatches = computed<FlatNode[]>(() => {
  if (!normalizedSearchQuery.value) return []
  return flatNodes.value.filter((f) => isSearchMatch(f.node.area, f.node.jefe, f.node.dni))
})

const activeMatchIndex = ref<number>(0)

const scrollToNode = (id: number | undefined) => {
  if (id === undefined || !organigramaContent.value) return
  const el = organigramaContent.value.querySelector<HTMLElement>(`[data-node-id="${id}"]`)
  el?.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' })
}

const goToMatch = (delta: number) => {
  const total = searchMatches.value.length
  if (total === 0) return
  activeMatchIndex.value = (activeMatchIndex.value + delta + total) % total
  const match = searchMatches.value[activeMatchIndex.value]
  if (!match) return
  const expanded = { ...expandedNodes.value }
  for (const ancestorId of match.ancestors) expanded[ancestorId] = true
  expandedNodes.value = expanded
  nextTick(() => {
    setTimeout(() => scrollToNode(match.node.id), 60)
  })
}

watch(searchMatches, (matches) => {
  activeMatchIndex.value = -1
  if (matches.length > 0) goToMatch(1)
})

const centerScroll = (smooth = true) => {
  nextTick(() => {
    if (!organigramaScrollArea.value) return
    const el = organigramaScrollArea.value
    const targetLeft = Math.max(0, (el.scrollWidth - el.clientWidth) / 2)
    const targetTop = Math.max(0, (el.scrollHeight - el.clientHeight) / 2)
    el.scrollTo({
      left: targetLeft,
      top: targetTop,
      behavior: smooth ? 'smooth' : 'instant',
    })
  })
}

const onPanStart = (e: MouseEvent) => {
  if ((e.target as HTMLElement)?.closest('button, a, input, select, [role="button"]')) return
  isPanning.value = true
  panStartX.value = e.pageX
  panStartY.value = e.pageY
  if (organigramaScrollArea.value) {
    panStartScrollLeft.value = organigramaScrollArea.value.scrollLeft
    panStartScrollTop.value = organigramaScrollArea.value.scrollTop
  }
}

const onPanMove = (e: MouseEvent) => {
  if (!isPanning.value || !organigramaScrollArea.value) return
  const dx = e.pageX - panStartX.value
  const dy = e.pageY - panStartY.value
  organigramaScrollArea.value.scrollLeft = panStartScrollLeft.value - dx
  organigramaScrollArea.value.scrollTop = panStartScrollTop.value - dy
}

const onPanEnd = () => {
  isPanning.value = false
}

const zoomIn = () => {
  zoomLevel.value = Math.min(1.4, Number((zoomLevel.value + 0.1).toFixed(2)))
  centerScroll(true)
}

const zoomOut = () => {
  zoomLevel.value = Math.max(0.3, Number((zoomLevel.value - 0.1).toFixed(2)))
  centerScroll(true)
}

const resetZoom = () => {
  zoomLevel.value = 1
  centerScroll(true)
}

const onWheel = (e: WheelEvent) => {
  if (!e.ctrlKey) return
  e.preventDefault()
  const step = e.deltaY < 0 ? 0.1 : -0.1
  zoomLevel.value = Math.min(1.4, Math.max(0.3, Number((zoomLevel.value + step).toFixed(2))))
}

const toggleFullscreen = () => {
  if (!organigramaContainer.value) return
  if (!document.fullscreenElement) {
    organigramaContainer.value.requestFullscreen().then(() => {
      isFullscreen.value = true
      nextTick(() => {
        setTimeout(() => {
          fitToScreen()
        }, 120)
      })
    }).catch(() => { })
  } else {
    document.exitFullscreen().then(() => {
      isFullscreen.value = false
      nextTick(() => {
        setTimeout(() => {
          fitToScreen()
        }, 120)
      })
    }).catch(() => { })
  }
}

const PRINT_WIDTH_PX = 1046
const PRINT_HEIGHT_PX = 718

const printOrganigrama = () => {
  const content = organigramaContent.value
  if (!content) return

  const currentZoom = zoomLevel.value || 1
  const rect = content.getBoundingClientRect()
  const naturalWidth = rect.width / currentZoom || 1
  const naturalHeight = rect.height / currentZoom || 1
  const printScale = Math.min(1, PRINT_WIDTH_PX / naturalWidth, PRINT_HEIGHT_PX / naturalHeight)

  const clone = content.cloneNode(true) as HTMLElement
  clone.style.zoom = String(printScale)

  const styles = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'))
    .map((el) => el.outerHTML)
    .join('\n')

  const iframe = document.createElement('iframe')
  iframe.setAttribute('aria-hidden', 'true')
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden'
  document.body.appendChild(iframe)

  const doc = iframe.contentDocument
  if (!doc) {
    iframe.remove()
    return
  }

  doc.open()
  doc.write(`<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <base href="${document.baseURI}">
  <title>Organigrama Institucional - MDVES</title>
  ${styles}
  <style>
    @page { size: A4 landscape; margin: 10mm; }
    html, body { margin: 0; background: #fff; }
    * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    button { display: none !important; }
    .print-root { display: flex; justify-content: center; }
  </style>
</head>
<body><div class="print-root">${clone.outerHTML}</div></body>
</html>`)
  doc.close()

  const win = iframe.contentWindow
  if (!win) {
    iframe.remove()
    return
  }

  const cleanup = () => setTimeout(() => iframe.remove(), 0)
  win.addEventListener('afterprint', cleanup, { once: true })

  const print = () => {
    win.focus()
    win.print()
  }
  if (doc.readyState === 'complete') print()
  else win.addEventListener('load', print, { once: true })
}

const allStaffNodes = computed(() => {
  const list: { node: CardNodeData; variant: 'cyan' | 'yellow' | 'purple' | 'green'; category: string }[] = []
  for (const n of controlNodes.value) {
    list.push({ node: n, variant: 'cyan', category: 'Control' })
  }
  for (const n of secretariaNodes.value) {
    list.push({ node: n, variant: 'yellow', category: 'Secretaría' })
  }
  for (const n of asesoramientoNodes.value) {
    list.push({ node: n, variant: 'green', category: 'Asesoría' })
  }
  for (const n of apoyoNodes.value) {
    list.push({ node: n, variant: 'purple', category: 'Apoyo' })
  }
  return list
})

const getCategoryBadgeClass = (category: string) => {
  switch (category) {
    case 'Control':
      return 'bg-cyan-50 dark:bg-cyan-950/70 text-cyan-700 dark:text-cyan-300 border-cyan-200 dark:border-cyan-800'
    case 'Secretaría':
      return 'bg-yellow-50 dark:bg-yellow-950/70 text-yellow-700 dark:text-yellow-300 border-yellow-200 dark:border-yellow-800'
    case 'Apoyo':
      return 'bg-sky-50 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800'
    case 'Asesoría':
      return 'bg-lime-50 dark:bg-lime-950/70 text-lime-800 dark:text-lime-300 border-lime-200 dark:border-lime-800'
    default:
      return 'bg-muted text-muted-foreground border-border'
  }
}

const isNodeExpanded = (nodeId: number | string | undefined): boolean => {
  if (nodeId === undefined) return false
  if (areAllExpanded.value) {
    return expandedNodes.value[nodeId] !== false
  }
  return !!expandedNodes.value[nodeId]
}

const toggleNodeExpansion = (nodeId: number | string | undefined) => {
  if (nodeId === undefined) return
  if (areAllExpanded.value) {
    const current = expandedNodes.value[nodeId] !== false
    expandedNodes.value = { ...expandedNodes.value, [nodeId]: !current }
  } else {
    const current = !!expandedNodes.value[nodeId]
    expandedNodes.value = { ...expandedNodes.value, [nodeId]: !current }
  }
  nextTick(() => {
    fitToScreen()
  })
}

const toggleAllNodes = () => {
  areAllExpanded.value = !areAllExpanded.value
  expandedNodes.value = {}
  nextTick(() => {
    fitToScreen()
  })
}

const fitToScreen = () => {
  if (!organigramaScrollArea.value || !organigramaContent.value) return
  const area = organigramaScrollArea.value
  const content = organigramaContent.value

  const paddingX = window.innerWidth < 640 ? 32 : 64
  const paddingY = window.innerWidth < 640 ? 32 : 64
  const containerWidth = Math.max(200, area.clientWidth - paddingX)
  const containerHeight = Math.max(200, area.clientHeight - paddingY)

  const currentZoom = zoomLevel.value || 1
  const rect = content.getBoundingClientRect()
  const contentWidth = (rect.width / currentZoom) || 1
  const contentHeight = (rect.height / currentZoom) || 1

  const isMobile = window.innerWidth < 768
  const isTablet = window.innerWidth >= 768 && window.innerWidth < 1024
  const scaleX = containerWidth / contentWidth
  const scaleY = containerHeight / contentHeight
  const rawScale = Math.min(scaleX, scaleY, 1)

  const minScale = isMobile ? 0.6 : isTablet ? 0.5 : 0.45
  const calculatedScale = Math.max(minScale, Math.min(1.05, Number(rawScale.toFixed(2))))

  zoomLevel.value = calculatedScale

  centerScroll(false)
}

watch(selectedGerenciaId, (val) => {
  if (val !== 'all') {
    expandedNodes.value = { ...expandedNodes.value, [val]: true }
  }
  nextTick(() => {
    setTimeout(() => {
      fitToScreen()
    }, 50)
  })
})

const goToPerfil = (dni?: string | null) => {
  if (!dni) return
  router.push({ name: 'perfil', params: { dni } })
}

const openNodeDetail = (node: CardNodeData) => {
  selectedNodeDetail.value = node
}

const closeNodeDetail = () => {
  selectedNodeDetail.value = null
}
</script>

<template>
  <div class="mx-auto w-full max-w-6xl space-y-4 px-4 pb-16">
    <PageHeader title="Organigrama" subtitle="Estructura orgánica y titulares por dependencia">
      <template #actions>
        <Button variant="outline" size="xs" title="Recargar organigrama" :loading="isLoading" @click="loadData">
          <IconRefresh class="size-3.5" />
          <span class="hidden sm:inline">Actualizar</span>
        </Button>
      </template>
    </PageHeader>

    <div v-if="isLoading" class="space-y-4">
      <div v-for="i in 3" :key="i" class="h-44 rounded-xl bg-card border border-border animate-pulse p-4">
        <div class="h-6 w-52 bg-muted rounded mb-3"></div>
        <div class="h-4 w-80 bg-muted/60 rounded mb-6"></div>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div class="h-12 bg-muted/40 rounded-xl"></div>
          <div class="h-12 bg-muted/40 rounded-xl"></div>
          <div class="h-12 bg-muted/40 rounded-xl"></div>
        </div>
      </div>
    </div>

    <div v-else-if="errorMessage"
      class="p-4 rounded-xl bg-destructive/10 border border-destructive/20 text-center space-y-3">
      <IconAlertCircle class="size-10 text-destructive mx-auto" />
      <p class="text-xs font-semibold text-destructive">{{ errorMessage }}</p>
      <Button variant="outline" size="sm" @click="loadData">
        <IconRefresh class="size-4" />
        <span>Reintentar carga</span>
      </Button>
    </div>

    <div v-else-if="organigramaRaw.length === 0"
      class="p-16 text-center rounded-xl border border-dashed border-border bg-card">
      <IconSitemap class="size-12 text-muted-foreground mx-auto mb-3 opacity-40" />
      <p class="text-title font-bold text-foreground">No se encontraron registros en el organigrama</p>
      <p class="text-meta text-muted-foreground mt-1 max-w-sm mx-auto">
        No se obtuvo información de áreas o dependencias desde el servidor.
      </p>
    </div>

    <div v-else ref="organigramaContainer"
      class="relative w-full rounded-xl border border-border bg-card shadow-2xs overflow-hidden flex flex-col"
      :class="isFullscreen ? 'fixed inset-0 z-50 rounded-none border-0 h-dvh w-dvw' : 'h-[72dvh] min-h-[26rem] max-h-[54rem]'">

      <!-- Barra de herramientas: una sola, compartida con pantalla completa -->
      <div class="flex flex-col lg:flex-row lg:items-center gap-2 border-b border-border bg-card px-3 py-2 shrink-0">
        <div class="flex items-center gap-2 min-w-0">
          <div v-if="isFullscreen" class="hidden sm:flex items-center gap-1.5 pe-2 border-e border-border shrink-0">
            <IconSitemap class="size-4 text-primary" />
            <span class="text-meta font-bold text-foreground whitespace-nowrap">Organigrama MDVES</span>
          </div>

          <div class="relative w-full sm:w-80">
            <IconSearch class="absolute inset-s-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <input v-model="searchQuery" type="text" placeholder="Buscar dependencia, titular o DNI..."
              class="w-full h-8 ps-9 text-meta rounded-lg border border-border bg-background focus:outline-hidden focus:border-primary focus:ring-1 focus:ring-primary transition"
              :class="searchQuery ? 'pe-28' : 'pe-3'"
              @keydown.enter.prevent="goToMatch($event.shiftKey ? -1 : 1)"
              @keydown.esc="searchQuery = ''" />
            <div v-if="searchQuery" class="absolute inset-e-1.5 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
              <span class="text-nano font-mono font-semibold px-1 whitespace-nowrap"
                :class="searchMatches.length > 0 ? 'text-muted-foreground' : 'text-destructive'">
                {{ searchMatches.length > 0 ? `${activeMatchIndex + 1} / ${searchMatches.length}` : 'Sin resultados' }}
              </span>
              <button type="button"
                class="p-0.5 rounded text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-40"
                title="Coincidencia anterior (Shift + Enter)" :disabled="searchMatches.length < 2" @click="goToMatch(-1)">
                <IconArrowNarrowUp class="size-3.5" />
              </button>
              <button type="button"
                class="p-0.5 rounded text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-40"
                title="Siguiente coincidencia (Enter)" :disabled="searchMatches.length < 2" @click="goToMatch(1)">
                <IconArrowNarrowDown class="size-3.5" />
              </button>
              <button type="button" class="p-0.5 rounded text-muted-foreground hover:text-foreground hover:bg-muted"
                title="Limpiar búsqueda" @click="searchQuery = ''">
                <IconX class="size-3.5" />
              </button>
            </div>
          </div>
        </div>

        <div class="flex items-center gap-1.5 flex-wrap lg:ms-auto">
          <Button variant="outline" size="xs"
            :title="areAllExpanded ? 'Colapsar dependencias subordinadas' : 'Expandir todas las dependencias subordinadas'"
            @click="toggleAllNodes">
            <IconChevronUp v-if="areAllExpanded" class="size-3.5" />
            <IconChevronDown v-else class="size-3.5" />
            <span>{{ areAllExpanded ? 'Colapsar todo' : 'Expandir todo' }}</span>
          </Button>

          <Button variant="outline" size="xs" title="Ajustar escala para ver el organigrama completo"
            @click="fitToScreen">
            <span>Ajustar vista</span>
          </Button>

          <Button variant="outline" size="xs" title="Centrar organigrama en el visor" @click="centerScroll(true)">
            <IconFocus2 class="size-3.5" />
            <span class="hidden sm:inline">Centrar</span>
          </Button>

          <div class="flex items-center h-7 rounded-lg border border-border bg-background overflow-hidden">
            <button type="button"
              class="h-full px-1.5 text-muted-foreground hover:text-foreground hover:bg-muted transition cursor-pointer"
              title="Alejar (Ctrl + rueda)" @click="zoomOut">
              <IconZoomOut class="size-3.5" />
            </button>
            <button type="button"
              class="h-full min-w-11 text-meta font-mono font-semibold text-foreground hover:bg-muted transition border-x border-border cursor-pointer tabular-nums"
              title="Restablecer zoom a 100%" @click="resetZoom">
              {{ Math.round(zoomLevel * 100) }}%
            </button>
            <button type="button"
              class="h-full px-1.5 text-muted-foreground hover:text-foreground hover:bg-muted transition cursor-pointer"
              title="Acercar (Ctrl + rueda)" @click="zoomIn">
              <IconZoomIn class="size-3.5" />
            </button>
          </div>

          <Button variant="outline" size="xs" title="Imprimir organigrama" :disabled="!organigramaContent"
            @click="printOrganigrama">
            <IconPrinter class="size-3.5" />
            <span class="hidden sm:inline">Imprimir</span>
          </Button>

          <Button variant="outline" size="xs"
            :title="isFullscreen ? 'Salir de pantalla completa (Esc)' : 'Pantalla completa'" @click="toggleFullscreen">
            <IconMaximize v-if="!isFullscreen" class="size-3.5" />
            <IconMinimize v-else class="size-3.5" />
            <span v-if="isFullscreen">Salir</span>
          </Button>
        </div>
      </div>

      <div ref="organigramaScrollArea"
        class="w-full flex-1 min-h-0 overflow-auto p-4 flex select-none transition-colors"
        :class="isPanning ? 'cursor-grabbing' : 'cursor-grab'"
        style="background-image: radial-gradient(var(--color-border) 1px, transparent 1px); background-size: 24px 24px;"
        @mousedown="onPanStart"
        @mousemove="onPanMove"
        @mouseup="onPanEnd"
        @mouseleave="onPanEnd"
        @wheel="onWheel"
        @dblclick="centerScroll(true)">
        <div class="m-auto flex flex-col items-center min-w-max pb-8">
          <div ref="organigramaContent"
            class="transition-transform duration-150 origin-top flex flex-col items-center pb-6"
            :style="{ zoom: zoomLevel }">
          <div class="flex flex-col items-center">
            <span
              class="text-nano font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/70 px-2.5 py-0.5 rounded-full border border-blue-200 dark:border-blue-800 shadow-2xs mb-1">
              Alta Dirección
            </span>

            <OrganigramaCard v-if="topLeaderNode" :node="topLeaderNode" variant="blue"
              :is-highlighted="isSearchMatch(topLeaderNode.area, topLeaderNode.jefe, topLeaderNode.dni)"
              @select="openNodeDetail" @profile="goToPerfil" />

            <div v-if="gerenciaMunicipalNode && topLeaderNode && gerenciaMunicipalNode.id !== topLeaderNode.id"
              class="flex flex-col items-center">
              <div class="w-0.5 h-3 bg-border"></div>
              <OrganigramaCard :node="gerenciaMunicipalNode" variant="blue"
                :is-highlighted="isSearchMatch(gerenciaMunicipalNode.area, gerenciaMunicipalNode.jefe, gerenciaMunicipalNode.dni)"
                @select="openNodeDetail" @profile="goToPerfil" />
            </div>
          </div>

          <div v-if="allStaffNodes.length > 0" class="flex flex-col items-center w-full mt-0">
            <div class="w-0.5 h-3.5 bg-border"></div>
            <span
              class="text-nano font-bold uppercase tracking-wider text-muted-foreground bg-muted/80 px-2.5 py-0.5 rounded-full border border-border shadow-2xs">
              Órganos de Asesoramiento, Apoyo y Control
            </span>
            <div class="w-0.5 h-2.5 bg-border"></div>

            <div class="relative flex justify-center items-start flex-nowrap">
              <div v-for="(item, idx) in allStaffNodes" :key="item.node.id || idx"
                class="relative flex flex-col items-center px-1.5 sm:px-2 shrink-0">
                <div v-if="allStaffNodes.length > 1" class="absolute top-0 h-0.5 bg-border" :class="[
                  idx === 0 ? 'left-1/2 right-0' : '',
                  idx === allStaffNodes.length - 1 ? 'left-0 right-1/2' : '',
                  idx > 0 && idx < allStaffNodes.length - 1 ? 'left-0 right-0' : ''
                ]"></div>
                <div class="w-0.5 h-2.5 bg-border"></div>

                <div class="flex flex-col items-center">
                  <span class="text-nano font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border mb-1"
                    :class="getCategoryBadgeClass(item.category)">
                    {{ item.category }}
                  </span>

                  <OrganigramaCard :node="item.node" :variant="item.variant" compact
                    :is-highlighted="isSearchMatch(item.node.area, item.node.jefe, item.node.dni)"
                    @select="openNodeDetail" @profile="goToPerfil" />

                  <button v-if="item.node.subgerencias && item.node.subgerencias.length > 0" type="button"
                    class="mt-1 px-2 py-0.5 rounded-full text-nano font-semibold border transition-all flex items-center gap-1 shadow-2xs cursor-pointer min-h-8 lg:min-h-0"
                    :class="isNodeExpanded(item.node.id)
                      ? 'bg-muted text-foreground border-border'
                      : 'bg-background hover:bg-muted text-muted-foreground hover:text-foreground border-border'"
                    @click.stop="toggleNodeExpansion(item.node.id)">
                    <span>{{ item.node.subgerencias.length }} dependencias</span>
                    <IconChevronUp v-if="isNodeExpanded(item.node.id)" class="size-3" />
                    <IconChevronDown v-else class="size-3" />
                  </button>

                  <div
                    v-if="item.node.subgerencias && item.node.subgerencias.length > 0 && isNodeExpanded(item.node.id)"
                    class="w-full mt-1">
                    <div class="w-0.5 h-2 bg-border mx-auto"></div>
                    <div class="flex flex-col items-center w-full space-y-1.5">
                      <OrganigramaBranch v-for="sub in item.node.subgerencias" :key="sub.id" :node="sub"
                        :search-query="searchQuery" :variant="item.variant" @select="openNodeDetail"
                        @profile="goToPerfil" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div v-if="displayedGerenciasLinea.length > 0" class="flex flex-col items-center w-full mt-0">
            <div class="w-0.5 h-3.5 bg-border"></div>
            <span
              class="text-nano font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/70 px-2.5 py-0.5 rounded-full border border-amber-200 dark:border-amber-800 shadow-2xs">
              Órganos de Línea
            </span>
            <div class="w-0.5 h-2.5 bg-border"></div>

            <div class="relative flex justify-center items-start flex-nowrap">
              <div v-for="(gerencia, idx) in displayedGerenciasLinea" :key="gerencia.id || idx"
                class="relative flex flex-col items-center px-1.5 sm:px-2 shrink-0">
                <div v-if="displayedGerenciasLinea.length > 1" class="absolute top-0 h-0.5 bg-border" :class="[
                  idx === 0 ? 'left-1/2 right-0' : '',
                  idx === displayedGerenciasLinea.length - 1 ? 'left-0 right-1/2' : '',
                  idx > 0 && idx < displayedGerenciasLinea.length - 1 ? 'left-0 right-0' : ''
                ]"></div>
                <div class="w-0.5 h-2.5 bg-border"></div>

                <div class="flex flex-col items-center">
                  <OrganigramaCard :node="gerencia" variant="orange" compact
                    :is-highlighted="isSearchMatch(gerencia.area, gerencia.jefe, gerencia.dni)" @select="openNodeDetail"
                    @profile="goToPerfil" />

                  <button v-if="gerencia.subgerencias && gerencia.subgerencias.length > 0" type="button"
                    class="mt-1 px-2 py-0.5 rounded-full text-nano font-semibold border transition-all flex items-center gap-1 shadow-2xs cursor-pointer min-h-8 lg:min-h-0"
                    :class="isNodeExpanded(gerencia.id)
                      ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-200 border-amber-300 dark:border-amber-700'
                      : 'bg-background hover:bg-muted text-muted-foreground hover:text-foreground border-border'"
                    @click.stop="toggleNodeExpansion(gerencia.id)">
                    <span>{{ gerencia.subgerencias.length }} subgerencia{{ gerencia.subgerencias.length > 1 ? 's' : ''
                    }}</span>
                    <IconChevronUp v-if="isNodeExpanded(gerencia.id)" class="size-3" />
                    <IconChevronDown v-else class="size-3" />
                  </button>

                  <div v-else
                    class="mt-1 text-nano text-muted-foreground/80 italic text-center px-2 py-0.5 rounded border border-dashed border-border/60">
                    Sin subgerencias
                  </div>

                  <div v-if="gerencia.subgerencias && gerencia.subgerencias.length > 0 && isNodeExpanded(gerencia.id)"
                    class="w-full mt-1">
                    <div class="w-0.5 h-2 bg-border mx-auto"></div>
                    <div class="flex flex-col items-center w-full space-y-1.5">
                      <OrganigramaBranch v-for="sub in gerencia.subgerencias" :key="sub.id" :node="sub"
                        :search-query="searchQuery" variant="orange-sub" @select="openNodeDetail"
                        @profile="goToPerfil" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          </div>
        </div>
      </div>

      <!-- Pie: leyenda de colores y resumen -->
      <div
        class="flex items-center justify-between gap-x-4 gap-y-1.5 flex-wrap border-t border-border bg-card px-3 py-1.5 shrink-0 text-nano">
        <div class="flex items-center gap-x-3 gap-y-1 flex-wrap text-muted-foreground">
          <span class="flex items-center gap-1"><span class="size-2 rounded-sm bg-blue-600"></span>Alta Dirección</span>
          <span class="flex items-center gap-1"><span class="size-2 rounded-sm bg-cyan-300 dark:bg-cyan-700"></span>Control</span>
          <span class="flex items-center gap-1"><span class="size-2 rounded-sm bg-yellow-300 dark:bg-yellow-700"></span>Secretaría</span>
          <span class="flex items-center gap-1"><span class="size-2 rounded-sm bg-lime-400 dark:bg-lime-700"></span>Asesoría</span>
          <span class="flex items-center gap-1"><span class="size-2 rounded-sm bg-sky-600"></span>Apoyo</span>
          <span class="flex items-center gap-1"><span class="size-2 rounded-sm bg-amber-500"></span>Órganos de Línea</span>
          <span class="flex items-center gap-1"><span class="size-2 rounded-sm bg-amber-200 dark:bg-amber-800"></span>Subgerencia</span>
        </div>
        <div class="flex items-center gap-x-3 gap-y-1 flex-wrap">
          <span class="text-muted-foreground"><b class="font-semibold text-foreground tabular-nums">{{ treeStats.total }}</b> dependencias</span>
          <span class="text-muted-foreground"><b class="font-semibold text-foreground tabular-nums">{{ treeStats.conTitular }}</b> con titular</span>
          <span v-if="treeStats.sinTitular > 0" class="flex items-center gap-1 text-amber-700 dark:text-amber-400">
            <IconUserOff class="size-3" />
            <b class="font-semibold tabular-nums">{{ treeStats.sinTitular }}</b> sin titular
          </span>
          <span class="hidden md:inline text-muted-foreground/70">Arrastra para mover · Ctrl + rueda para zoom · doble clic para centrar</span>
        </div>
      </div>
    </div>
    <div v-if="selectedNodeDetail"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-xs"
      @click.self="closeNodeDetail">
      <div
        class="w-full max-w-md rounded-xl border border-border bg-card p-4 shadow-xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
        <div class="flex items-start justify-between gap-3">
          <div class="flex items-center gap-3">
            <div class="size-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <IconBuildingSkyscraper class="size-5" />
            </div>
            <div>
              <span class="text-micro font-mono font-semibold text-primary uppercase tracking-wider">
                Ficha Institucional
              </span>
              <h3 class="text-xs font-bold text-foreground leading-snug">
                {{ selectedNodeDetail.area }}
              </h3>
            </div>
          </div>
          <button type="button"
            class="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition"
            @click="closeNodeDetail">
            <IconX class="size-4" />
          </button>
        </div>

        <div class="rounded-xl border border-border/70 p-3.5 bg-muted/20 space-y-2">
          <div class="flex items-center justify-between text-meta">
            <span class="text-muted-foreground">Código interno:</span>
            <span class="font-mono font-semibold text-foreground">
              {{ selectedNodeDetail.id ? `#${selectedNodeDetail.id}` : 'Institucional' }}
            </span>
          </div>
          <div v-if="selectedNodeDetail.subgerencias && selectedNodeDetail.subgerencias.length > 0"
            class="flex items-center justify-between text-meta">
            <span class="text-muted-foreground">Dependencias subordinadas:</span>
            <span class="font-semibold text-foreground">{{ selectedNodeDetail.subgerencias.length }}</span>
          </div>
        </div>

        <div class="space-y-3">
          <h4 class="text-meta font-bold text-foreground uppercase tracking-wider">
            Titular Asignado
          </h4>
          <div v-if="selectedNodeDetail.jefe"
            class="flex items-center gap-3.5 p-3.5 rounded-xl border border-border bg-background">
            <img v-if="selectedNodeDetail.dni" v-auth-src="getPersonalAvatarUrl(selectedNodeDetail.dni)"
              :alt="selectedNodeDetail.jefe" class="size-12 rounded-xl object-cover border border-border shrink-0"
              @error="($event.target as HTMLElement).style.display = 'none'" />
            <div v-else
              class="size-12 rounded-xl bg-muted flex items-center justify-center shrink-0 text-muted-foreground">
              <IconUser class="size-6" />
            </div>

            <div class="min-w-0 flex-1">
              <p class="text-meta font-bold text-foreground truncate">
                {{ selectedNodeDetail.jefe }}
              </p>
              <p class="text-meta text-muted-foreground font-mono mt-0.5">
                DNI: {{ selectedNodeDetail.dni || 'No registrado' }}
              </p>
            </div>

            <Button v-if="selectedNodeDetail.dni" variant="outline" size="xs"
              @click="goToPerfil(selectedNodeDetail.dni); closeNodeDetail()">
              <IconExternalLink class="size-3.5" />
              <span>Ver Perfil</span>
            </Button>
          </div>
          <div v-else
            class="p-3.5 rounded-xl border border-dashed border-border text-center text-meta text-muted-foreground">
            No se encuentra registrada una jefatura titular actualmente para esta área.
          </div>
        </div>

        <div v-if="selectedNodeDetail.subgerencias && selectedNodeDetail.subgerencias.length > 0" class="space-y-2">
          <h4 class="text-meta font-bold text-foreground uppercase tracking-wider">
            Dependencias Subordinadas ({{ selectedNodeDetail.subgerencias.length }})
          </h4>
          <div
            class="max-h-40 overflow-y-auto divide-y divide-border/60 rounded-xl border border-border bg-background text-meta">
            <div v-for="(sub, idx) in selectedNodeDetail.subgerencias" :key="sub.id || idx"
              class="p-2.5 flex items-center justify-between gap-2 hover:bg-muted/30 transition">
              <span class="truncate font-medium text-foreground">{{ sub.area }}</span>
              <span v-if="sub.jefe" class="text-micro text-muted-foreground truncate max-w-36 font-mono">
                {{ sub.jefe }}
              </span>
            </div>
          </div>
        </div>

        <div class="flex justify-end gap-2 pt-2 border-t border-border">
          <Button variant="outline" size="sm" @click="closeNodeDetail">
            Cerrar
          </Button>
        </div>
      </div>
    </div>
  </div>
</template>
