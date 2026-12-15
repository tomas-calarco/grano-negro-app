-- AlterTable
ALTER TABLE "Pedido" ADD COLUMN     "codigoBloqueadoHasta" TIMESTAMP(3),
ADD COLUMN     "codigoEntrega" TEXT,
ADD COLUMN     "entregadoSinCodigo" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "intentosCodigo" INTEGER NOT NULL DEFAULT 0;

-- Los envíos que ya estaban en curso también necesitan su código
UPDATE "Pedido" SET "codigoEntrega" = lpad(floor(random() * 10000)::int::text, 4, '0') WHERE "tipoEntrega" = 'ENVIO' AND "estado" NOT IN ('ENTREGADO', 'CANCELADO');
