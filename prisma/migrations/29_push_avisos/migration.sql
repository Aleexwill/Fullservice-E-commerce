-- Avisos push: suscripciones por teléfono y marca de personal agregado por la propia empresa
-- AlterTable
ALTER TABLE "PersonalTercerizado" ADD COLUMN     "cargadaPorEmpresa" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "PushSuscripcion" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "userAgent" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PushSuscripcion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PushSuscripcion_endpoint_key" ON "PushSuscripcion"("endpoint");

-- CreateIndex
CREATE INDEX "PushSuscripcion_userId_idx" ON "PushSuscripcion"("userId");

