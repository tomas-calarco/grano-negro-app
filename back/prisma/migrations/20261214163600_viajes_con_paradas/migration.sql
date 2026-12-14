-- AlterTable
ALTER TABLE "Pedido" DROP COLUMN "duracionSeg",
DROP COLUMN "ruta",
DROP COLUMN "salioEn",
DROP COLUMN "simInicio",
ADD COLUMN     "parada" INTEGER,
ADD COLUMN     "viajeId" INTEGER;

-- CreateTable
CREATE TABLE "Viaje" (
    "id" SERIAL NOT NULL,
    "ruta" JSONB NOT NULL,
    "paradas" JSONB NOT NULL,
    "duracionSeg" INTEGER NOT NULL,
    "salioEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "simInicio" TIMESTAMP(3),
    "repartidorId" INTEGER NOT NULL,

    CONSTRAINT "Viaje_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "Pedido" ADD CONSTRAINT "Pedido_viajeId_fkey" FOREIGN KEY ("viajeId") REFERENCES "Viaje"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Viaje" ADD CONSTRAINT "Viaje_repartidorId_fkey" FOREIGN KEY ("repartidorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
