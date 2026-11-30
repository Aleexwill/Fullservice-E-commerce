-- Quién cargó cada persona de la nómina de una empresa tercerizada
-- AlterTable
ALTER TABLE "PersonalTercerizado" ADD COLUMN     "creadoPor" TEXT NOT NULL DEFAULT '';

