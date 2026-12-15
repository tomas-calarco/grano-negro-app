-- AlterTable
ALTER TABLE "Categoria" ADD COLUMN     "sumaSello" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "ItemPedido" ADD COLUMN     "gratis" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "sumaSello" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Pedido" ADD COLUMN     "descuento" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "Dispositivo" (
    "token" TEXT NOT NULL,
    "usuarioId" INTEGER NOT NULL,

    CONSTRAINT "Dispositivo_pkey" PRIMARY KEY ("token")
);

-- CreateTable
CREATE TABLE "Calificacion" (
    "id" SERIAL NOT NULL,
    "estrellas" INTEGER NOT NULL,
    "comentario" TEXT,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "pedidoId" INTEGER NOT NULL,
    "repartidorId" INTEGER NOT NULL,

    CONSTRAINT "Calificacion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Dispositivo_usuarioId_idx" ON "Dispositivo"("usuarioId");

-- CreateIndex
CREATE UNIQUE INDEX "Calificacion_pedidoId_key" ON "Calificacion"("pedidoId");

-- CreateIndex
CREATE INDEX "Calificacion_repartidorId_idx" ON "Calificacion"("repartidorId");

-- AddForeignKey
ALTER TABLE "Dispositivo" ADD CONSTRAINT "Dispositivo_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Calificacion" ADD CONSTRAINT "Calificacion_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Calificacion" ADD CONSTRAINT "Calificacion_repartidorId_fkey" FOREIGN KEY ("repartidorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Datos que ya existían: los cafés suman sello, también los pedidos anteriores
UPDATE "Categoria" SET "sumaSello" = true WHERE "nombre" = 'Cafés';
UPDATE "ItemPedido" i SET "sumaSello" = true FROM "Producto" p JOIN "Categoria" c ON c."id" = p."categoriaId" WHERE p."id" = i."productoId" AND c."sumaSello";
