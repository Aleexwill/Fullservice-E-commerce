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

## Avisos al encargado (campana y push)
Cuando una empresa **agrega personal por su cuenta**, los **encargados** (quienes aprueban: roles con el permiso de aprobar, igual que la aprobación de equipo) reciben:
- **Campana del admin:** "Cuadrilla Norte agregó 3 personas" (un aviso por empresa y día, con los primeros nombres). Si agrega a otra persona el mismo día, vuelve a avisar.
- **Notificación push en el teléfono:** "Personal nuevo de una empresa · Cuadrilla Norte agregó a Ana". Al tocarla abre **Marcación → Aprobaciones**, donde una sección nueva lista el **personal agregado por empresas en los últimos 7 días**. Si la empresa carga varias personas seguidas (2 minutos), solo la primera dispara el push (la campana las agrupa).
- Lo que **no** dispara aviso: lo que carga la administración desde Usuarios.

**Activar el push (cada encargado, una vez por teléfono):** Marcación → Aprobaciones → tarjeta **"Avisos en este teléfono" → Activar avisos** y aceptar el permiso del navegador. Se puede desactivar ahí mismo. Android/Chrome: funciona desde el navegador. **iPhone: hay que instalar la app** (Compartir → Agregar a pantalla de inicio; iOS 16.4 o superior) y abrirla desde el ícono.

**Configuración del servidor (una sola vez):** generar las claves con `npm run push:keys` y cargar `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` y `VAPID_SUBJECT` (`mailto:` de TI) en las variables de entorno. Sin ellas el push se omite y la campana sigue funcionando. **No cambiar las claves después**: invalidaría las suscripciones ya activadas. Requiere https.

Seguridad: solo los encargados pueden suscribirse; el servidor solo envía a servicios push de navegadores (Chrome/Android, Firefox, Safari, Edge) y borra solo las suscripciones vencidas.

## Reportes
**Marcación → Reportes → Tercerizados:** una línea por empresa y día con lugar, llegada, salida, cantidad de personas, estado de la foto y nombres; totales de jornadas y personas-día; filtros por fechas y empresa; **CSV** con una fila por persona. Los tercerizados **no aparecen** en los reportes del personal propio (resumen, detalle, "hoy en vivo", PDF mensual).

## Despliegue
Migraciones `27_tercerizados`, `28_personal_creado_por` (`PersonalTercerizado.creadoPor`) y `29_push_avisos` (`PushSuscripcion` y `PersonalTercerizado.cargadaPorEmpresa`). La 27: columna `User.esTercerizado`, columnas `Jornada.esTercerizado` y `asistentes`, tabla `PersonalTercerizado` y el rol "Tercerizado". Solo agrega.

## Pruebas
`npm run test:push` (emisor simulado, no sale a internet): direcciones permitidas, quién es encargado, entrega, limpieza de suscripciones vencidas y agrupación de la campana.

## Límites actuales
- Cualquier persona que use el usuario de la empresa puede agregar gente a su nómina (no hay aprobación); el control es el encargado que compara el listado con la foto, y el campo "cargada por".
- La foto del grupo no se compara contra el listado de forma automática: lo verifica el encargado.
- Si se corrige el listado después de la aprobación, el encargado no vuelve a revisar (queda la lista final en el reporte).
- El push se probó con un emisor simulado y verificando el cifrado del mensaje; **falta una prueba con un teléfono real** y las claves VAPID de producción.
- El push va a los encargados por permiso (aprobar), no a un encargado asignado por empresa.
