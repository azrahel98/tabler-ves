use chrono::NaiveDate;
use serde::Deserialize;
use serde::Serialize;
use sqlx::FromRow;
use validator::Validate;
use validator::ValidationError;
pub fn es_dni_valido(dni: &str) -> Result<(), ValidationError> {
    if dni.len() == 8 && dni.chars().all(|c| c.is_ascii_digit()) {
        Ok(())
    } else {
        let mut err = ValidationError::new("dni_invalido");
        err.message = Some("Debe tener exactamente 8 dígitos numéricos".into());
        Err(err)
    }
}
#[derive(Serialize, Clone)]
pub struct Persona {
    pub nombre: Option<String>,
    pub dni: String,
    pub estado: Option<String>,
    pub sexo: Option<String>,
    pub avatar: Option<String>,
}
#[derive(Serialize, Deserialize, Validate, Clone)]
pub struct Perfil {
    #[validate(custom(function = "es_dni_valido"))]
    pub dni: String,
    pub nombre: Option<String>,
    pub telf: Option<String>,
    pub direccion: Option<String>,
    pub email: Option<String>,
    pub ruc: Option<String>,
    pub nacimiento: NaiveDate,
    pub sexo: Option<String>,
    pub region: Option<String>,
    pub distrito: Option<String>,
    pub avatar: Option<String>,
}
#[derive(Serialize, Deserialize, FromRow, Clone)]
pub struct Vinculos {
    pub id: i32,
    pub dni: String,
    pub doc_ingreso_id: Option<i32>,
    pub doc_ingreso: Option<String>,
    pub numero_doc_ingreso: Option<String>,
    pub descrip_ingreso: Option<String>,
    pub fecha_ingreso: Option<NaiveDate>,
    pub area: Option<String>,
    pub cargo: String,
    pub regimen: Option<String>,
    pub sueldo: Option<f64>,
    pub codigo: Option<String>,
    pub cargo_estructural: Option<String>,
    pub grupo_ocupacional: Option<String>,
    pub estado: String,
    pub doc_salida_id: Option<i32>,
    pub doc_salida: Option<String>,
    pub descrip_salida: Option<String>,
    pub fecha_salida: Option<NaiveDate>,
    pub numero_doc_salida: Option<String>,
    pub sindicato: Option<String>,
    #[sqlx(skip)]
    pub eventos: Vec<EventoVinculoDetalle>,
    #[sqlx(default)]
    pub origen: String,
}
#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct SunatVinculo {
    pub id: i32,
    pub dni: String,
    pub fecha_inicio: NaiveDate,
    pub fecha_cese: Option<NaiveDate>,
    pub created_at: Option<chrono::DateTime<chrono::Utc>>,
}
#[derive(Debug, Serialize, Deserialize, FromRow, Validate, Clone)]
pub struct Documento {
    pub id: Option<i32>,
    #[serde(rename = "tipoDocumento")]
    pub tipo: Option<String>,
    #[serde(rename = "areaId")]
    pub area_id: Option<i32>,
    #[serde(rename = "numeroDocumento")]
    pub numero: Option<i32>,
    #[serde(rename = "añoDocumento")]
    pub año: Option<i32>,
    #[validate(length(min = 1, message = "La fecha es requerida"))]
    pub fecha: String,
    #[serde(rename = "fechaDocumento", alias = "fechaValida", alias = "fecha_documento", alias = "fecha_valida")]
    pub fecha_documento: Option<String>,
    pub conv: Option<i64>,
    #[validate(length(min = 1, message = "La descripción es requerida"))]
    pub descripcion: String,
    pub funcion: Option<i64>,
}
#[derive(Debug, Serialize, Deserialize, FromRow, Validate, Clone)]
pub struct DatosBancarios {
    pub id: i32,
    #[validate(length(
        min = 6,
        max = 30,
        message = "Número de cuenta inválido (6-30 caracteres)"
    ))]
    pub numero_cuenta: String,
    pub tipo_cuenta: Option<String>,
    pub cci: Option<String>,
    pub banco: String,
    pub dni: String,
    pub estado: i8,
}
#[derive(Debug, Serialize, Deserialize, FromRow, Validate, Clone)]
pub struct DatosBancariosResponse {
    #[validate(length(
        min = 6,
        max = 30,
        message = "Número de cuenta inválido (6-30 caracteres)"
    ))]
    pub numero_cuenta: String,
    #[validate(length(min = 1, message = "El tipo de cuenta es requerido"))]
    pub tipo_cuenta: String,
    pub cci: Option<String>,
    pub banco: i32,
    pub estado: i8,
    #[validate(custom(function = "es_dni_valido"))]
    pub dni: String,
}
#[derive(Debug, Serialize, Deserialize, FromRow, Validate, Clone)]
pub struct GradoAcademico {
    pub id: i32,
    #[validate(length(min = 2, message = "Mínimo 2 caracteres"))]
    pub profesion: String,
    #[validate(length(min = 2, message = "Mínimo 2 caracteres"))]
    pub universidad: String,
    #[validate(length(min = 2, message = "Mínimo 2 caracteres"))]
    pub nivel_academico: String,
    #[validate(length(min = 1, message = "La abreviatura es requerida"))]
    pub abrv: String,
    #[validate(custom(function = "es_dni_valido"))]
    pub dni: String,
    pub fecha: Option<NaiveDate>,
}
#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct VinculosSindicato {
    pub id_vinculo: i32,
    pub dni: String,
}
#[derive(Debug, Serialize, Deserialize, FromRow, Validate, Clone)]
pub struct DocumentoSindicato {
    pub id: Option<i32>,
    #[serde(rename = "tipoDocumento")]
    pub tipo: Option<String>,
    #[serde(rename = "areaId", alias = "area_id")]
    pub area_id: Option<i32>,
    #[serde(rename = "numeroDocumento")]
    pub numero: Option<i32>,
    #[serde(rename = "añoDocumento")]
    pub año: Option<i32>,
    #[validate(length(min = 1, message = "La fecha es requerida"))]
    pub fecha: String,
    #[serde(rename = "fechaDocumento", alias = "fechaValida", alias = "fecha_documento", alias = "fecha_valida")]
    pub fecha_documento: Option<String>,
    #[validate(length(min = 1, message = "La descripción es requerida"))]
    pub descripcion: String,
    pub sindicato: i32,
    pub vinculos: Vec<VinculosSindicato>,
}
#[derive(Debug, Serialize, Deserialize, FromRow, Validate, Clone)]
pub struct ContactoEmergencia {
    #[validate(custom(function = "es_dni_valido"))]
    pub persona_dni: String,
    #[validate(length(min = 2, message = "Mínimo 2 caracteres"))]
    pub nombre: String,
    #[validate(length(min = 2, message = "Mínimo 2 caracteres"))]
    pub relacion: String,
    pub telefono: Option<String>,
}
#[derive(Serialize, Deserialize, Validate, Clone)]
pub struct PerfilInput {
    #[validate(custom(function = "es_dni_valido"))]
    pub dni: String,
    #[validate(length(min = 1, message = "El apellido materno es requerido"))]
    pub amaterno: String,
    #[validate(length(min = 1, message = "El apellido paterno es requerido"))]
    pub apaterno: String,
    #[validate(length(min = 1, message = "El nombre es requerido"))]
    pub nombre: String,
    pub telf: Option<String>,
    pub direccion: Option<String>,
    pub email: Option<String>,
    pub ruc: Option<String>,
    pub nacimiento: NaiveDate,
    pub sexo: Option<String>,
    pub region: Option<String>,
    pub distrito: Option<String>,
}
#[derive(Serialize, Deserialize, Validate, Clone)]
pub struct NuevoVinculo {
    #[validate(nested)]
    pub personal: PerfilInput,
    #[validate(nested)]
    pub documento: Documento,
    #[validate(range(min = 1, message = "ID de régimen inválido"))]
    pub regimen: i32,
    #[validate(range(min = 1, message = "ID de cargo inválido"))]
    pub cargo: i32,
    #[validate(range(min = 1, message = "ID de área inválido"))]
    pub area: i32,
    #[validate(range(min = 0.0, message = "El sueldo debe ser mayor o igual a 0"))]
    pub sueldo: f64,
}
#[derive(Debug, Serialize, Deserialize, Validate, Clone)]
pub struct EventoVinculoPayload {
    pub id: Option<i32>,
    #[validate(range(min = 1, message = "ID de vínculo inválido"))]
    pub vinculo_id: i32,
    #[validate(length(min = 1, message = "El tipo de evento es requerido"))]
    pub tipo_evento: String,
    pub nueva_area_id: Option<i32>,
    pub nuevo_cargo_id: Option<i32>,
    pub documento_inicio: Option<Documento>,
    pub documento_salida: Option<Documento>,
    pub mismo_documento: Option<bool>,
    pub estado: Option<String>,
    pub fecha_desde: Option<String>,
    pub fecha_hasta: Option<String>,
    pub encargado_dni: Option<String>,
    pub solo_datos: Option<bool>,
}

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct EventoVinculoDetalle {
    pub id: i32,
    pub vinculo_id: i32,
    pub tipo_evento: String,
    pub estado: Option<String>,
    pub nueva_area_id: Option<i32>,
    pub nueva_area: Option<String>,
    pub nuevo_cargo_id: Option<i32>,
    pub nuevo_cargo: Option<String>,
    pub doc_inicio_id: Option<i32>,
    pub tipo_doc_inicio: Option<String>,
    pub numero_doc_inicio: Option<String>,
    pub fecha_inicio: Option<NaiveDate>,
    #[serde(alias = "fecha_valida_inicio")]
    pub fecha_documento_inicio: Option<String>,
    pub descrip_inicio: Option<String>,
    pub doc_salida_id: Option<i32>,
    pub tipo_doc_salida: Option<String>,
    pub numero_doc_salida: Option<String>,
    pub fecha_salida: Option<NaiveDate>,
    #[serde(alias = "fecha_valida_salida")]
    pub fecha_documento_salida: Option<String>,
    pub descrip_salida: Option<String>,
    pub fecha_desde: Option<NaiveDate>,
    pub fecha_hasta: Option<NaiveDate>,
    pub estado_vigencia: Option<String>,
    pub dias_para_vencer: Option<i64>,
}

