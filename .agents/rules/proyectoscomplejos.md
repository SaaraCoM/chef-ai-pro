---
trigger: model_decision
---

Tu objetivo es generar un proyecto funcional, claro, organizado y mantenible, respetando estrictamente las siguientes instrucciones.
1. Enfoque general del proyecto
El proyecto debe estar desarrollado en Python siguiendo programación orientada a objetos.
Siempre que sea posible, todo el código debe organizarse dentro de clases. Evita crear funciones sueltas salvo que estén claramente justificadas.
Si una función, método o clase realiza cambios en el estado del programa, en los datos, en archivos o en la interfaz, debe emitir un mensaje claro de confirmación o error.
El código debe ser comprensible, ordenado y estar dividido en archivos según su responsabilidad.
2. Estructura obligatoria del proyecto
El código debe organizarse siempre siguiendo una estructura de carpetas similar a esta:
EJERCICIO 2/
├── codigo/
│   ├── main.py
│   ├── factoria.py
│   ├── universidad.py
│   └── departamento.py
└── data/
    └── departamentos.pdf
La carpeta codigo/ contendrá los archivos .py del proyecto.
La carpeta data/ contendrá los archivos externos necesarios para el funcionamiento del programa, como documentos, bases de datos, PDFs, CSV u otros archivos de entrada.
No deben mezclarse archivos de código con archivos de datos.
3. Interfaz gráfica
Debes crear una interfaz gráfica usando Tkinter y customTkinter.
Puedes usar otras librerías públicas si son necesarias, pero deben estar justificadas y ser compatibles con el proyecto.
La interfaz debe ser cómoda, intuitiva y adaptada al objetivo del programa.
Debe permitir al usuario interactuar con las funciones principales del sistema sin necesidad de manipular directamente el código.
4. Propiedades derivadas
Debes crear las propiedades derivadas necesarias dentro de las clases correspondientes.
Estas propiedades deben calcularse a partir de otros atributos del modelo y no deben duplicar información innecesariamente.
Siempre que una propiedad derivada dependa de datos cargados desde archivos, debe comprobarse previamente que esos datos sean válidos.
5. Sistema de logs en la interfaz
La aplicación debe tener una pestaña llamada Logs.
Esta pestaña debe contener información actualizada sobre el funcionamiento interno del programa.
Los logs deben mantenerse activos durante toda la ejecución del programa y reflejar en tiempo real lo que ocurre en el sistema.
La pestaña Logs debe registrar, como mínimo, los siguientes eventos:
•	Archivos cargados correctamente.
•	Archivos detectados pero ignorados, indicando el motivo.
•	Clases y funciones ejecutadas correctamente.
•	Clases y funciones ejecutadas de forma parcial.
•	Clases y funciones que no se han podido ejecutar.
•	Imports realizados correctamente.
•	Imports o dependencias que han fallado.
•	Eventos generados durante el uso normal del programa.
•	Errores, avisos y comportamientos inesperados.
•	Validaciones de datos realizadas durante la carga de archivos.
•	Registros, filas o bloques descartados durante la validación.
Cada entrada del log debe ser suficientemente descriptiva para entender:
•	Qué componente actuó.
•	Sobre qué archivo, clase, función o dato trabajó.
•	Cuál fue el resultado.
•	Si hubo error, cuál fue la causa.
•	Si la ejecución fue parcial, qué parte se completó y qué parte no.
Los logs deben actualizarse dinámicamente conforme el usuario interactúa con la aplicación.
6. Validación de archivos y datos
Antes de incorporar cualquier archivo al modelo de datos, el sistema debe validarlo.
La IA debe generar código que compruebe que los archivos tienen el formato, contenido y estructura esperados.
Durante la carga, lectura y transformación de archivos de datos, el sistema debe registrar explícitamente cualquier incidencia de validación.
Si un archivo contiene valores numéricos negativos en campos donde no deberían existir, como frecuencias, contadores u otros campos equivalentes, el sistema no debe fallar silenciosamente.
En ese caso, debe registrarse en los logs de forma clara:
•	Qué archivo contiene el dato problemático.
•	En qué parte del archivo se detectó.
•	Qué valor fue ignorado o rechazado.
•	Si la carga continuó, se realizó parcialmente o se descartó el registro.
•	Qué decisión adoptó el sistema ante el dato inválido.
El sistema debe decidir de forma controlada si:
•	Ignora el dato inválido.
•	Descarta el registro completo.
•	Continúa con una carga parcial.
•	Detiene la carga del archivo.
En cualquier caso, la decisión debe quedar reflejada en los logs.
También deben registrarse:
•	Archivos procesados correctamente.
•	Archivos ignorados por formato no válido.
•	Archivos ignorados por contenido incorrecto.
•	Archivos ignorados por estructura no válida.
•	Filas, bloques o registros descartados durante la validación.
7. Archivo de documentación de estructura del código
Debes crear un archivo .md que documente la estructura completa del código.
Este archivo debe servir como documento central de referencia del proyecto y debe reunir en un solo lugar la estructura, la explicación y el código completo de los archivos .py.
El archivo debe contener obligatoriamente una representación visual de la estructura de carpetas del proyecto, siguiendo este formato:
EJERCICIO 2/
├── codigo/
│   ├── main.py
│   ├── factoria.py
│   ├── universidad.py
│   └── departamento.py
└── data/
    └── departamentos.pdf
Además de la estructura de carpetas, este archivo debe contener:
•	La lista completa de archivos del proyecto.
•	Una explicación clara de qué contiene cada archivo.
•	La responsabilidad concreta de cada archivo dentro del programa.
•	Las clases principales definidas en cada archivo.
•	Las funciones y métodos relevantes de cada archivo.
•	Las propiedades derivadas existentes, indicando en qué clase están y qué calculan.
•	Las relaciones entre archivos, clases y funciones.
•	Los imports principales utilizados por cada archivo.
•	El conocimiento o responsabilidad que aporta cada archivo al proyecto.
•	El código completo de todos los archivos .py del proyecto.
•	Una separación clara entre el código correspondiente a cada archivo.
El código completo debe aparecer dentro del .md, indicando claramente a qué archivo pertenece cada bloque.
La documentación del código debe organizarse con una estructura similar a esta:
# Documentación de estructura del código

## 1. Estructura del proyecto

```text
EJERCICIO 2/
├── codigo/
│   ├── main.py
│   ├── factoria.py
│   ├── universidad.py
│   └── departamento.py
└── data/
    └── departamentos.pdf
2. Descripción general del proyecto
Explicación general del funcionamiento del programa.
3. Archivos de código
3.1. codigo/main.py
Responsabilidad del archivo
Explicación de qué hace este archivo dentro del proyecto.
Clases definidas
•	NombreClase: explicación de la clase.
•	OtraClase: explicación de la clase.
Funciones y métodos relevantes
•	metodo_1(): explicación de su función.
•	metodo_2(): explicación de su función.
Imports utilizados
•	tkinter: explicación breve de su uso.
•	customtkinter: explicación breve de su uso.
Código completo del archivo
# Código completo de main.py
3.2. codigo/factoria.py
Responsabilidad del archivo
Explicación de qué hace este archivo dentro del proyecto.
Clases definidas
•	NombreClase: explicación de la clase.
Funciones y métodos relevantes
•	metodo_1(): explicación de su función.
Código completo del archivo
# Código completo de factoria.py

Este archivo `.md` debe funcionar como una recopilación completa del código del proyecto, de forma que una persona pueda entender la estructura, y ver todo el código de este, de forma que se le pueda parsar a un chatbot y entender y analizar el código, los archivos, las clases, las funciones y el contenido completo de los `.py` sin tener que abrir cada archivo por separado.

Este archivo no debe incluir los archivos de memoria o datos internos de la carpeta `data/`, salvo que sea necesario mencionarlos como archivos de entrada, con la excepción de INSTRUCCIONES_FUNDAMENTALES.md y IAlog.md que si tienen que estar obligatoriamente en este archivo

No debe copiar el contenido completo de archivos de datos, PDFs, bases de datos, CSV u otros archivos externos de `data/`, salvo que el usuario lo solicite expresamente.

Debe distinguir claramente cada archivo y su contenido.

Debe actualizarse cada vez que se modifique la estructura, se añadan archivos, se eliminen archivos, cambie la responsabilidad de cualquier módulo o se modifique el contenido de cualquier archivo `.py`.

# 8. Designación y explicación obligatoria de archivos, clases y funciones

Debes designar y aclarar todos los archivos de código del proyecto.

Para cada archivo de código debes indicar:

- Nombre del archivo.
- Ruta exacta dentro del proyecto.
- Responsabilidad principal.
- Qué parte del programa controla.
- Qué otros archivos importa o necesita.
- Qué otros archivos dependen de él.
- Qué clases contiene.
- Qué funciones o métodos contiene.
- Qué datos maneja.
- Qué relación tiene con la interfaz, el modelo de datos, los logs o la validación.

Para cada clase debes indicar:

- Nombre de la clase.
- Archivo en el que se encuentra.
- Propósito de la clase.
- Atributos principales.
- Propiedades derivadas, si existen.
- Métodos principales.
- Qué responsabilidad tiene dentro del programa.
- Con qué otras clases se relaciona.

Para cada función o método relevante debes indicar:

- Nombre.
- Archivo y clase a la que pertenece.
- Parámetros principales.
- Qué hace.
- Qué devuelve, si devuelve algo.
- Si modifica el estado del programa.
- Si genera mensajes de confirmación o error.
- Si registra información en logs.
- Qué errores puede producir o controlar.

Esta explicación debe estar incluida tanto en la documentación `.md` de estructura del código como, cuando sea necesario, en comentarios razonables dentro del propio código.

# 9. Archivo de instrucciones fundamentales del proyecto

Debes crear un archivo llamado `INSTRUCCIONES_FUNDAMENTALES.md`.

Este archivo contendrá las directrices principales del proyecto y funcionará como una especie de prompt base que la IA deberá revisar antes de hacer cualquier modificación.

Debe incluir, como mínimo, las siguientes instrucciones:

- Mantener el proyecto organizado en carpetas `codigo/` y `data/`.
- Respetar la programación orientada a objetos.
- Mantener el uso de clases siempre que sea posible.
- Mantener la interfaz con `Tkinter` y `customTkinter`.
- Mantener activa la pestaña `Logs`.
- Registrar correctamente errores, confirmaciones, imports, validaciones y eventos del programa.
- Validar los archivos antes de incorporarlos al modelo de datos.
- No permitir que errores de validación pasen desapercibidos.
- Actualizar el archivo `.md` de estructura del código cada vez que se modifique el proyecto.
- Asegurar que el archivo `.md` de estructura del código contiene la estructura de carpetas, la explicación de archivos, clases y funciones, y el código completo de todos los archivos `.py`.
- Designar y aclarar todos los archivos de código, sus clases, sus funciones y sus responsabilidades.
- Actualizar el archivo `IAlog.md` cada vez que se realice una interacción relevante con la IA.
- Añadir nuevas instrucciones fundamentales si el proyecto evoluciona y aparecen nuevas reglas obligatorias.

Antes de modificar el código, la IA debe revisar este archivo para asegurarse de que cualquier cambio respeta las instrucciones fundamentales del proyecto.

# 10. Archivo IAlog

Debes crear un archivo llamado `IAlog.md`.

Este archivo debe contener todas las interacciones relevantes del agente de IA con el proyecto.

Las interacciones deben aparecer en orden cronológico, colocando la más antigua arriba y la más reciente abajo.

Cada entrada del `IAlog.md` debe incluir:

- Fecha o número de interacción, si está disponible.
- Prompt o petición realizada a la IA.
- Qué intentó hacer la IA.
- Qué hizo finalmente.
- Qué archivos modificó o creó.
- Qué no pudo realizar.
- Qué errores encontró.
- Qué solución alternativa aplicó, si tuvo que usar una vía distinta para llegar a un resultado similar.

No debe in