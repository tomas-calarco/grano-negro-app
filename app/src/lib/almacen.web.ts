// En la versión web no hay llavero: se usa localStorage
export const almacen = {
  leer: async (clave: string) => localStorage.getItem(clave),
  guardar: async (clave: string, valor: string) => localStorage.setItem(clave, valor),
  borrar: async (clave: string) => localStorage.removeItem(clave),
};
