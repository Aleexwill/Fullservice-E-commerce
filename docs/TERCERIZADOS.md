# Empresas tercerizadas en la marcación

Una empresa tercerizada hace el trabajo y **solo marca la llegada y la salida del lugar**, enviando la **foto del grupo** y el **listado de las personas presentes**. No se mide por horario, tardanzas ni ausencias, y no se verifica el rostro (la foto es de varias personas).

## Cómo se representa
- **Un usuario por empresa** con la bandera **Tercerizado** (Usuarios → ícono del casco, o al crear el usuario). Se muestra con una etiqueta naranja.
- **Nómina de personas** de esa empresa (nombre y CI opcional). La carga la administración (botón con el ícono de personas en la fila del usuario, de a una o **pegando varias**, una por línea: `nombre, CI`) **o la propia empresa desde su teléfono** (ver más abajo). Se puede dar de baja o quitar a alguien sin perder el historial (cada jornada guarda una copia de quiénes estaban). Cada persona muestra **quién la cargó**.
- El CI no puede repetirse dentro de la misma empresa. Cada empresa solo ve y declara a **su** nómina.
- Rol recomendado: **Tercerizado** (se crea con la migración, sin permisos de administración; editable en Usuarios → Roles). Así la empresa solo entra a la app de marcación.

## Flujo de la empresa (en el teléfono, `/marcacion`)
1. **Llegada:** elige el lugar de trabajo, tilda a las personas presentes hoy ("Marcar todas" ayuda) y marca. Valida el GPS contra el radio del lugar, igual que el personal propio.
2. **Foto del grupo:** una foto de todos juntos y el equipo de seguridad que lleva el grupo. Va a aprobación.
3. **Aprobación del encargado:** ve la foto **y el listado de nombres declarados**, para verificar que estén todos con su equipo. Sin aprobación no se sigue.
4. Mientras trabaja puede **corregir quiénes están presentes** (alguien que llegó después). Solo con la jornada abierta.
5. **Salida del lugar** y la jornada queda cerrada. No hay ingreso/salida de oficina ni rostro.

## La empresa administra su propio personal
Con el usuario de la empresa (que usa también su encargado), en `/marcacion`: botón **"+ Agregar o administrar mi personal"** (o **"+ Agregar persona nueva"** al corregir los presentes). Puede **agregar** personas (nombre y cédula opcional), **darlas de baja** y **reactivarlas**. Al agregar a alguien queda tildado como presente. Sin aprobación previa de la administración.
- Solo ve y modifica **su** nómina; no puede eliminar (solo dar de baja: el historial se conserva). Máximo 60 altas por hora.
- La administración ve en Usuarios quién cargó a cada persona ("cargada por …") y puede darla de baja o quitarla.

## Reportes
**Marcación → Reportes → Tercerizados:** una línea por empresa y día con lugar, llegada, salida, cantidad de personas, estado de la foto y nombres; totales de jornadas y personas-día; filtros por fechas y empresa; **CSV** con una fila por persona. Los tercerizados **no aparecen** en los reportes del personal propio (resumen, detalle, "hoy en vivo", PDF mensual).

## Despliegue
Migraciones `27_tercerizados` y `28_personal_creado_por` (`PersonalTercerizado.creadoPor`). La 27: columna `User.esTercerizado`, columnas `Jornada.esTercerizado` y `asistentes`, tabla `PersonalTercerizado` y el rol "Tercerizado". Solo agrega.

## Límites actuales
- Cualquier persona que use el usuario de la empresa puede agregar gente a su nómina (no hay aprobación); el control es el encargado que compara el listado con la foto, y el campo "cargada por".
- La foto del grupo no se compara contra el listado de forma automática: lo verifica el encargado.
- Si se corrige el listado después de la aprobación, el encargado no vuelve a revisar (queda la lista final en el reporte).
