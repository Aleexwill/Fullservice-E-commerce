-- Tercerizados: bandera en usuarios, nómina de personal y asistentes por jornada
-- AlterTable
ALTER TABLE "User" ADD COLUMN     "esTercerizado" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Jornada" ADD COLUMN     "asistentes" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "esTercerizado" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "PersonalTercerizado" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "documento" TEXT,
    "telefono" TEXT NOT NULL DEFAULT '',
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PersonalTercerizado_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PersonalTercerizado_userId_activo_idx" ON "PersonalTercerizado"("userId", "activo");

-- CreateIndex
CREATE UNIQUE INDEX "PersonalTercerizado_userId_documento_key" ON "PersonalTercerizado"("userId", "documento");


-- Rol sin permisos de administración para las empresas tercerizadas (solo usan la app de marcación). Editable desde Usuarios → Roles.
INSERT INTO "CustomRole" ("id", "name", "label", "permissions", "isSystem", "createdAt", "updatedAt")
VALUES ('rol_tercerizado', 'tercerizado', 'Tercerizado', '{}', false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("name") DO NOTHING;
