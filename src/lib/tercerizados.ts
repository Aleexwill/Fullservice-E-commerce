import { z } from 'zod';

export const PersonaSchema = z.object({
  nombre: z.string().trim().min(3, 'El nombre es muy corto').max(120),
  documento: z.string().trim().max(30).optional().nullable(),
  telefono: z.string().trim().max(40).optional(),
});
