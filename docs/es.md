# BC Hydro

Siga su consumo eléctrico de BC Hydro en Gladys: consumo, coste, tarifa de dos niveles (nivel 1 / nivel 2) y, opcionalmente, la tarifa por franjas TOU (Time-of-Use). La integración funciona **solo en la nube** y para **Canadá** (Columbia Británica).

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **BC Hydro** y pulse **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

- **Correo** y **Contraseña**: sus credenciales del portal de clientes de BC Hydro. Los datos del contador inteligente deben estar disponibles en su cuenta. Se publican con aproximadamente un día de retraso.
- **Tarifa de dos niveles**: el cupo del nivel 1 (kWh por día: 1.350 kWh por 60 días = 22,5) y los precios de los niveles 1 y 2 en $/kWh. Los valores por defecto son aproximados, BC Hydro los revisa cada año: consulte su factura.
- **Tarifa TOU (opcional)**: actívela si tiene la tarifa TOU y ajuste las horas punta y los precios punta y valle. Costes y tarifas siguen entonces las horas en lugar de los dos niveles.
- **Intervalo de lectura**: con qué frecuencia se lee BC Hydro (una hora por defecto).

El botón **Probar la conexión** comprueba sus credenciales.

> BC Hydro no tiene API pública. La integración inicia sesión en el portal de clientes como hace la integración de Home Assistant, por lo que un cambio del portal puede romperla. Informe de cualquier problema en el repositorio de GitHub.

## Uso

En **Descubrimiento**, añada el dispositivo **BC Hydro**. Ofrece:

- el último consumo diario (kWh) y su coste ($);
- el consumo del periodo de facturación (kWh);
- la tarifa actual ($/kWh);
- el nivel (`step1` / `step2`) o, con TOU activado, el periodo TOU (`peak` / `off_peak`).

## Escenas y paneles

**Disparadores**

- _Nivel cambiado_: el periodo de facturación pasó al nivel 1 o 2. Variables: `tier`, `previous_tier`, `period_kwh`.
- _Periodo TOU cambiado_: la tarifa TOU entró o salió de las horas punta. Variables: `period`, `rate`.

**Acción**

- _Actualizar datos de BC Hydro_: lee BC Hydro ahora. Salidas: `refreshed`, `tier`, `daily_kwh`, `period_kwh`.

**Widget**

- _BC Hydro_: uso y coste diarios, nivel, uso del nivel 1, tarifa, periodo TOU y un botón para actualizar.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra un issue en el [repositorio de GitHub](https://github.com/gboulvin/gladys-bc-hydro/issues).
