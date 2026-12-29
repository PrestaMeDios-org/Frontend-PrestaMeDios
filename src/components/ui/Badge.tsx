import { useC } from "../../theme"

// Badge atómico: chip con dot de estado, respeta el tema activo.
export function Badge({
  label,
  color,
  bg,
}: {
  label: string
  color: string
  bg: string
}) {
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 5,
        padding: "3px 10px",
        borderRadius: 100,
        background: bg,
        color,
        fontFamily: "'Inter',sans-serif",
        fontSize: 11.5,
        fontWeight: 600,
        whiteSpace: "nowrap" as any,
      }}
    >
      <span
        style={{
          width: 6,
          height: 6,
          borderRadius: "50%",
          background: color,
          display: "inline-block",
          flexShrink: 0,
        }}
      />
      {label}
    </span>
  )
}

export function StatusBadge({
  available,
  maintenance,
}: {
  available: boolean
  maintenance?: boolean
}) {
  const C = useC()
  if (maintenance)
    return (
      <Badge
        label="En Mantenimiento"
        color={C.maintenance}
        bg={C.maintenanceBg}
      />
    )
  return (
    <Badge
      label={available ? "Disponible" : "Ocupado"}
      color={available ? C.available : C.occupied}
      bg={available ? C.availableBg : C.occupiedBg}
    />
  )
}
