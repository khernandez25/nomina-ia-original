package pkg_OM_nomina is

  -- Author  : CIEBAS
  -- Created : 13/07/2020 20:28:27
  -- Purpose : Paquete que contiene todos las rutinas de nomina

  -- Public type declarations
  --type <TypeName> is <Datatype>;

  -- Public variable declarations
  --<VariableName> <Datatype>;

  -- Public function and procedure declarations
  /*  procedure prc_retencion_publicos(p_fcha_prcso        in date,     -- fecha de operacion)
  p_ingrso_mnsual     in number,   -- Ingreso laboral mensual base,
  p_pgos_aprte_pnsion in number,   -- Pagos aportes pension
  p_pgos_aprte_slud   in number,   -- Pagos aportes salud obligatoria
  p_pgos_intres_vvnda in number,   -- Pagos intereses de vivienda o costo
  p_ddcnes_dpndnte    in number,   -- Deducciones por dependientes
  p_pgos_slud_prpgda  in number,   -- pagos por salud medicina prepagada
  p_aprtes_vlntrio_fp in number,   -- aportes voluntario fondo de penseiones
  p_aprtes_cntas_afc  in number,   -- aportes a cuentas afc
  p_vlor_rtncion      out number,  -- valor retenci?n por aplicar
  p_error             out number,  -- Indicador de error (1=true/0=false),
  p_mnsje             out varchar2 -- mensje de error
  );*/

  procedure prc_porcentaje_fijo_retencion(p_fcha_prcso      in date, -- fecha de operacion
                                          p_ingrso_mnsual   in number, -- Ingreso laboral mensual base,
                                          p_vlor_cmsnes     in number, -- Comisiones
                                          p_pgos_no_slrio   in number, -- Pagos no constituyen o no salario
                                          p_pgos_almntcion  in number, -- Pagos recibidos por alimentacion
                                          p_ddcion_dpndtes  in number, -- Ind. deduccion dependientes (1=Si, 0=No)
                                          p_pgos_aprte_slud in number, -- Pagos aportes salud obligatoria
                                          p_pnsiones_fndo   in number, -- Aporte obligatorios a pensiones y fondo
                                          p_mses_vncldo_ano in number, -- Meses vinculacion a?o (13 maximo)
                                          
                                          p_ingrso_mnsual_2   in number, -- Ingreso laboral mensual base Pagina 2
                                          p_vlor_cmsnes_2     in number, -- Comisiones Pagina 2
                                          p_pgos_no_slrio_2   in number, -- Pagos no constituyen o no salario Pagina 2
                                          p_ddcion_dpndtes_2  in number, -- Ind. deduccion dependientes Pagina 2 (1=Si, 0=No)
                                          p_pgos_aprte_slud_2 in number, -- Pagos aportes salud obligatoria Pagina 2
                                          p_pnsiones_fndo_2   in number, -- Aporte obligatorios a pensiones y fondo Pagina 2
                                          
                                          p_crsor_retencion out number, --sys_refcursor   -- cursor de datos retencion
                                          
                                          p_prcntje_fjo       out number, -- porcentaje de retencion fija
                                          p_rtncion_aplcar    out number, -- Retencion por aplicar
                                          p_vlor_rtncion      out number, -- Valor retencion mensual
                                          p_bse_clclo         out number,
                                          P_ID_TRCRO          in number,
                                          p_pgos_intres_vvnda in number, -- Pagos intereses de vivienda o costo
                                          p_ddcnes_dpndnte    in number, -- Deducciones por dependientes
                                          p_pgos_slud_prpgda  in number, -- pagos por salud medicina prepagada
                                          p_aprtes_vlntrio_fp in number, -- aportes voluntario fondo de penseiones
                                          p_aprtes_cntas_afc  in number -- aportes a cuentas afc
                                          /*
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          p_error             out number,  -- Indicador de error (1=true/0=false),
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          p_mnsje             out varchar2 -- mensje de error
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          */);

  procedure prc_calculos_base_retencion(p_ingrso_mnsual   in number, -- Ingreso laboral mensual base,
                                        p_vlor_cmsnes     in number, -- Comisiones
                                        p_pgos_no_slrio   in number, -- Pagos no constituyen o no salario
                                        p_pgos_almntcion  in number, -- Pagos recibidos por alimentacion
                                        p_ddcion_dpndtes  in number, -- Ind. deduccion dependientes (1=Si, 0=No)
                                        p_pgos_aprte_slud in number, -- Pagos aportes salud obligatoria
                                        p_pnsiones_fndo   in number, -- Aporte obligatorios a pensiones y fondo
                                        p_mses_vncldo_ano in number, -- Meses vinculacion a?o (13 maximo)
                                        p_prcso           in number, -- Proceso ejecutado 1: Calculo %, 2: Retencion
                                        p_vlor_uvt        in number, -- Valor del UVT
                                        
                                        p_hja_clclo         in number, -- indicador de hoja calculo: 12= Fijo/ 1 Retmensual
                                        p_bse_clculo        out number, -- porcentaje de retencion fija
                                        p_error             out boolean, -- Indicador de error (1=true/0=false),
                                        P_mnsje             out varchar2, -- mensje de error
                                        P_ID_TRCROS         IN NUMBER,
                                        p_pgos_intres_vvnda in number, -- Pagos intereses de vivienda o costo
                                        p_ddcnes_dpndnte    in number, -- Deducciones por dependientes
                                        p_pgos_slud_prpgda  in number, -- pagos por salud medicina prepagada
                                        p_aprtes_vlntrio_fp in number, -- aportes voluntario fondo de penseiones
                                        p_aprtes_cntas_afc  in number); -- aportes a cuentas afc);

  procedure prc_archivo_pago_nomina( /*p_nit_empresa         in number,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    p_cuenta_empresa      in number,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    p_tipo_cuenta         in varchar2,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    p_tipo_identificacion in varchar2,*/p_periodo in number);

  type type_archivo_plano is record(
    --  v_tpo_rgstro   fi_archivos_planos.tpo_lnea%type,
    --  v_orden        fi_archivos_planos.orden_lnea%type,
    v_linea_archvo fi_archivos_planos.lnea_archvo%type);

  type type_archplano_refcur is ref cursor return type_archivo_plano;

  procedure prc_archivo_plano_nominas(p_periodo     in number,
                                      p_archvo_plno out type_archplano_refcur);

  procedure prc_calculo_parafiscales(p_id_proceso       in number,
                                     p_centro_costo     in varchar2,               
                                     p_cod_empresa      in varchar2,
                                     p_periodo_no_salud in varchar2,
                                     p_periodo_salud    in varchar2);

  procedure prc_calculo_parafiscales_pe(p_cod_empresa      in varchar2,
                                        p_periodo_no_salud in varchar2,
                                        p_periodo_salud    in varchar2);

  procedure prc_calculo_parafiscales_vacaciones(p_id_tercero       in number,
                                                p_dias_vacaciones  in number,
                                                P_ibc_pension      in number,
                                                p_cod_empresa      in varchar2,
                                                p_periodo_no_salud in varchar2,
                                                p_periodo_salud    in varchar2,
                                                p_id_proceso       in number);

  procedure prc_calculo_parafiscales_incapacidad(p_id_tercero       in number,
                                                 p_dias_incapacidad in number,
                                                 p_cod_empresa      in varchar2,
                                                 p_periodo_no_salud in varchar2,
                                                 p_periodo_salud    in varchar2,
                                                 p_id_proceso       in number);

  procedure prc_calculo_parafiscales_padres(p_cod_empresa      in varchar2,
                                            p_periodo_no_salud in varchar2,
                                            p_periodo_salud    in varchar2);

  procedure prc_generacion_plano_parafiscales( --p_fcha_pago        date,
                                              p_periodo_no_salud in varchar2,
                                              p_periodo_salud    in varchar2,
                                              p_centro_costo     in varchar2,
                                              p_nombre_archivo   in varchar2);

  procedure prc_generacion_plano_parafiscales_pe( --p_fcha_pago        date,
                                                 p_periodo_no_salud in varchar2,
                                                 p_periodo_salud    in varchar2,
                                                 p_centro_costo     in varchar2,
                                                 p_nombre_archivo   in varchar2);

end pkg_OM_nomina;
