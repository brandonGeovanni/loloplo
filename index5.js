
const { createApp } = Vue;

function cargarDatos(clave) {
    try {
        const datos = localStorage.getItem(clave);
        return datos ? JSON.parse(datos) : [];
    } catch {
        return [];
    }
}

createApp({
    data() {
        return {
            alumnos: cargarDatos("alumnos").map(alumno => ({
                ...alumno,
                grupo: alumno.grupo || "Sin grupo"
            })),

            asistencias: cargarDatos("asistencias").map(asistencia => ({
                ...asistencia,
                atendido: asistencia.atendido === true
            })),

            nombre: "",
            grupo: "",
            alumnoSeleccionado: "",
            mensaje: "",
            scanner: null,
            iniciandoEscaner: false
        };
    },

    methods: {
        guardarAlumnos() {
            localStorage.setItem(
                "alumnos",
                JSON.stringify(this.alumnos)
            );
        },

        guardarAsistencias() {
            localStorage.setItem(
                "asistencias",
                JSON.stringify(this.asistencias)
            );
        },

        registrarAlumno() {
            const nombre = this.nombre.trim();
            const grupo = this.grupo.trim();

            if (!nombre || !grupo) {
                this.mensaje = "Escribe el nombre y el grupo del alumno.";
                return;
            }

            const existe = this.alumnos.some(alumno =>
                alumno.nombre.toLowerCase() === nombre.toLowerCase() &&
                String(alumno.grupo).toLowerCase() === grupo.toLowerCase()
            );

            if (existe) {
                this.mensaje = "Este alumno ya está registrado en ese grupo.";
                return;
            }

            const alumno = {
                id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
                nombre,
                grupo
            };

            this.alumnos.push(alumno);
            this.guardarAlumnos();

            this.nombre = "";
            this.grupo = "";

            this.mensaje = "Alumno registrado correctamente.";
        },

        eliminarAlumno(id) {
            if (!confirm("¿Deseas eliminar este alumno?")) {
                return;
            }

            this.alumnos = this.alumnos.filter(
                alumno => alumno.id !== id
            );

            this.asistencias = this.asistencias.filter(
                asistencia => asistencia.alumnoId !== id
            );

            this.guardarAlumnos();
            this.guardarAsistencias();

            if (String(this.alumnoSeleccionado) === String(id)) {
                this.alumnoSeleccionado = "";
                this.generarQR();
            }

            this.mensaje = "Alumno eliminado.";
        },

        generarQR() {
            const contenedor = document.getElementById("codigoQR");

            contenedor.innerHTML = "";

            if (!this.alumnoSeleccionado) {
                return;
            }

            if (typeof QRCode === "undefined") {
                this.mensaje = "No se pudo cargar la librería QR.";
                return;
            }

            new QRCode(contenedor, {
                text: String(this.alumnoSeleccionado),
                width: 180,
                height: 180,
                correctLevel: QRCode.CorrectLevel.H
            });
        },

        generarQRPagina() {
            const contenedor = document.getElementById("qrPagina");

            contenedor.innerHTML = "";

            if (typeof QRCode === "undefined") {
                this.mensaje = "No se pudo cargar la librería QR.";
                return;
            }

            const direccion = window.location.href.split("#")[0];

            new QRCode(contenedor, {
                text: direccion,
                width: 220,
                height: 220,
                correctLevel: QRCode.CorrectLevel.H
            });

            this.mensaje = "Código QR de acceso generado correctamente.";
        },

        registrarAsistencia(codigo) {
            const alumno = this.alumnos.find(
                elemento => String(elemento.id) === String(codigo)
            );

            if (!alumno) {
                this.mensaje = "El código QR no corresponde a un alumno registrado.";
                return;
            }

            const ahora = new Date();
            const fecha = ahora.toLocaleDateString("es-MX");

            const yaRegistrado = this.asistencias.some(asistencia =>
                asistencia.alumnoId === alumno.id &&
                asistencia.fecha === fecha
            );

            if (yaRegistrado) {
                this.mensaje = `${alumno.nombre} ya tiene asistencia registrada hoy.`;
                return;
            }

            this.asistencias.unshift({
                id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
                alumnoId: alumno.id,
                nombre: alumno.nombre,
                grupo: alumno.grupo,
                fecha,
                hora: ahora.toLocaleTimeString("es-MX"),
                atendido: false
            });

            this.guardarAsistencias();

            this.mensaje = `Asistencia registrada: ${alumno.nombre}.`;
        },

        marcarAtendido(id) {
            const asistencia = this.asistencias.find(
                elemento => elemento.id === id
            );

            if (!asistencia) {
                return;
            }

            if (asistencia.atendido) {
                return;
            }

            asistencia.atendido = true;

            this.guardarAsistencias();

            this.mensaje = `${asistencia.nombre} ya fue atendido correctamente.`;
        },

        async iniciarEscaner() {
            if (this.scanner || this.iniciandoEscaner) {
                return;
            }

            if (!window.isSecureContext) {
                this.mensaje = "La cámara necesita HTTPS o localhost.";
                return;
            }

            if (typeof Html5Qrcode === "undefined") {
                this.mensaje = "No se pudo cargar la librería para escanear QR.";
                return;
            }

            this.iniciandoEscaner = true;

            try {
                const scanner = new Html5Qrcode("reader");

                this.scanner = scanner;

                await scanner.start(
                    { facingMode: "environment" },
                    {
                        fps: 10,
                        qrbox: 250
                    },

                    async codigo => {
                        if (this.scanner !== scanner) return;

                        await this.detenerEscaner();
                        this.registrarAsistencia(codigo);
                    },

                    () => {}
                );

                this.mensaje = "Cámara activada. Escanea el código QR del alumno.";

            } catch (error) {
                if (this.scanner) {
                    try {
                        await this.scanner.clear();
                    } catch {}
                }

                this.scanner = null;

                this.mensaje = "No se pudo iniciar la cámara. Verifica los permisos.";

                console.error("Error al iniciar el escáner QR:", error);

            } finally {
                this.iniciandoEscaner = false;
            }
        },

        async detenerEscaner() {
            if (!this.scanner) {
                return;
            }

            const scanner = this.scanner;

            this.scanner = null;

            try {
                if (scanner.isScanning) {
                    await scanner.stop();
                }

                await scanner.clear();

                this.mensaje = "Cámara detenida.";

            } catch (error) {
                console.error("Error al detener el escáner QR:", error);
            }
        }
    }
}).mount("#app");
