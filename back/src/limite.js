// Límite simple por visitante (IP), en memoria. Frena la fuerza bruta en el login y los pedidos en masa.
// En Vercel puede haber varias copias del servidor y cada una cuenta por su lado: alcanza para una demo.
export function limitar({ maximo, minutos, mensaje }) {
  const registros = new Map()
  const ventana = minutos * 60 * 1000
  return (req, res, next) => {
    const ahora = Date.now()
    if (registros.size > 5000) for (const [ip, r] of registros) if (ahora - r.desde > ventana) registros.delete(ip)
    const registro = registros.get(req.ip)
    if (!registro || ahora - registro.desde > ventana) {
      registros.set(req.ip, { desde: ahora, cantidad: 1 })
      return next()
    }
    registro.cantidad++
    if (registro.cantidad > maximo) return res.status(429).json({ error: mensaje })
    next()
  }
}
