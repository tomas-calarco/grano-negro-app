// En la web no hay avisos push: el aviso aparece dentro de la app (aviso-salida.tsx)
export async function activarAvisos(_token: string | null) {}
export async function desactivarAvisos(_token: string | null) {}
export function alTocarAviso(_abrir: (pedidoId: number) => void) {
  return () => {};
}
