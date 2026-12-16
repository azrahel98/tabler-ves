const PRELINE_COLLECTIONS = [
  '$hsCopyMarkupCollection',
  '$hsAccordionCollection',
  '$hsCarouselCollection',
  '$hsCollapseCollection',
  '$hsComboBoxCollection',
  '$hsDataTableCollection',
  '$hsDatepickerCollection',
  '$hsDropdownCollection',
  '$hsFileUploadCollection',
  '$hsInputNumberCollection',
  '$hsLayoutSplitterCollection',
  '$hsOverlayCollection',
  '$hsPinInputCollection',
  '$hsRangeSliderCollection',
  '$hsRemoveElementCollection',
  '$hsScrollNavCollection',
  '$hsScrollspyCollection',
  '$hsSelectCollection',
  '$hsStepperCollection',
  '$hsStrongPasswordCollection',
  '$hsTabsCollection',
  '$hsTextareaAutoHeightCollection',
  '$hsThemeSwitchCollection',
  '$hsToggleCountCollection',
  '$hsTogglePasswordCollection',
  '$hsTooltipCollection',
  '$hsTreeViewCollection',
] as const

/**
 * `preline/non-auto` no inicializa los arreglos globales `$hs*Collection` al
 * instanciar clases manualmente (`new HSSelect`, `new HSInputNumber`, etc.),
 * lo que provoca un TypeError en `.destroy()` durante `onBeforeUnmount` y
 * rompe la actualización de `<router-view />`.
 */
export function ensurePrelineCollections(): void {
  if (typeof window === 'undefined') return
  const w = window as unknown as Record<string, unknown>
  for (const key of PRELINE_COLLECTIONS) {
    if (!Array.isArray(w[key])) {
      w[key] = []
    }
  }
}

export function safeDestroyPreline(instance: { destroy?: () => void } | null | undefined): void {
  if (!instance?.destroy) return
  ensurePrelineCollections()
  try {
    instance.destroy()
  } catch {
    // Si Vue ya retiró algún nodo padre durante el desmontaje, evitamos abortar el patch del router.
  }
}
