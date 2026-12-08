# RIKA Firenet

## Presentación

Esta integración trae a Gladys sus estufas de pellets **RIKA** y **ANIMO** a través de **RIKA Firenet**, el servicio en la nube de la aplicación RIKA Firenet: encender o apagar la estufa, cambiar la consigna, el modo de funcionamiento y la potencia, seguir su estado, sus temperaturas y los pellets que quema.

Usos típicos: calentar el salón antes de volver a casa; apagar la estufa cuando todos se van; recibir un aviso cuando la estufa indica un error o se queda sin conexión; conservar el historial de la temperatura de la estancia y de los pellets quemados cada día.

## Requisitos

- Gladys Assistant 5.3.0 o posterior.
- Una estufa RIKA o ANIMO con su módulo **Firenet**, conectada a Internet y visible en la aplicación RIKA Firenet.
- El correo y la contraseña de su cuenta RIKA Firenet (www.rika-firenet.com).
- Una estufa cuyo módulo Firenet se sustituyó por un puente **Open Firenet** ya no aparece en la nube: ese puente publica por MQTT con el descubrimiento de Home Assistant, que lee la integración MQTT de Gladys.

## Configuración

1. Instale la integración.
2. **Correo de RIKA Firenet** y **Contraseña**: los de la aplicación RIKA Firenet. Gladys guarda la contraseña y solo la envía a RIKA Firenet.
3. **Intervalo de lectura**: cada cuánto lee Gladys las estufas, 60 segundos por defecto (de 30 a 600). Cada lectura es una petición por estufa a la nube de RIKA.
4. Pulse **Probar la conexión**: entra, lista sus estufas y muestra lo que Gladys lee de cada una.

## Uso

### Dispositivos

Abra **Descubrimiento** y lance una búsqueda: un dispositivo de Gladys por cada estufa de la cuenta, con el nombre que tiene en RIKA Firenet.

| Función                             | Función de Gladys                                              | Orden |
| ----------------------------------- | -------------------------------------------------------------- | ----- |
| Calefacción                         | Modo del termostato: apagado / calentando (enciende la estufa) | sí    |
| Consigna                            | Consigna del termostato, de 14 a 28 °C                         | sí    |
| Fuego encendido                     | Estado de funcionamiento: en reposo / calentando               | no    |
| Modo de funcionamiento              | Manual, automático o confort                                   | sí    |
| Potencia de calefacción             | De 30 a 100 % (modo manual)                                    | sí    |
| Programa semanal                    | Se sigue el programa semanal de calefacción                    | sí    |
| Temperaturas de la estancia y llama | °C                                                             | no    |
| Estado                              | Encendido, calentando, limpieza, apagándose, espera…           | no    |
| Error                               | La estufa indica un error                                      | no    |
| Pellets quemados, horas             | kg, horas                                                      | no    |
| Antiheladas                         | Si la estufa lo tiene                                          | sí    |
| Ventiladores MultiAir 1 y 2, nivel  | Si la estufa los tiene (nivel 0 = automático)                  | sí    |

Una orden tarda unos segundos en llegar a la estufa: Gladys muestra enseguida el nuevo valor y vuelve a leer la estufa 5 segundos después.

### Widgets del panel

![Ilustración generada de los dos widgets: la estufa con sus temperaturas, su estado y sus botones, y los pellets quemados por día — no es una captura de pantalla](https://raw.githubusercontent.com/William-De71/gladys-rika-firenet/main/docs/assets/widgets.es.png)

- **Estufa de pellets**: temperatura de la estancia, consigna, temperatura de llama y potencia; el estado, el modo y un posible error; botones para encender o apagar y cambiar la consigna un grado. La estufa del ajuste del widget, la primera si está vacío.
- **Pellets quemados**: los pellets quemados cada día durante dos semanas, hoy, la media de 7 días, las horas y el total. El recuento empieza con las primeras lecturas: el primer día es parcial.

### Escenas

Disparadores:

- **Estado de la estufa cambiado**: encendido, calentando, limpieza, apagándose, espera, apagada, antiheladas… Filtro por estufa y por nuevo estado. No para un cambio hecho por Gladys en los 2 últimos minutos, para que una escena no pueda entrar en bucle.
- **Error de la estufa**: la estufa indica un error (con su código) o el error se resuelve.
- **Estufa sin conexión o de vuelta**: la estufa no habla con RIKA Firenet desde hace 10 minutos, o RIKA Firenet no responde desde hace 5 minutos, o ha vuelto.

Acción: **Ajustar la calefacción**: varios ajustes en una orden (encendido/apagado, modo de funcionamiento, consigna, potencia); un campo vacío conserva su valor.

Una temperatura es un valor de dispositivo: use la condición habitual «Valor de un dispositivo» para compararla.

Ejemplos:

- A las 17:30 entre semana, si no hay nadie en casa → ajustar la calefacción: encendida, confort, 21 °C.
- Cuando la estufa indica un error → enviar un mensaje con `{{triggerEvent.data.error_code}}`.
- Cuando se activa la alarma → apagar la estufa.

### Transporte

Nube: la integración habla con `www.rika-firenet.com` por HTTPS, con su cuenta, como la aplicación RIKA Firenet (`/web/login`, `/api/client/<id>/status`, `/api/client/<id>/controls`). RIKA no publica ninguna API: estas rutas pueden cambiar sin aviso.

## Solución de problemas

- **«rechaza este correo o esta contraseña»**: compruébelos en la aplicación RIKA Firenet. Tras un rechazo, Gladys espera 30 minutos antes de volver a intentarlo, o a que cambie la configuración.
- **Una estufa «Sin conexión»**: no habla con RIKA Firenet desde hace 10 minutos. Compruebe su módulo Firenet y su conexión a Internet en la aplicación RIKA Firenet.
- **Ninguna estufa encontrada**: la estufa debe estar vinculada a la cuenta en la aplicación RIKA Firenet; pulse «Probar la conexión».
- **Una orden es rechazada**: la aplicación RIKA Firenet muestra si la estufa la acepta (por ejemplo, la consigna solo sirve en modo confort).
- Para informar de un problema: las versiones de Gladys y de la integración, el modelo de la estufa y la versión de su placa (menú Info de la estufa), el resultado de «Probar la conexión» y los registros de la integración (Integraciones → RIKA Firenet).
