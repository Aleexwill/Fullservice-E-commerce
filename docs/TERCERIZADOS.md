# Empresas tercerizadas en la marcación

Una empresa tercerizada hace el trabajo y **solo marca la llegada y la salida del lugar**, enviando la **foto del grupo** y el **listado de las personas presentes**. No se mide por horario, tardanzas ni ausencias, y no se verifica el rostro (la foto es de varias personas).

## Cómo se representa
- **Un usuario por empresa** con la bandera **Tercerizado** (Usuarios → ícono del casco, o al crear el usuario). Se muestra con una etiqueta naranja.
- **Nómina de personas** de esa empresa (nombre y CI opcional): botón con el ícono de personas en la fila del usuario. Se puede cargar de a una o **pegar varias** (una por línea: `nombre, CI`). Se puede desactivar o quitar a alguien sin perder el historial (cada jornada guarda una copia de quiénes estaban).
- El CI no puede repetirse dentro de la misma empresa. Cada empresa solo ve y declara a **su** nómina.
- Rol recomendado: **Tercerizado** (se crea con la migración, sin permisos de administración; editable en Usuarios → Roles). Así la empresa solo entra a la app de marcación.

## Flujo de la empresa (en el teléfono, `/marcacion`)
1. **Llegada:** elige el lugar de trabajo, tilda a las personas presentes hoy ("Marcar todas" ayuda) y marca. Valida el GPS contra el radio del lugar, igual que el personal propio.
2. **Foto del grupo:** una foto de todos juntos y el equipo de seguridad que lleva el grupo. Va a aprobación.
3. **Aprobación del encargado:** ve la foto **y el listado de nombres declarados**, para verificar que estén todos con su equipo. Sin aprobación no se sigue.
4. Mientras trabaja puede **corregir quiénes están presentes** (alguien que llegó después). Solo con la jornada abierta.
5. **Salida del lugar** y la jornada queda cerrada. No hay ingreso/salida de oficina ni rostro.

## Reportes
**Marcación → Reportes → Tercerizados:** una línea por empresa y día con lugar, llegada, salida, cantidad de personas, estado de la foto y nombres; totales de jornadas y personas-día; filtros por fechas y empresa; **CSV** con una fila por persona. Los tercerizados **no aparecen** en los reportes del personal propio (resumen, detalle, "hoy en vivo", PDF mensual).

## Despliegue
Migración `27_tercerizados`: columna `User.esTercerizado`, columnas `Jornada.esTercerizado` y `asistentes`, tabla `PersonalTercerizado` y el rol "Tercerizado". Solo agrega.

## Límites actuales
- La nómina la administra la administración de usuarios (permiso `canManageUsers`); la empresa no puede agregar personas por su cuenta.
- La foto del grupo no se compara contra el listado de forma automática: lo verifica el encargado.
- Si se corrige el listado después de la aprobación, el encargado no vuelve a revisar (queda la lista final en el reporte).
