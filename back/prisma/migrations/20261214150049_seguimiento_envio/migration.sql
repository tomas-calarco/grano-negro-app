-- AlterTable
ALTER TABLE "Pedido" ADD COLUMN     "ruta" JSONB,
ADD COLUMN     "salioEn" TIMESTAMP(3),
ADD COLUMN     "simInicio" TIMESTAMP(3);
