// Reglas del negocio. Todos los valores son PLACEHOLDER hasta que el cliente los confirme.
export const NEGOCIO = {
  costoEnvio: 1500, // PLACEHOLDER: pesos por envío
  maxCantidadPorItem: 20,
  maxItemsPorPedido: 30,
  // Minutos para pagar con Mercado Pago antes de que el pedido se cancele solo
  minutosParaPagar: 30,
  // Tarjeta de sellos: con 9 cafés entregados, el 10.º es gratis
  sellosParaGratis: 9,

  // Ubicación del local: Palermo, Buenos Aires (PLACEHOLDER)
  local: { lat: -34.5889, lng: -58.4306 },
  // Hasta dónde se hacen envíos, en kilómetros (PLACEHOLDER)
  radioEnvioKm: 5,
  // Destino de los pedidos de prueba viejos que no tienen ubicación (PLACEHOLDER)
  destinoPorDefecto: { lat: -34.5812, lng: -58.4215 },

  // Salidas con varias paradas (PLACEHOLDER)
  maxPedidosPorViaje: 3,
  // Si un pedido espera más que esto desde que se hizo, va primero en el recorrido
  esperaMaximaMin: 20,
  // Dos destinos a menos de esta distancia son "la misma zona" (para sugerir repartidor)
  radioZonaKm: 1.5,
  // Velocidad promedio de una moto en la ciudad, para estimar sin OSRM
  kmhPromedio: 20,
  // Minutos que se pierden en cada entrega (estacionar, timbre, cobrar)
  minutosPorEntrega: 3,
  // Margen del rango de llegada, en minutos
  margenLlegadaMin: 10,

  // Qué tan cerca de la casa tiene que estar la moto para marcar "Entregado", en metros (PLACEHOLDER)
  metrosParaEntregar: 150,
  // Código de entrega: después de estos intentos fallidos se bloquea unos minutos (PLACEHOLDER)
  intentosCodigo: 5,
  minutosBloqueoCodigo: 5,

  // Cuánto dura el viaje simulado completo, en segundos
  duracionSimulacionSeg: 60,
  // true: pedir el recorrido por las calles a OSRM. false: línea recta.
  rutasPorCalle: true,
}
