-- CreateEnum
CREATE TYPE "EstadoPago" AS ENUM ('PENDIENTE', 'APROBADO', 'RECHAZADO');

-- AlterTable
ALTER TABLE "Pedido" ADD COLUMN     "estadoPago" "EstadoPago",
ADD COLUMN     "mpOrdenId" TEXT,
ADD COLUMN     "mpPagoId" TEXT,
ADD COLUMN     "pagoVenceEl" TIMESTAMP(3),
ADD COLUMN     "urlPago" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Pedido_mpOrdenId_key" ON "Pedido"("mpOrdenId");

-- CreateIndex
CREATE UNIQUE INDEX "Pedido_mpPagoId_key" ON "Pedido"("mpPagoId");
