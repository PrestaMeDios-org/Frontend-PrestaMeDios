import { Badge } from "../../../components/ui/Badge"
import { useC } from "../../../theme"
import { etiquetaSemaforo, SEMAFORO_LABEL } from "../services/disciplina"
import type { Semaforo as ColorSemaforo } from "../types"

/** Colores del semáforo con los tokens del tema (SPEC-10): verde, ámbar y rojo. */
export function colorSemaforo(C: ReturnType<typeof useC>, s: ColorSemaforo) {
  if (s === "verde") return { color: C.available, bg: C.availableBg }
  if (s === "amarillo") return { color: C.pending, bg: C.pendingBg }
  return { color: C.occupied, bg: C.occupiedBg }
}

/** Semáforo disciplinario de USR-09 (SPEC-13 RN-107), con `aria-label` para lectores. */
export function Semaforo({ valor }: { valor: ColorSemaforo }) {
  const C = useC()
  return (
    <span role="img" aria-label={etiquetaSemaforo(valor)} title={SEMAFORO_LABEL[valor]}>
      <Badge label={SEMAFORO_LABEL[valor]} {...colorSemaforo(C, valor)} />
    </span>
  )
}
