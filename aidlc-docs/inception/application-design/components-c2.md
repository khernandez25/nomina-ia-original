# Components — Ciclo 2: Gestion Humana

> Nuevos bounded contexts y componentes. Los componentes del Ciclo 1 (C-AUTH, C-TENANT, C-AUDIT, C-LLM, BC2-Payroll Core) se mantienen sin cambios.
>
> **NOTA (post-auditoría técnica)**: las menciones a S3/MinIO en C-STORAGE
> reflejan el diseño original. El storage real es filesystem local
> (`STORAGE_ROOT_PATH`) — ver auditoría técnica §5.

---

## BC3 — Talento Humano

### C-HOJA-VIDA — Hoja de Vida Integral (F4.1)
- **Responsabilidad**: Gestionar formacion academica, experiencia laboral, tarjetas profesionales, competencias y certificaciones de cada persona. Validacion cruzada de cumplimiento de requisitos del cargo.
- **Interfaces expuestas**: `HojaVidaService`, `FormacionRepository`, `ExperienciaRepository`, `CertificacionRepository`
- **Persistencia**: `formacion_academica`, `experiencia_laboral`, `tarjeta_profesional`, `competencia_empleado`, `certificacion_empleado`
- **Dependencias**: C-PERSONA (M01), C-STORAGE (fotos, diplomas), C-CATALOGO-COMPETENCIA, C-MANUAL-FUNCIONES (cross-ref requisitos)

### C-SELECCION — Proceso de Seleccion (F4.2)
- **Responsabilidad**: Gestionar convocatorias, postulantes, criterios de evaluacion, flujo de seleccion (Abierta->Inscripcion->Evaluacion->Seleccion->Cerrada), vinculacion del seleccionado.
- **Interfaces expuestas**: `SeleccionService`, `ConvocatoriaRepository`, `PostulanteRepository`
- **Persistencia**: `convocatoria`, `postulante`, `criterio_evaluacion`, `evaluacion_postulante`
- **Dependencias**: C-PERSONA (M01, crear vinculacion), C-MANUAL-FUNCIONES (requisitos auto-cargados), C-STORAGE (documentos postulantes)

### C-SITUACION-ADMIN — Situaciones Administrativas (F4.3 — extension M03)
- **Responsabilidad**: Extender M03 (Encargos) para cubrir todos los tipos de situacion administrativa: encargo, comision de servicios, comision de estudios, licencia ordinaria, licencia no remunerada, suspension, permiso, vacaciones (link M08). State machine unificada. Validaciones Decreto 1083/2015. Alertas de vencimiento. Impacto en nomina.
- **Interfaces expuestas**: `SituacionAdminService`, `SituacionRepository`
- **Persistencia**: Extiende tabla `encargo` existente con nuevos tipos y campos (acto_administrativo, motivo, decreto_ref)
- **Dependencias**: C-PERSONA (M01), C-VACACIONES (M08, link), C-AUDIT

### C-EXPEDIENTE — Expediente Digital (F4.5)
- **Responsabilidad**: Gestionar documentos digitales del empleado clasificados por tipo. Upload/download via S3 con URLs pre-firmadas. Vinculacion de documentos con entidades (situaciones, formacion, experiencia).
- **Interfaces expuestas**: `ExpedienteService`, `DocumentoRepository`
- **Persistencia**: `expediente_digital` (metadata + S3 key)
- **Dependencias**: C-STORAGE (upload/download), C-PERSONA (M01)

### C-DOTACION — Control de Dotacion (F4.6)
- **Responsabilidad**: Catalogo de articulos, tallas por empleado, proveedores, ordenes de compra, registro de entregas, cumplimiento legal (3 entregas/anio).
- **Interfaces expuestas**: `DotacionService`, `ArticuloRepository`, `ProveedorRepository`, `OrdenCompraRepository`, `EntregaRepository`
- **Persistencia**: `articulo_dotacion`, `talla_empleado`, `proveedor_dotacion`, `orden_compra`, `linea_orden_compra`, `entrega_dotacion`
- **Dependencias**: C-PERSONA (M01), C-STORAGE (constancias)

---

## BC4 — Evaluacion y Competencias

### C-CATALOGO-COMPETENCIA — Catalogo de Competencias (compartido F5/F6)
- **Responsabilidad**: Catalogo maestro de competencias (tecnicas/comportamentales/comunes/por nivel). Compartido entre evaluacion de desempeno y manuales de funciones.
- **Interfaces expuestas**: `CompetenciaService`, `CompetenciaRepository`
- **Persistencia**: `competencia` (id, nombre, descripcion, tipo, nivel_jerarquico)
- **Dependencias**: Ninguna (componente independiente)

### C-EVALUACION — Evaluacion de Desempeno (F5)
- **Responsabilidad**: Periodos de evaluacion con state machine (Configuracion->Concertacion->Seguimiento->Calificacion->Cerrado). Compromisos laborales con pesos. Calificacion ponderada (compromisos + competencias). Escalas configurables por tenant. Reportes consolidados.
- **Interfaces expuestas**: `EvaluacionService`, `PeriodoEvalRepository`, `CompromisoRepository`, `CalificacionRepository`
- **Persistencia**: `periodo_evaluacion`, `escala_calificacion`, `compromiso_laboral`, `evidencia_compromiso`, `calificacion_desempeno`, `competencia_evaluacion`
- **Dependencias**: C-PERSONA (M01), C-CATALOGO-COMPETENCIA, C-STORAGE (evidencias), C-MANUAL-FUNCIONES (competencias por cargo)

### C-MANUAL-FUNCIONES — Manuales de Funciones (F6)
- **Responsabilidad**: Fichas de cargo con proposito, funciones esenciales, contribuciones, conocimientos. Nomenclatura Decreto 785/2005. Requisitos de estudio y experiencia con equivalencias. Versionamiento con acto administrativo (obligatorio publico, opcional privado). Validacion cruzada con hoja de vida.
- **Interfaces expuestas**: `ManualFuncionesService`, `ManualRepository`, `RequisitoService`
- **Persistencia**: `manual_funciones`, `funcion_cargo`, `requisito_cargo`, `competencia_cargo`, `equivalencia_requisito`
- **Dependencias**: C-CARGO (M01), C-CATALOGO-COMPETENCIA, C-HOJA-VIDA (cross-ref validacion)

---

## BC5 — Estructura Organizacional

### C-CALENDARIO — Calendario Institucional (F1.1)
- **Responsabilidad**: Festivos nacionales (Ley 51/1983) pre-cargados, festivos locales por sede, eventos institucionales. Integracion con calculo de horas extras y dias habiles de vacaciones.
- **Interfaces expuestas**: `CalendarioService`, `FestivoRepository`
- **Persistencia**: `calendario_festivo`, `evento_institucional`
- **Dependencias**: C-SEDE (festivos locales por sede)

### C-SEDE — Sedes y Ubicaciones (F1.2)
- **Responsabilidad**: CRUD de sedes (principal, administrativa, punto de atencion). Vinculacion sede-centro de costo. Campo sede en vinculacion (M01).
- **Interfaces expuestas**: `SedeService`, `SedeRepository`
- **Persistencia**: `sede`
- **Dependencias**: C-CENTRO-COSTO (M31, link)

### C-ENTIDAD — Datos Institucionales (F1.3)
- **Responsabilidad**: Datos de entidad por tenant (NIT, razon social, representante legal, logo). Multi-entidad por tenant.
- **Interfaces expuestas**: `EntidadService`, `EntidadRepository`
- **Persistencia**: `entidad`
- **Dependencias**: C-STORAGE (logo), C-TENANT

### C-ORGANIGRAMA — Estructura Organizacional (F2)
- **Responsabilidad**: Dependencias con jerarquia (parent_id), vinculacion dependencia-cargo, responsable por dependencia. Vista arbol interactiva. Reportes organizacionales.
- **Interfaces expuestas**: `OrganigramaService`, `DependenciaRepository`
- **Persistencia**: `dependencia`
- **Dependencias**: C-CARGO (M01, campo dependencia_id), C-SEDE, C-CENTRO-COSTO (M31)

### C-PLANTA-CARGOS — Planta de Cargos Mejorada (F3)
- **Responsabilidad**: Grados y niveles salariales (Decreto 1042/1978). Clasificacion de empleos (carrera admin, LNR, provisional, temporal). Nomenclatura DAFP. Planta global vs estructural. Reporte de vacantes.
- **Interfaces expuestas**: `PlantaCargosService`, `GradoSalarialRepository`, `ClasificacionRepository`
- **Persistencia**: `grado_salarial`, `clasificacion_empleo`, `nomenclatura_dafp`
- **Dependencias**: C-CARGO (M01, campos grado/clasificacion), C-ORGANIGRAMA (distribucion por dependencia)

---

## BC1 — Multi-tenant & Security (extension)

### C-STORAGE — Almacenamiento de Archivos (NUEVO — transversal)
- **Responsabilidad**: Componente transversal para upload/download de archivos a AWS S3. Un solo bucket con prefijos por tipo (/fotos/, /expedientes/, /evidencias/, /constancias/, /logos/). URLs pre-firmadas con expiracion configurable. Validacion de tipo y tamano de archivo.
- **Interfaces expuestas**: `StorageService`, `StorageConfig`
- **Persistencia**: Sin persistencia propia — metadata en tablas de cada modulo consumidor
- **Dependencias**: AWS S3 (boto3), C-TENANT (prefijo tenant_id en object key)

---

## BC6 — Integraciones y Reportes

### C-INTEGRACION — Integraciones Externas (F7)
- **Responsabilidad**: Exportadores SIGEP II y DAFP. Motor de workflow configurable (estados, transiciones, responsables). Sistema de notificaciones (in-app + email SMTP).
- **Interfaces expuestas**: `SigepExporter`, `DafpExporter`, `WorkflowEngine`, `NotificacionService`
- **Persistencia**: `workflow_definicion`, `workflow_instancia`, `notificacion`
- **Dependencias**: C-PERSONA (M01), C-ORGANIGRAMA, C-PLANTA-CARGOS

### C-REPORTES-BI — Reportes y BI (F8)
- **Responsabilidad**: Reportes operacionales (listados filtrados), gerenciales (costos por dependencia, tendencias), legales (Ley 617, Contraloria), dashboards configurables, medios magneticos DIAN (Formato 2276).
- **Interfaces expuestas**: `ReporteOperacionalService`, `ReporteGerencialService`, `ReporteLegalService`, `MediosMagneticosService`
- **Persistencia**: Sin persistencia propia — consulta datos de otros componentes
- **Dependencias**: Todos los componentes (lectura)

---

## Resumen de Componentes Nuevos

| ID | Componente | BC | Modulo(s) |
|---|---|---|---|
| C-HOJA-VIDA | Hoja de Vida Integral | BC3 | F4.1 |
| C-SELECCION | Proceso de Seleccion | BC3 | F4.2 |
| C-SITUACION-ADMIN | Situaciones Administrativas | BC3 | F4.3 |
| C-EXPEDIENTE | Expediente Digital | BC3 | F4.5 |
| C-DOTACION | Control de Dotacion | BC3 | F4.6 |
| C-CATALOGO-COMPETENCIA | Catalogo Competencias | BC4 | F5/F6 |
| C-EVALUACION | Evaluacion de Desempeno | BC4 | F5 |
| C-MANUAL-FUNCIONES | Manuales de Funciones | BC4 | F6 |
| C-CALENDARIO | Calendario Institucional | BC5 | F1.1 |
| C-SEDE | Sedes y Ubicaciones | BC5 | F1.2 |
| C-ENTIDAD | Datos Institucionales | BC5 | F1.3 |
| C-ORGANIGRAMA | Estructura Organizacional | BC5 | F2 |
| C-PLANTA-CARGOS | Planta de Cargos | BC5 | F3 |
| C-STORAGE | Almacenamiento S3 | BC1 | Transversal |
| C-INTEGRACION | Integraciones | BC6 | F7 |
| C-REPORTES-BI | Reportes y BI | BC6 | F8 |

**Total: 16 componentes nuevos en 4 bounded contexts nuevos (BC3-BC6) + 1 extension (BC1)**
