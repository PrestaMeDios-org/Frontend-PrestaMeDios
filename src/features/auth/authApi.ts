import { apiRequest } from "../../lib/api"
import type {
  CambioPasswordDTO,
  PerfilUpdateDTO,
  RegistroDTO,
  TokenResponseDTO,
  UsuarioPublicoDTO,
} from "./types"

const BASE = "/api/v1/auth"

export const login = (email: string, password: string) =>
  apiRequest<TokenResponseDTO>(`${BASE}/login`, {
    method: "POST",
    json: { email, password },
    auth: false,
  })

export const registrar = (datos: RegistroDTO) =>
  apiRequest<UsuarioPublicoDTO>(`${BASE}/register`, { method: "POST", json: datos, auth: false })

export const obtenerMe = () => apiRequest<UsuarioPublicoDTO>(`${BASE}/me`)

export const actualizarMe = (datos: PerfilUpdateDTO) =>
  apiRequest<UsuarioPublicoDTO>(`${BASE}/me`, { method: "PATCH", json: datos })

export const cambiarPassword = (datos: CambioPasswordDTO) =>
  apiRequest<TokenResponseDTO>(`${BASE}/me/password`, { method: "POST", json: datos })

// ─── Sesión (SPEC-03 §7.2) ────────────────────────────────────────────────────

/** Cambia el token vigente por uno nuevo con el mismo inicio de sesión (RN-65). */
export const renovarSesion = () => apiRequest<TokenResponseDTO>(`${BASE}/renovar`, { method: "POST" })

/**
 * Cierra en el servidor la sesión de `token` y todas sus copias (SPEC-12 RN-94, RN-97).
 *
 * El token se pasa explícito porque ya se borró de `sessionStorage`; un `401` no vuelve a
 * cerrar la sesión de la pestaña, que ya está cerrada.
 */
export const cerrarSesionEnServidor = (token: string) =>
  apiRequest<void>(`${BASE}/logout`, {
    method: "POST",
    auth: false,
    avisarSesionInvalida: false,
    headers: { Authorization: `Bearer ${token}` },
  })

/** Cierra todas las sesiones y devuelve un token nuevo para esta pestaña (RN-69). */
export const cerrarTodasLasSesiones = () =>
  apiRequest<TokenResponseDTO>(`${BASE}/me/sesiones/cerrar`, { method: "POST" })

// ─── Recuperación de contraseña (SPEC-03 §5.3, USR-02) ───────────────────────
// Públicos: no llevan token. La respuesta del pedido es siempre neutra (RN-44).

export const solicitarRecuperacion = (email: string) =>
  apiRequest<{ detail: string }>(`${BASE}/recuperacion`, { method: "POST", json: { email }, auth: false })

export const confirmarRecuperacion = (token: string, password_nueva: string) =>
  apiRequest<{ detail: string }>(`${BASE}/recuperacion/confirmar`, {
    method: "POST",
    json: { token, password_nueva },
    auth: false,
  })

