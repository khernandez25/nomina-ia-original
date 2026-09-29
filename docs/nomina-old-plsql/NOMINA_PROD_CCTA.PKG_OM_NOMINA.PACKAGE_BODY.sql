package body pkg_OM_nomina is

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
                                          
                                          p_crsor_retencion out number, --out sys_refcursor   -- cursor de datos retencion
                                          
                                          p_prcntje_fjo       out number, -- porcentaje de retencion fija
                                          p_rtncion_aplcar    out number, -- Retencion por aplicar
                                          p_vlor_rtncion      out number, -- Valor retencion mensual
                                          p_bse_clclo         out number, -- Valor retencion
                                          P_ID_TRCRO          in number,
                                          p_pgos_intres_vvnda in number, -- Pagos intereses de vivienda o costo
                                          p_ddcnes_dpndnte    in number, -- Deducciones por dependientes
                                          p_pgos_slud_prpgda  in number, -- pagos por salud medicina prepagada
                                          p_aprtes_vlntrio_fp in number, -- aportes voluntario fondo de penseiones
                                          p_aprtes_cntas_afc  in number -- aportes a cuentas afc
                                          /* p_error             out number,  -- Indicador de error (1=true/0=false),
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                


















                                          
                                          
                                          
                                          
                                          
                                                                                                                                                                        
                                                                                                                                                                        
                                                                                                                                                                        
                                                                                                                                                                        
                                                                                                                                                                        
                                                                                                                                                                        
                                                                                                                                                                        
                                                                                                                                                                        
                                                                                                                                                                        
                                                                                                                                                                        
                                                                                                                                                                        
                                                                                                                                                                        
                                                                                                                                                                        
                                                                                                                                                                        
                                                                                                                                                                                                                                                                                                                                                
                                                                                                                                                                                                                                                                                                                                                
                                                                                                                                                                                                                                                                                                                                                
                                                                                                                                                                                                                                                                                                                                                
                                                                                                                                                                                                                                                                                                                                                
                                                                                                                                                                                                                                                                                                                                                
                                                                                                                                                                                                                                                                                                                                                
                                                                                                                                                                                                                                                                                                                                                
                                                                                                                                                                                                                                                                                                                                                
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    */) is
  
    v_error  boolean;
    v_mnsje  varchar2(200);
    V_ARCHVO VARCHAR2(200) := 'prc_porcentaje_fijo_retencion_' ||
                              TO_CHAR(SYSDATE, 'YYYYMMDD') || '.TXT';
  
    v_vlor_uvt       om_definiciones_periodo.vlor%type;
    v_prcntje_fjo    number;
    v_rtncion_aplcar number;
    v_vlor_rtncion   number;
  
    v_bse_clclo number;
  
  begin
  
    v_error := false;
    v_mnsje := 'OK';
  
    v_vlor_uvt := 0;
  
    v_prcntje_fjo    := 0;
    v_rtncion_aplcar := 0;
    v_vlor_rtncion   := 0;
  
    -- Validacion fecha de proceso
    if p_fcha_prcso is null then
    
      v_error := true;
      v_mnsje := 'Fecha de proceso es nula';
    else
    
      begin
        select d.vlor
          into v_vlor_uvt
          from om_definiciones_periodo d
         where d.cdgo_dfncion = 'UVT'
           and p_fcha_prcso between d.fcha_dsde and d.fcha_hsta;
      exception
        when no_data_found then
          v_error := true;
          v_mnsje := 'No se ha definido valor para UVT en fecha: ' ||
                     p_fcha_prcso;
        when too_many_rows then
          v_error := true;
          v_mnsje := 'Existe mas de un valor definido para UVT en fecha: ' ||
                     p_fcha_prcso;
        when others then
          v_error := true;
          v_mnsje := 'Calculo UVT en fecha: ' || p_fcha_prcso ||
                     '. Error: ' || sqlcode || '-' ||
                     substr(sqlerrm, 1, 100);
      end;
    
      if not v_error then
      
        if nvl(v_vlor_uvt, 0) <= 0 then
        
          v_error := true;
          v_mnsje := 'Valor UVT en fecha: ' || p_fcha_prcso ||
                     ', es errado (cero (0) o negativo)';
          return;
        else
        
          v_bse_clclo := 0;
        
          -- Calculando proceso 1
          -- sitpr001('Calculara proceso 1 P_ID_TRCRO ' || P_ID_TRCRO,                   V_ARCHVO);
        
          prc_calculos_base_retencion(p_ingrso_mnsual   => p_ingrso_mnsual,
                                      p_vlor_cmsnes     => p_vlor_cmsnes,
                                      p_pgos_no_slrio   => p_pgos_no_slrio,
                                      p_pgos_almntcion  => p_pgos_almntcion,
                                      p_ddcion_dpndtes  => p_ddcion_dpndtes,
                                      p_pgos_aprte_slud => p_pgos_aprte_slud,
                                      p_pnsiones_fndo   => p_pnsiones_fndo,
                                      p_mses_vncldo_ano => p_mses_vncldo_ano,
                                      p_prcso           => 1, -- Proceso ejecutado 1: Calculo %, 2: Retencion
                                      p_vlor_uvt        => v_vlor_uvt,
                                      
                                      p_hja_clclo         => 12, -- indicador de hoja calculo: 12= Fijo/ 1 Retmensual
                                      p_bse_clculo        => v_bse_clclo,
                                      p_error             => v_error,
                                      P_mnsje             => v_mnsje,
                                      P_ID_TRCROS         => P_ID_TRCRO,
                                      p_pgos_intres_vvnda => 0, --p_pgos_intres_vvnda, -- Pagos intereses de vivienda o costo
                                      p_ddcnes_dpndnte    => 0, --p_ddcnes_dpndnte, -- Deducciones por dependientes
                                      p_pgos_slud_prpgda  => 0, --p_pgos_slud_prpgda, -- pagos por salud medicina prepagada
                                      p_aprtes_vlntrio_fp => 0, --p_aprtes_vlntrio_fp, -- aportes voluntario fondo de penseiones
                                      p_aprtes_cntas_afc  => 0); --p_aprtes_cntas_afc);
        
          if not v_error then
          
            begin
              select ((v_bse_clclo / v_vlor_uvt) - r.rngo_dsde) *
                     (r.trfa_mrgnal * v_vlor_uvt) +
                     (r.incrmnto_uvt * v_vlor_uvt)
                into v_rtncion_aplcar
                from OM_RANGOS_UVT_INGRESO_LABORAL r
               where p_fcha_prcso between r.fcha_dsde and r.fcha_hsta
                 and (v_bse_clclo / v_vlor_uvt) > r.rngo_dsde
                 and (v_bse_clclo / v_vlor_uvt) <= r.rngo_hsta;
            exception
              when no_data_found then
                v_error := true;
                v_mnsje := 'No se ha definido rango de ' ||
                           (v_bse_clclo / v_vlor_uvt) || ' UVT en fecha: ' ||
                           p_fcha_prcso;
              when too_many_rows then
                v_error := true;
                v_mnsje := 'Existe mas de un rango definido para ' ||
                           (v_bse_clclo / v_vlor_uvt) || ' UVT en fecha: ' ||
                           p_fcha_prcso;
              when others then
                v_error := true;
                v_mnsje := 'Calculo rango UVT en fecha: ' || p_fcha_prcso ||
                           '. Error: ' || sqlcode || '-' ||
                           substr(sqlerrm, 1, 100);
            end;
          
            if not v_error then
              /* v_prcntje_fjo := round(((v_rtncion_aplcar / v_vlor_uvt) /
              (v_bse_clclo / v_vlor_uvt)),
              4);*/
              v_prcntje_fjo := (v_rtncion_aplcar / v_vlor_uvt) /
                               (v_bse_clclo / v_vlor_uvt);
            
              /* v_prcntje_fjo := round(((v_rtncion_aplcar / v_vlor_uvt) /
              (round((v_bse_clclo / v_vlor_uvt),
                      0))),
              4);*/
              v_rtncion_aplcar := round(v_rtncion_aplcar, -3);
            
              SITPR001('Entrando a calculo de retencion v_rtncion_aplcar: P_ID_TRCRO ' ||
                       P_ID_TRCRO || ' ' || v_rtncion_aplcar,
                       V_ARCHVO);
              SITPR001('Entrando a calculo de retencion v_vlor_uvt: P_ID_TRCRO ' ||
                       P_ID_TRCRO || ' ' || v_vlor_uvt,
                       V_ARCHVO);
              SITPR001('Entrando a calculo de retencion v_bse_clclo: P_ID_TRCRO ' ||
                       P_ID_TRCRO || ' ' || v_bse_clclo,
                       V_ARCHVO);
              SITPR001('Entrando a calculo de retencion v_prcntje_fjo: P_ID_TRCRO ' ||
                       P_ID_TRCRO || ' ' || v_prcntje_fjo,
                       V_ARCHVO);
            
              -- Calculando proceso 2
            
              v_bse_clclo := 0;
              sitpr001('Calculara proceso 2 P_ID_TRCRO  ' || P_ID_TRCRO,
                       V_ARCHVO);
            
              prc_calculos_base_retencion(p_ingrso_mnsual   => p_ingrso_mnsual_2,
                                          p_vlor_cmsnes     => p_vlor_cmsnes_2,
                                          p_pgos_no_slrio   => p_pgos_no_slrio_2,
                                          p_pgos_almntcion  => 0,
                                          p_ddcion_dpndtes  => p_ddcion_dpndtes_2,
                                          p_pgos_aprte_slud => p_pgos_aprte_slud_2,
                                          p_pnsiones_fndo   => p_pnsiones_fndo_2,
                                          p_mses_vncldo_ano => 1,
                                          p_prcso           => 2, -- Proceso ejecutado 1: Calculo %, 2: Retencion
                                          p_vlor_uvt        => v_vlor_uvt,
                                          
                                          p_hja_clclo         => 1, -- indicador de hoja calculo: 12= Fijo/ 1 Retmensual
                                          p_bse_clculo        => v_bse_clclo,
                                          p_error             => v_error,
                                          P_mnsje             => v_mnsje,
                                          P_ID_TRCROS         => P_ID_TRCRO,
                                          p_pgos_intres_vvnda => p_pgos_intres_vvnda, -- Pagos intereses de vivienda o costo
                                          p_ddcnes_dpndnte    => p_ddcnes_dpndnte, -- Deducciones por dependientes
                                          p_pgos_slud_prpgda  => p_pgos_slud_prpgda, -- pagos por salud medicina prepagada
                                          p_aprtes_vlntrio_fp => p_aprtes_vlntrio_fp, -- aportes voluntario fondo de penseiones
                                          p_aprtes_cntas_afc  => p_aprtes_cntas_afc);
            
              if not v_error then
              
                --  v_vlor_rtncion   := round((v_bse_clclo * v_prcntje_fjo), -3);
                v_vlor_rtncion := v_bse_clclo * v_prcntje_fjo;
                SITPR001('Entrando a calculo de retencion v_bse_clclo: P_ID_TRCRO ' ||
                         P_ID_TRCRO || ' ' || v_bse_clclo,
                         V_ARCHVO);
                SITPR001('Entrando a calculo de retencion v_prcntje_fjo: P_ID_TRCRO ' ||
                         P_ID_TRCRO || ' ' || v_prcntje_fjo,
                         V_ARCHVO);
                SITPR001('Entrando a calculo de retencion v_vlor_rtncion: P_ID_TRCRO ' ||
                         P_ID_TRCRO || ' ' || v_vlor_rtncion,
                         V_ARCHVO);
              else
              
                v_prcntje_fjo    := 0;
                v_rtncion_aplcar := 0;
                v_vlor_rtncion   := 0;
              end if;
            end if;
          end if;
        end if;
      end if;
    end if;
  
    -- cursor de datos retencion
  
    p_crsor_retencion := v_vlor_rtncion;
  
    /* open p_crsor_retencion
    for select v_prcntje_fjo                    as porcentajeFijo
             , v_rtncion_aplcar                 as retencionAplicar
             , v_vlor_rtncion                   as valorRetencion
             , sys.diutil.bool_to_int(v_error)  as error
             , v_mnsje                          as mensaje
          from dual;*/
  
    p_prcntje_fjo    := v_prcntje_fjo;
    p_rtncion_aplcar := v_rtncion_aplcar;
    p_vlor_rtncion   := v_vlor_rtncion;
    p_bse_clclo      := v_bse_clclo;
  
  end prc_porcentaje_fijo_retencion;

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
                                        p_aprtes_cntas_afc  in number -- aportes a cuentas afc
                                        ) is
  
    v_error boolean;
    v_mnsje varchar2(200);
  
    v_vlor_uvt om_definiciones_periodo.vlor%type;
    --v_prcntje_fjo    number;
    --v_rtncion_aplcar number;
    --v_vlor_rtncion   number;
  
    V_ARCHVO VARCHAR2(200) := 'prc_calculos_base_retencion_' ||
                              TO_CHAR(SYSDATE, 'YYYYMMDD') || '.TXT';
  
    v_sbttal_1 number;
    v_sbttal_2 number;
    v_sbttal_3 number;
    v_sbttal_4 number;
    v_sbttal_5 number;
    v_sbttal_6 number;
  
    v_ttal_ddcnes       number;
    v_rnta_exnta        number;
    v_bse_clclo         number;
    v_ttal_ddcnesT      number := 0;
    v_pgos_intres_vvnda number := 0;
    v_pgos_slud_prpgda  number := 0;
  
  begin
  
    v_vlor_uvt := p_vlor_uvt;
  
    v_error := false;
    v_mnsje := 'OK';
  
    v_sbttal_1 := 0;
    v_sbttal_2 := 0;
    v_sbttal_3 := 0;
    v_sbttal_4 := 0;
    v_sbttal_5 := 0;
    v_sbttal_6 := 0;
  
    v_ttal_ddcnes := 0;
    v_bse_clclo   := 0;
  
    if nvl(p_ingrso_mnsual, 0) < 0 or nvl(p_vlor_cmsnes, 0) < 0 or
       nvl(p_pgos_no_slrio, 0) < 0 or nvl(p_pgos_almntcion, 0) < 0 or
       (nvl(p_ddcion_dpndtes, 0) < 0 or nvl(p_ddcion_dpndtes, 0) > 1 or
        nvl(p_ddcion_dpndtes, 0) <> trunc(nvl(p_ddcion_dpndtes, 0))) or
       (nvl(p_mses_vncldo_ano, 0) < 1 or nvl(p_mses_vncldo_ano, 0) > 13 or
        nvl(p_mses_vncldo_ano, 0) <> trunc(nvl(p_mses_vncldo_ano, 0))) or
       nvl(p_pgos_aprte_slud, 0) < 0 or nvl(p_pnsiones_fndo, 0) < 0 then
    
      v_error := true;
      v_mnsje := 'Valor(es) base(s) ingresado(s) errado(s). Proceso: ' ||
                 p_prcso;
    
      return;
    end if;
  
    -- bases calculos del proceso 1 (porcentaje)
  
    SITPR001('Entrando a calculo de retencion p_ingrso_mnsual: P_ID_TRCROS ' ||
             P_ID_TRCROS || ' ' || p_ingrso_mnsual,
             V_ARCHVO);
    SITPR001('Entrando a calculo de retencion p_vlor_cmsnes: P_ID_TRCROS ' ||
             P_ID_TRCROS || ' ' || p_vlor_cmsnes,
             V_ARCHVO);
    SITPR001('Entrando a calculo de retencion p_pgos_no_slrio: P_ID_TRCROS ' ||
             P_ID_TRCROS || ' ' || p_pgos_no_slrio,
             V_ARCHVO);
  
    v_sbttal_1 := nvl(p_ingrso_mnsual, 0) + nvl(p_vlor_cmsnes, 0) +
                  nvl(p_pgos_no_slrio, 0);
    v_sbttal_2 := v_sbttal_1 - nvl(p_pgos_almntcion, 0);
  
    -- Pagos intereses de vivienda o costo
  
    v_pgos_intres_vvnda := p_pgos_intres_vvnda; -- limitar
  
    /*if v_pgos_intres_vvnda > 100 * v_vlor_uvt then
       v_pgos_intres_vvnda := 100 * v_vlor_uvt;
    end if;*/
  
    -- pagos por salud medicina prepagada
    v_pgos_slud_prpgda := p_pgos_slud_prpgda; -- limitar
  
    /*if v_pgos_slud_prpgda > 16 * v_vlor_uvt then
       v_pgos_slud_prpgda := 16 * v_vlor_uvt;
    end if;*/
  
    v_ttal_ddcnes := 0;
  
    if p_ddcion_dpndtes = 1 then
    
      v_ttal_ddcnes := round(v_sbttal_2 * 0.1, 0);
    
      if v_ttal_ddcnes > 32 * p_hja_clclo * v_vlor_uvt then
      
        v_ttal_ddcnes := 32 * p_hja_clclo * v_vlor_uvt;
      end if;
    end if;
  
    v_ttal_ddcnesT := v_ttal_ddcnes + nvl(p_pgos_aprte_slud, 0);
  
    v_sbttal_4 := v_sbttal_2 - (v_ttal_ddcnesT + v_pgos_intres_vvnda +
                  v_pgos_slud_prpgda);
  
    v_sbttal_3 := v_sbttal_4 - nvl(p_pnsiones_fndo, 0);
  
    v_rnta_exnta := round((v_sbttal_3 * 0.25), 0);
  
    if v_rnta_exnta > 240 * 12 * v_vlor_uvt then
    
      v_rnta_exnta := 240 * 12 * v_vlor_uvt;
    end if;
  
    v_sbttal_5 := v_sbttal_3 - v_rnta_exnta;
  
    if p_prcso = 1 then
      -- Porcentaje fijo
    
      v_sbttal_6  := v_sbttal_5 / p_mses_vncldo_ano;
      v_bse_clclo := v_sbttal_6;
    
    elsif p_prcso = 2 then
      -- Retenci?n
    
      v_bse_clclo := v_sbttal_5;
    end if;
  
    SITPR001('Entrando a calculo de retencion v_sbttal_1: ' || v_sbttal_1,
             V_ARCHVO);
    SITPR001('Entrando a calculo de retencion v_ttal_ddcnes: ' ||
             v_ttal_ddcnes || '- p_pgos_aprte_slud ' ||
             nvl(p_pgos_aprte_slud, 0) || ' - v_ttal_ddcnesT ' ||
             v_ttal_ddcnesT,
             V_ARCHVO);
    SITPR001('Entrando a calculo de retencion v_rnta_exnta: ' ||
             v_rnta_exnta,
             V_ARCHVO);
    SITPR001('Entrando a calculo de retencion v_sbttal_2: ' || v_sbttal_2,
             V_ARCHVO);
    SITPR001('Entrando a calculo de retencion v_sbttal_3: ' || v_sbttal_3 ||
             ' - p_pnsiones_fndo ' || nvl(p_pnsiones_fndo, 0),
             V_ARCHVO);
    SITPR001('Entrando a calculo de retencion v_sbttal_4: ' || v_sbttal_4,
             V_ARCHVO);
    SITPR001('Entrando a calculo de retencion v_sbttal_5: ' || v_sbttal_5,
             V_ARCHVO);
    SITPR001('Entrando a calculo de retencion v_sbttal_6: ' || v_sbttal_6,
             V_ARCHVO);
    SITPR001('Entrando a calculo de retencion v_bse_clclo: ' ||
             v_bse_clclo,
             V_ARCHVO);
  
    p_bse_clculo := v_bse_clclo;
    p_error      := v_error;
    p_mnsje      := v_mnsje;
  
  end prc_calculos_base_retencion;

  procedure prc_archivo_pago_nomina(p_periodo in number) is
  
    cursor c0 is
      select count(*) cantidad_total, sum(t.vlor_nto_pgado) vlor_nto_pgado
        from FI_LIQUIDACION_NOMINA t
        join fi_tercero Tercero
          on t.id_trcro = Tercero.id
        join Df_Banco B
          on Tercero.Id_Cuenta_BancO = B.ID
       where t.id_priodo = p_periodo
        and Tercero.estado = 1
         and Tercero.Id not in (29, 379, 76)
         and t.vlor_nto_pgado > 0;
  
    cursor c1 is
      select decode(tercero.tipo_identificacion, 'CC', 'C', 'NI', 'N', 'X') as tpo_id,
             t.idntfcacion,
             t.nombrecompleto,
             Tercero.Cuenta_Numero,
             DECODE(Tercero.Cuenta_Clase, 'A', '02', 'NN') tipo_producto,
             lpad(trunc(t.vlor_nto_pgado), 16, 0) as vlor_pgdo
      /*
      t.idntfcacion,
      Tercero.Cuenta_Numero,
      DECODE(Tercero.Cuenta_Clase, 'A', 'CA', 'CC', 'CC', 'NN') tipo_producto,
      lpad(trunc(t.vlor_nto_pgado), 16, 0) ||
      lpad((t.vlor_nto_pgado - trunc(t.vlor_nto_pgado)), 2, 0) vlor_nto_pgado
      */
        from FI_LIQUIDACION_NOMINA t
        join fi_tercero Tercero
          on t.id_trcro = Tercero.id
        join Df_Banco B
          on Tercero.Id_Cuenta_BancO = B.ID
       where t.id_priodo = p_periodo
       and Tercero.estado = 1
            --and Tercero.Id not in (29, 379, 76)
         and t.vlor_nto_pgado > 0;
  
    v_cadena         varchar2(4000);
    v_nombre_archivo varchar2(500);
    v_valor_total    number;
    v_cantidad_total number;
    v_contador       number;
    v_cnsctvo        number;
  
  begin
  
    v_nombre_archivo := 'ARCHIVO_PAGO_DAVIVIENDA_PERIODO_' || p_periodo ||
                        to_char(sysdate, 'yyyymmdd_hh24miss') || '.txt';
  
    v_valor_total    := 0;
    v_cantidad_total := 0;
  
    update fi_archivo_control c
       set c.estdo = 'I'
     where c.periodo = p_periodo
       and c.tpo_archvo = 2
       and c.estdo = 'A';
    COMMIT;
  
    begin
      select FI_PLANOS_ID_SEQ.Nextval into v_cnsctvo from dual;
    end;
  
    BEGIN
      insert into fi_archivo_control
      values
        (v_cnsctvo, 2, p_periodo, sysdate, user, 'A');
    end;
    COMMIT;
  
    for r0 in c0 loop
      v_valor_total := r0.vlor_nto_pgado;
      /*v_valor_total    := lpad((r0.vlor_nto_pgado),
      2,
      0);*/
      v_cantidad_total := r0.cantidad_total;
    end loop;
  
    v_cadena := 'RC';
    v_cadena := v_cadena || lpad('8911800108', 16, 0);
    v_cadena := v_cadena || 'NOMI'; --codigo servicio
    v_cadena := v_cadena || 'NOMI'; --codigo servicio
    v_cadena := v_cadena || '0000'; --codigo subservicio
    v_cadena := v_cadena || lpad('76100653039', 12, 0); --cuenta de la empresa
    v_cadena := v_cadena || 'CA'; --p_tipo_cuenta; --tipo de cuenta
    v_cadena := v_cadena || lpad('51', 6, 0); -- codigo banco
    v_cadena := v_cadena || '00000';
    v_cadena := v_cadena || lpad(v_valor_total, 11, 0); --valor total
    v_cadena := v_cadena || lpad(v_cantidad_total, 8, 0); --cantidad registros
    v_cadena := v_cadena || to_char(sysdate, 'yyyymmdd'); --fecha proceso
    v_cadena := v_cadena || to_char(sysdate, 'hh24miss'); --hora proceso
    v_cadena := v_cadena || lpad('0', 4, 0); -- codigo operador
    v_cadena := v_cadena || '9999'; -- codigo proceso
    v_cadena := v_cadena || lpad('0', 8, 0); --fecha generacion
    v_cadena := v_cadena || lpad('0', 6, 0); --hora generacion
    v_cadena := v_cadena || lpad('0', 3, 0); --indicador inscripcion
    v_cadena := v_cadena || 1; --p_tipo_identificacion; --tipo identificacion
    v_cadena := v_cadena || lpad('0', 12, 0); -- numero del cliente
    v_cadena := v_cadena || lpad('0', 4, 0); -- oficina de recaudo
    v_cadena := v_cadena || lpad('0', 40, 0); -- campo futuro
  
    insert into FI_ARCHIVOS_PLANOS
    values
      (v_cnsctvo, 'C', 0, v_cadena, 'B');
    commit;
    --sitpr002(v_cadena, v_nombre_archivo);
  
    v_cadena   := null;
    v_contador := 1;
  
    for r1 in c1 loop
      /*
      v_cadena := 'TR'; -- 1 Tipo de Registro de traslado
      v_cadena := v_cadena || lpad(r1.idntfcacion, 16, 0); -- 2 Nit del producto
      v_cadena := v_cadena || lpad('0', 16, 0); -- 3 referencia
      v_cadena := v_cadena || lpad(r1.cuenta_numero, 16, 0); --4 producto o servicio
      v_cadena := v_cadena || r1.tipo_producto; --5 tipo de producto
      v_cadena := v_cadena || lpad('51', 6, 0); --6 codigo banco
      v_cadena := v_cadena || r1.vlor_nto_pgado; --7 valor pago
      v_cadena := v_cadena || lpad('0', 6, 0); --8 Talon Empresa
      v_cadena := v_cadena || '02'; --9 Tipo identificacion
      v_cadena := v_cadena || '1'; --10 Traslado ACH
      v_cadena := v_cadena || '9999'; --11 Resultado del proceso
      v_cadena := v_cadena || lpad('0', 40, 0); --12 mensaje respuesta
      v_cadena := v_cadena || lpad('0', 18, 0); --13 valor acumulado
      v_cadena := v_cadena || lpad('0', 8, 0); --14 fecha aplicacion
      v_cadena := v_cadena || lpad('0', 4, 0); --15 oficina de recaudo
      v_cadena := v_cadena || lpad('0', 4, 0); --16 motivo
      v_cadena := v_cadena || lpad('0', 7, 0); --17 enviar
      */
    
      v_cadena := '2'; -- 1 Tipo de Registro de traslado
      v_cadena := v_cadena || r1.tpo_id; -- tipo de indentidicacion
      v_cadena := v_cadena || lpad(r1.idntfcacion, 10, 0); -- 2 identificacion
      v_cadena := v_cadena || rpad(r1.nombrecompleto, 40, ' '); -- 3 nombvre combreto
      v_cadena := v_cadena || r1.tipo_producto; --5 tipo de producto     
      v_cadena := v_cadena || rpad(r1.cuenta_numero, 17, ' '); --4 producto o servicio
      /*
      v_cadena := v_cadena || lpad('51', 6, 0); --6 codigo banco
      v_cadena := v_cadena || r1.vlor_nto_pgado; --7 valor pago
      v_cadena := v_cadena || lpad('0', 6, 0); --8 Talon Empresa
      v_cadena := v_cadena || '02'; --9 Tipo identificacion
      v_cadena := v_cadena || '1'; --10 Traslado ACH
      v_cadena := v_cadena || '9999'; --11 Resultado del proceso
      v_cadena := v_cadena || lpad('0', 40, 0); --12 mensaje respuesta
      v_cadena := v_cadena || lpad('0', 18, 0); --13 valor acumulado
      v_cadena := v_cadena || lpad('0', 8, 0); --14 fecha aplicacion
      v_cadena := v_cadena || lpad('0', 4, 0); --15 oficina de recaudo
      v_cadena := v_cadena || lpad('0', 4, 0); --16 motivo
      v_cadena := v_cadena || lpad('0', 7, 0); --17 enviar
      */
      begin
        insert into FI_ARCHIVOS_PLANOS
        values
          (v_cnsctvo, 'D', v_contador, v_cadena, 'B');
      end;
    
      COMMIT;
      v_contador := v_contador + 1;
    
    -- sitpr002(v_cadena, v_nombre_archivo);
    end loop;
  
  end prc_archivo_pago_nomina;

  procedure prc_archivo_plano_nominas(p_periodo     in number,
                                      p_archvo_plno out type_archplano_refcur) is
  
    cursor c1 is
      select *
        from fi_archivo_control c
       where c.periodo = p_periodo
         and c.tpo_archvo = 2
         and c.estdo = 'A';
  
    v_cnsctvo number;
  
  begin
  
    v_cnsctvo := null;
  
    for r1 in c1 loop
      v_cnsctvo := r1.cnsctvo;
    
    end loop;
  
    begin
      open p_archvo_plno for
        select --p.tpo_lnea, p.orden_lnea,
         p.lnea_archvo
          from FI_ARCHIVOS_PLANOS p
         where p.cnsctvo = v_cnsctvo
           and p.tpo_plno = 'B'
         order by p.orden_lnea;
      -- close;
    end;
  
  end;

  procedure prc_calculo_parafiscales(p_id_proceso       in number,
                                     p_centro_costo     in varchar2,
                                     p_cod_empresa      in varchar2,
                                     p_periodo_no_salud in varchar2,
                                     p_periodo_salud    in varchar2) is
  
    cursor c0_2(r_id_proceso number) is
      select distinct (t.id_trcro) id_tercero
        from FI_NOVEDADES t
       WHERE t.id_periodo_causado in
             (select s.id
                from df_periodos s
                join df_proceso o
                  on s.id_prcso = o.id
                 and s.id_prcso = r_id_proceso
               where to_char(s.fcha_fnal, 'yyyy-mm') = p_periodo_no_salud);
  
    cursor c2(r_id_tercero number) is
      select t.* from FI_TERCERO t where t.id = r_id_tercero  and t.estado=1;
  
    cursor c3(r_id_tercero number) is
      select nvl(t.id_cargo, null) as cargo
        from fi_tercero t
       where t.id = r_id_tercero
       and t.estado=1
         and t.id_cargo in
             (select d.id
                from DF_CARGO d
               where lower(nmbre) like '%bombero%');
  
    cursor c4(r_id_tercero number, r_id_proceso number) is
      select sum(t.valor_concepto) dias_laborados
        from FI_NOVEDADES t
       where T.Id_Periodo_Causado in
             (select s.id
                from df_periodos s
                join df_proceso o
                  on s.id_prcso = o.id
                 and s.id_prcso = r_id_proceso
               where to_char(s.fcha_fnal, 'yyyy-mm') = p_periodo_no_salud)
         and t.id_trcro = r_id_tercero
         and t.id_concepto = 4;
        -- and t.cnfrmdo = 'S' ;
  
    cursor c5(r_id_tercero number, r_id_proceso number) is
      select sum(t.valor_concepto) dias_vacaciones
        from FI_NOVEDADES t
       where t.id_periodo_causado in
             (select s.id
                from df_periodos s
                join df_proceso o
                  on s.id_prcso = o.id
                 and s.id_prcso = r_id_proceso
               where to_char(s.fcha_fnal, 'yyyy-mm') = p_periodo_no_salud)
         and t.id_trcro = r_id_tercero
         and t.id_concepto = 57;-- sai: 1007
  
    cursor c6(r_id_tercero number, r_id_proceso number) is
      select sum(t.valor_concepto) dias_incapa
        from FI_NOVEDADES t
       where T.Id_Periodo_Causado in
             (select s.id
                from df_periodos s
                join df_proceso o
                  on s.id_prcso = o.id
                 and s.id_prcso = r_id_proceso
               where to_char(s.fcha_fnal, 'yyyy-mm') = p_periodo_no_salud)
         and t.id_trcro = r_id_tercero
         and t.id_concepto in (158, 156); -- sai: (928, 929, 958, 966)
  
    --v_slrio_mnmo constant number := 1160000;
  my_sqlerrm       varchar2(2000);
    v_ING     varchar2(1); --: ingreso - (X/ )
    v_RET     varchar2(1); --: retiro - (X/ )
    v_TDE     varchar2(1); --: traslado desde otra EPS/ECO - (X/ )
    v_TAE     varchar2(1); --: traslado a otra EPS/ECO - (X/ )
    v_TDP     varchar2(1); --: traslado desde otra administradora de pensiones - (X/ )
    v_TAP     varchar2(1); --: traslado a otra administradora de pensiones - (X/ )
    v_VSP     varchar2(1); --: Variaci?n permanente salario - (X/ )
    v_CRR     varchar2(1); --: correcciones - (X/ )
    v_VST     varchar2(1); --. Variaci?n transitoria del salario - (X/ )
    v_SLN     varchar2(1); --: Suspensi?n temporal/ licencia no remunerada/ comisi?n de servicios - (X/ )
    v_IGE     varchar2(1); --: Incapacidad temporal por enf.general - (X/ )
    v_LMA     varchar2(1); --: licencia de maternidad/paternidad - (X/ )
    v_VAC     varchar2(1); --: Vacaciones/licienica remunerada - (X/L/ )
    v_AVP     varchar2(1); --: Aporte voluntario - (X/ )
    v_VCT     varchar2(1); --: Variaci?n centos de trabajo - (X/ )
    v_dia_inc number(5);
  
    v_dia_eps     number(5);
    v_dia_arl     number(5);
    v_dia_caja    number(5);
    v_dia_pension number(5);
  
    v_slrio_bsco    number(12);
    v_slrio_intgral varchar2(1);
  
    v_ibc_eps        number(12);
    V_BASE_FONDO     number(12);
    v_ibc_pension    number(12);
    v_ibc_arl        number(12);
    v_ibc_caja       number(12);
    v_ibc_cesantias  number(12);
    v_fcha_rtro      varchar2(10);
    v_fcha_ingrso    varchar2(10);
    v_subsistencia   number(12);
    v_solidaridad    number(12);
    v_trfa_salud     varchar2(7);
    v_salud          number(12);
    v_pension        number(12);
    v_comfamiliar    number(12);
    v_riesgo_t       number(12);
    v_trfa_caja      varchar2(7);
    v_icbf           number(12);
    v_sena           number(12);
    v_tpo_ctznte     varchar2(2);
    v_riesgo         DF_RIESGO_ARL.PORCENTAJE%type;
    v_exonerado      varchar2(1);
    v_tarifa_pension varchar2(10);
    v_tarifa_arl     varchar2(10);
    v_tarifa_sena    varchar2(10);
    v_tarifa_icbf    varchar2(10);
    v_tarifa_esap    varchar2(10);
    v_vlor_esap      number(12);
    v_tarifa_men     varchar2(10);
    v_vlor_men       number(12);
  
    v_centro_costo varchar2(2);
  
    v_nmro_dias number(5);
    v_nmro_hras number(5);
  
    v_vacaciones      varchar2(1);
    v_ini_vacaciones  varchar2(10);
    v_fin_vacaciones  varchar2(10);
    v_id              number(10);
    v_dias_vacaciones number(5);
  
    -- v_exonerado_caja varchar2(1);
  
    v_cdgo_pnsion_ac Df_Fondo_Pension.Cdgo%type;
    v_cdgo_pnsion_tr Df_Fondo_Pension.Cdgo%type;
    v_cdgo_eps_ac    Df_Eps.Cdgo%type;
    v_cdgo_eps_tr    Df_Eps.Cdgo%type;
    v_cja_cmpnscion  Df_Caja_Compensacion.Cdgo%type;
    v_arl            DF_RIESGO_ARL.Codigo%type;
    v_unidad_archivo varchar2(2);
    v_id_crgo_bmbro  number(10);
  
    v_query varchar2(1000);
  
  begin
  
    begin
      delete from parafiscales t
       where t.periodo_no_salud = p_periodo_no_salud
         and t.centro_costo = p_centro_costo;
      commit;
    end;
  
    for r0_2 in c0_2(p_id_proceso) loop
    
      for r2 in c2(r0_2.id_tercero) loop
      
        v_id_crgo_bmbro := null;
      
        for r3 in c3(r2.id) loop
        
          v_id_crgo_bmbro := r3.cargo;
        end loop;
      
        v_ibc_eps     := 0;
        v_ibc_pension := 0;
        v_ibc_caja    := 0;
        v_ibc_arl     := 0;
      
        v_nmro_dias := 0;
      
        for r4 in c4(r2.id, p_id_proceso) loop
          v_nmro_dias := nvl(r4.dias_laborados, 0);
        end loop;
      
        v_slrio_bsco    := r2.salario_basico;
        v_slrio_intgral := ' ';
        v_tpo_ctznte    := '01';
        v_vacaciones    := 'N';
      
        v_ini_vacaciones := null;
        v_fin_vacaciones := null;
      
        if r2.id_convencion = 1 then
          v_centro_costo := 'PC';
        elsif r2.id_convencion = 2 then
          v_centro_costo := 'JB';
        elsif r2.id_convencion = 3 then
          v_centro_costo := 'S1';
        elsif r2.id_convencion = 4 then
          v_centro_costo := 'S2';
        elsif r2.id_convencion = 5 then
          v_centro_costo := 'NU';
        elsif r2.id_convencion = 6 then
          v_centro_costo := 'SC';
        elsif r2.id_convencion = 7 then
          v_centro_costo := 'SP';
        elsif r2.id_convencion = 8 then
          v_centro_costo := 'NE';
        elsif r2.id_convencion = 9 then
          v_centro_costo := 'NC';
        else
          v_centro_costo := 'PM';
          v_tpo_ctznte   := '43';
        end if;
      
        v_dias_vacaciones := 0;
      
        for r5 in c5(r2.id, p_id_proceso) loop
          v_dias_vacaciones := nvl(r5.dias_vacaciones, 0);
        end loop;
      
        v_dia_inc := 0;
      
        for r6 in c6(r2.id, p_id_proceso) loop
          v_dia_inc := nvl(r6.dias_incapa, 0);
        end loop;
      
        if v_dias_vacaciones > 0 or v_dia_inc > 0 then
          v_nmro_dias := 30 - v_dias_vacaciones - v_dia_inc;
        end if;
      
        if v_nmro_dias < 0 then
          v_nmro_dias := 0;
        end if;
      
        v_query := 'select nvl(sum(t.valor_concepto), 0) valor_concepto
        from FI_NOVEDADES t
       where t.ID_TRCRO = :r_id_tercero         
         and t.id_periodo_causado in
             (select s.id
                from df_periodos s
                join df_proceso o
                  on s.id_prcso = o.id
                  and s.id_prcso = :r_id_proceso
               where to_char(s.fcha_fnal, ''yyyy-mm'') = :p_periodo)
         and t.id_concepto = :r_concepto';
      
        begin
          execute immediate v_query
            into v_ibc_caja
            using r2.id, p_id_proceso, p_periodo_no_salud, 598;
        end;
      
        begin
          execute immediate v_query
            into v_ibc_eps
            using r2.id, p_id_proceso, p_periodo_no_salud, 574;
        end;
      
        begin
          execute immediate v_query
            into v_ibc_arl
            using r2.id, p_id_proceso, p_periodo_no_salud, 609;
        end;
        v_ibc_arl     := v_ibc_eps;
        v_ibc_pension := v_ibc_eps;
        V_BASE_FONDO  := v_ibc_eps;
      
        v_ibc_cesantias := 0;
      
        if to_char(r2.fecha_ingreso, 'yyyy-mm') = p_periodo_no_salud then
          v_fcha_ingrso := to_char(r2.fecha_ingreso, 'yyyy-mm-dd');
        else
          v_fcha_ingrso := null;
        end if;
      
        if to_char(r2.fecha_retiro, 'yyyy-mm') = p_periodo_no_salud then
          v_fcha_rtro := to_char(r2.fecha_retiro, 'yyyy-mm-dd');
        else
          v_fcha_rtro := null;
        end if;
      
        v_nmro_hras      := 0;
        v_cdgo_eps_tr    := null;
        v_cdgo_pnsion_tr := null;
      
        begin
          select R.Porcentaje
            into v_riesgo
            from DF_RIESGO_ARL R
           where r.id = r2.id_riesgo_arl;
        exception
          when others then
            v_riesgo := 0;
          
        end;
      
        v_nmro_hras := v_nmro_dias * 8;
      
        v_dia_eps     := v_nmro_dias;
        v_dia_arl     := v_nmro_dias;
        v_dia_caja    := v_nmro_dias;
        v_dia_pension := v_nmro_dias;    
       
      
        /*CALCULOS PARAFISCALES*/
      
        v_subsistencia := 0;
      
        begin
          execute immediate v_query
            into v_subsistencia
            using r2.id, p_id_proceso, p_periodo_no_salud, 447;
        end;
      
        --SOLIDARIDAD             
      
        v_solidaridad := 0;
      
        begin
          execute immediate v_query
            into v_solidaridad
            using r2.id, p_id_proceso, p_periodo_no_salud, 439;
        end;
      
        --COTIZACION RIESGO
        v_riesgo_t := 0;
      
        begin
          execute immediate v_query
            into v_riesgo_t
            using r2.id, p_id_proceso, p_periodo_no_salud, 29;
        end;
      
        --ICBF
        v_icbf        := 0;
        v_tarifa_icbf := '0.03000';
      
        begin
          execute immediate v_query
            into v_icbf
            using r2.id, p_id_proceso, p_periodo_no_salud, 22;
        end;
      
        --SENA
        v_sena        := 0;
        v_tarifa_sena := '0.00500';
      
        begin
          execute immediate v_query
            into v_sena
            using r2.id, p_id_proceso, p_periodo_no_salud, 23;
        end;
      
        --CAJA COMPENSACION
        v_comfamiliar := 0;
        v_trfa_caja   := '0.00000';
      
        begin
          execute immediate v_query
            into v_comfamiliar
            using r2.id, p_id_proceso, p_periodo_no_salud, 21;
        end;
      
        if v_comfamiliar > 0 then
          v_trfa_caja := '0.04000';
        end if;
      
        --ESAP
        v_tarifa_esap := '0.00000';
        v_vlor_esap   := 0;
      
        begin
          execute immediate v_query
            into v_vlor_esap
            using r2.id, p_id_proceso, p_periodo_no_salud, 24;
        end;
      
        if v_vlor_esap > 0 then
          v_tarifa_esap := '0.00500';
        end if;
      
        --MEN
      
        v_tarifa_men := '0.00000';
        v_vlor_men   := 0;
      
        begin
          execute immediate v_query
            into v_vlor_men
            using r2.id, p_id_proceso, p_periodo_no_salud, 31926;
        end;
      
        if v_vlor_men > 0 then
          v_tarifa_men := '0.01000';
        end if;
      
        v_salud      := 0;
        v_trfa_salud := '0.12500';
        v_exonerado  := 'N';
        v_pension    := 0;
      
        if v_centro_costo = 'PM' then
        
          begin
            execute immediate v_query
              into v_pension
              using r2.id, p_id_proceso, p_periodo_no_salud, 581;
          end;
        
          v_salud := v_pension;
        
        else
        
          --CALCULO PENSION
        
          v_query := 'select nvl(sum(t.valor_concepto), 0) valor_concepto
        from FI_NOVEDADES t
       where t.ID_TRCRO = :r_id_tercero         
         and t.id_periodo_causado in
             (select s.id
                from df_periodos s
                join df_proceso o
                  on s.id_prcso = o.id
                  and s.id_prcso = :r_id_proceso
               where to_char(s.fcha_fnal, ''yyyy-mm'') = :p_periodo)
         and t.id_concepto in (:r_concepto1, :r_concepto2)';
        
          begin
            execute immediate v_query
              into v_pension
              using r2.id, p_id_proceso, p_periodo_no_salud, 14, 27;
          end;
        
          --CALCULO SALUD
        
          begin
            execute immediate v_query
              into v_salud
              using r2.id, p_id_proceso, p_periodo_no_salud, 13, 26;
          end;        
        end if;
      
        if v_pension > 0 and v_id_crgo_bmbro is null then
          v_tarifa_pension := '0.16000';
        elsif v_pension > 0 and v_id_crgo_bmbro is not null then
          v_tarifa_pension := '0.26000';
        else
          v_tarifa_pension := '0.00000';
          v_dia_pension    := 0;
        end if;
      
        if v_salud = 0 then
          v_trfa_salud := '0.00000';
        end if;
      
        v_ING := null; --: ingreso - (X/ )
        v_RET := null; --: retiro - (X/ )
        v_TDE := null; --: traslado desde otra EPS/ECO - (X/ )
        v_TAE := null; --: traslado a otra EPS/ECO - (X/ )
        v_TDP := null; --: traslado desde otra administradora de pensiones - (X/ )
        v_TAP := null; --: traslado a otra administradora de pensiones - (X/ )
        v_VSP := null; --: Variaci?n permanente salario - (X/ )
        v_CRR := null; --: correcciones - (X/ )
        V_VST := null; --. Variaci?n transitoria del salario - (X/ )
      
        /*if r2.id_convencion not in (2, 3) then
          V_VST := 'X'; --. Variaci?n transitoria del salario - (X/ )
        end if;*/
      
        if v_fcha_rtro is not null then
          v_RET := 'X';
          V_VST := ' '; --. Variaci?n transitoria del salario - (X/ )
        end if;
      
        if v_fcha_ingrso is not null then
          v_ING := 'X';
          V_VST := ' '; --. Variaci?n transitoria del salario - (X/ )
        end if;
      
        v_SLN := null; --: Suspensi?n temporal/ licencia no remunerada/ comisi?n de servicios - (X/ )
        v_IGE := null; --: Incapacidad temporal por enf.general - (X/ )
        v_LMA := null; --: licencia de maternidad/paternidad - (X/ )
        v_AVP := null; --: Aporte voluntario - (X/ )
        v_VCT := null; --: Variaci?n centos de trabajo - (X/ )
      
        begin
          select p.cdgo
            into v_cdgo_pnsion_ac
            from Df_Fondo_Pension p
           where p.id = r2.id_fondo_pension;
        exception
          when others then
            v_cdgo_pnsion_ac := null;
        end;
      
        begin
          select p.cdgo
            into v_cdgo_eps_ac
            from Df_Eps p
           where p.id = r2.id_eps;
        exception
          when others then
            v_cdgo_eps_ac := null;
        end;
      
        begin
          select d.id_unidad
            into v_unidad_archivo
            from df_centro_costo d
           where d.id = r2.id_centro_costo;
        exception
          when others then
            v_unidad_archivo := 0;
          
        end;
      
        begin
          select p.cdgo
            into v_cja_cmpnscion
            from Df_Caja_Compensacion p
           where p.id = r2.id_caja_compensacion;
        exception
          when others then
            v_cja_cmpnscion := null;
        end;
      
        begin
          select p.cdgo into v_arl from Df_Arl p where p.id = r2.id_arl;
        exception
          when others then
            v_arl := null;
        end;
      
        if v_pension = 0 AND v_vacaciones = 'N' then
          v_cdgo_pnsion_ac := 'SINAFP';
        end if;
        
         if v_tpo_ctznte = '05' then
          v_ibc_pension := 0;
          v_dia_pension := 0;
           v_cdgo_pnsion_ac := 'SINAFP';
        end if;
      
        /* if v_tpo_ctznte in ('19', '20') then
          v_cja_cmpnscion := null;
        end if;*/
      
        if v_vacaciones = 'S' then
          v_VAC      := 'X';
          V_VST      := null; --. Variaci?n transitoria del salario - (X/ )
          v_riesgo   := 0;
          v_riesgo_t := 0;
          -- v_trfa_caja := '0.00000';
        else
          v_VAC := null; --: Vacaciones/licienica remunerada - (X/L/ )
        end if;
      
        v_tarifa_arl := to_char((v_riesgo / 100), '0.9999999');
       begin
        if v_salud > 0 or v_nmro_dias > 0 then
        
          select fi_parafiscales_id_seq.nextval into v_id from dual;
       --TOTAL_PENSION
--TOTAL_SALUD
--TOTAL_RIESGO
          insert into parafiscales
            (id,
             periodo_no_salud,
             periodo_salud,
             id_tercero,
             tipo_identificacion,
             numero_identificacion,
             tipo_cotizante,
             primer_apellido,
             segundo_apellido,
             primer_nombre,
             segundo_nombre,
             nombres_completo,
             divipol,
             indicador_ing,
             indicador_ret,
             indicador_tde,
             indicador_tae,
             indicador_tdp,
             indicador_tap,
             indicador_vsp,
             indicador_crr,
             indicador_vst,
             indicador_sln,
             indicador_ige,
             indicador_lma,
             indicador_vac,
             indicador_avp,
             indicador_vct,
             dias_incapacidad,
             pension_actual,
             pension_traslado,
             eps_actual,
             eps_traslado,
             caja_compensacion,
             arl,
             dias_pension,
             dias_eps,
             dias_arl,
             dias_caja,
             salario_basico,
             base_pension,
             base_eps,
             base_arl,
             base_caja,
             tarifa_pension,
             total_pension,
             solidaridad,
             subsistencia,
             tarifa_salud,
             total_salud,
             valor_upc,
             tarifa_riesgo,
             unidad,
             total_riesgo,
             tarifa_caja,
             total_caja,
             tarifa_sena,
             total_sena,
             tarifa_icbf,
             total_icbf,
             exonerado,
             fecha_ingreso,
             fecha_retiro,
             fecha_vacaciones_ini,
             fecha_vacaciones_fin,
             usurio_registra,
             codigo_empresa,
             tarifa_esap,
             total_esap,
             tarifa_men,
             total_men,
             centro_costo)
          values
            (v_id,
             p_periodo_no_salud,
             p_periodo_salud,
             trunc(r2.id),
             r2.tipo_identificacion,
             r2.identificacion,
             v_tpo_ctznte,
             r2.primer_apellido,
             r2.segundo_apellido,
             r2.primer_nombre,
             r2.segundo_nombre,
             r2.primer_apellido || ' ' || r2.segundo_apellido || ' ' ||
             r2.primer_nombre || ' ' || r2.segundo_nombre,
             '54001',
             v_ING,
             v_RET,
             v_TDE,
             v_TAE,
             v_TDP,
             v_TAP,
             v_VSP,
             v_CRR,
             v_VST,
             v_SLN,
             v_IGE,
             v_LMA,
             v_VAC,
             v_AVP,
             v_VCT,
             0, --Dias de incapacidad
             v_cdgo_pnsion_ac,
             v_cdgo_pnsion_tr,
             v_cdgo_eps_ac,
             v_cdgo_eps_tr,
             v_cja_cmpnscion,
             v_arl,
             nvl(v_dia_pension, 0),
             nvl(v_dia_eps, 0),
             nvl(v_dia_arl, 0),
             nvl(v_dia_caja, 0),
             nvl(v_slrio_bsco, 0),
             nvl(v_ibc_pension, 0),
             nvl(v_ibc_eps, 0),
             nvl(v_ibc_eps, 0),
             nvl(v_ibc_caja, 0),
             v_tarifa_pension,
             redondeo_centena_superior(trunc(v_pension)),
             redondeo_centena_superior(trunc(v_solidaridad)),
             redondeo_centena_superior(trunc(v_subsistencia)),
             v_trfa_salud,
             redondeo_centena_superior(trunc(v_salud)),
             0,
             v_tarifa_arl,
             v_unidad_archivo,
             redondeo_centena_superior(trunc(v_riesgo_t)),
             v_trfa_caja,
             redondeo_centena_superior(trunc(v_comfamiliar)),
             v_tarifa_sena,
             redondeo_centena_superior(trunc(v_sena)),
             v_tarifa_icbf,
             redondeo_centena_superior(trunc(v_icbf)),
             v_exonerado,
             v_fcha_ingrso,
             v_fcha_rtro,
             v_ini_vacaciones,
             v_fin_vacaciones,
             user,
             p_cod_empresa,
             v_tarifa_esap,
             redondeo_centena_superior(trunc(v_vlor_esap)),
             v_tarifa_men,
             redondeo_centena_superior(trunc(v_vlor_men)),
             v_centro_costo);
        end if;
      
        commit;
        exception
          when others then
            my_sqlerrm := SUBSTR(SQLERRM, 1, 150);
            insert into tempo_prueba_xxx
              (nombres)
            values
              ('Error: ' || r2.id || ' ' || my_sqlerrm);
            commit;
        end;
        pkg_om_nomina.prc_calculo_parafiscales_vacaciones(r2.id,
                                                          v_dias_vacaciones,
                                                          v_ibc_pension,
                                                          p_cod_empresa,
                                                          p_periodo_no_salud,
                                                          p_periodo_salud,
                                                          p_id_proceso);
      
        pkg_om_nomina.prc_calculo_parafiscales_incapacidad(r2.id,
                                                           v_dia_inc,
                                                           p_cod_empresa,
                                                           p_periodo_no_salud,
                                                           p_periodo_salud,
                                                           p_id_proceso);
      
      end loop;
    
    end loop;
  
    /* pkg_om_nomina.prc_calculo_parafiscales_padres(p_cod_empresa,
    p_periodo_no_salud,
    p_periodo_salud);*/
  
  end;

  procedure prc_calculo_parafiscales_pe(p_cod_empresa      in varchar2,
                                        p_periodo_no_salud in varchar2,
                                        p_periodo_salud    in varchar2) is
  
    cursor c0_2 is
      select distinct (t.id_trcro) id_tercero
        from FI_NOVEDADES t
        join fi_tercero f
          on f.id = t.id_trcro
       WHERE f.id_convencion = 2
       and f.estado = 1
         and t.id_periodo in
             (select s.id
                from df_periodos s
               where s.id_prcso = 23 
               and to_char(s.fcha_fnal, 'yyyy-mm') = p_periodo_no_salud);
  
    cursor c2(r_id_tercero number) is
      select t.* from FI_TERCERO t where t.estado = 1 and t.id = r_id_tercero;
  
    v_ING     varchar2(1); --: ingreso - (X/ )
    v_RET     varchar2(1); --: retiro - (X/ )
    v_TDE     varchar2(1); --: traslado desde otra EPS/ECO - (X/ )
    v_TAE     varchar2(1); --: traslado a otra EPS/ECO - (X/ )
    v_TDP     varchar2(1); --: traslado desde otra administradora de pensiones - (X/ )
    v_TAP     varchar2(1); --: traslado a otra administradora de pensiones - (X/ )
    v_VSP     varchar2(1); --: Variaci?n permanente salario - (X/ )
    v_CRR     varchar2(1); --: correcciones - (X/ )
    v_VST     varchar2(1); --. Variaci?n transitoria del salario - (X/ )
    v_SLN     varchar2(1); --: Suspensi?n temporal/ licencia no remunerada/ comisi?n de servicios - (X/ )
    v_IGE     varchar2(1); --: Incapacidad temporal por enf.general - (X/ )
    v_LMA     varchar2(1); --: licencia de maternidad/paternidad - (X/ )
    v_VAC     varchar2(1); --: Vacaciones/licienica remunerada - (X/L/ )
    v_AVP     varchar2(1); --: Aporte voluntario - (X/ )
    v_VCT     varchar2(1); --: Variaci?n centos de trabajo - (X/ )
    v_dia_inc number;
  
    v_dia_eps     number;
    v_dia_arl     number;
    v_dia_caja    number;
    v_dia_pension number;
  
    v_slrio_bsco    number;
    v_slrio_intgral varchar2(1);
  
    v_ibc_eps        number;
    V_BASE_FONDO     number;
    v_ibc_pension    number;
    v_ibc_arl        number;
    v_ibc_caja       number;
    v_ibc_cesantias  number;
    v_fcha_rtro      varchar2(10);
    v_fcha_ingrso    varchar2(10);
    v_subsistencia   number;
    v_solidaridad    number;
    v_trfa_salud     varchar2(8);
    v_salud          number;
    v_pension        number;
    v_comfamiliar    number;
    v_riesgo_t       number;
    v_trfa_caja      varchar2(7);
    v_icbf           number;
    v_sena           number;
    v_tpo_ctznte     varchar2(2);
    v_riesgo         DF_RIESGO_ARL.PORCENTAJE%type;
    v_exonerado      varchar2(1);
    v_tarifa_pension varchar2(10);
    v_tarifa_arl     varchar2(10);
    v_tarifa_sena    varchar2(10);
    v_tarifa_icbf    varchar2(10);
    v_tarifa_esap    varchar2(10);
    v_vlor_esap      number;
    v_tarifa_men     varchar2(10);
    v_vlor_men       number;
  
    v_centro_costo varchar2(2);
  
    v_nmro_dias number;
    v_nmro_hras number;
  
    v_vacaciones      varchar2(1);
    v_ini_vacaciones  varchar2(10);
    v_fin_vacaciones  varchar2(10);
    v_id              number;
    v_dias_vacaciones number;
  
    -- v_exonerado_caja varchar2(1);
  
    v_cdgo_pnsion_ac Df_Fondo_Pension.Cdgo%type;
    v_cdgo_pnsion_tr Df_Fondo_Pension.Cdgo%type;
    v_cdgo_eps_ac    Df_Eps.Cdgo%type;
    v_cdgo_eps_tr    Df_Eps.Cdgo%type;
    v_cja_cmpnscion  Df_Caja_Compensacion.Cdgo%type;
    v_arl            DF_RIESGO_ARL.Codigo%type;
    v_unidad_archivo varchar2(2);
    v_id_crgo_bmbro  number;
    v_mesada_compartida number;
    v_query varchar2(1000);
    v_salud_r number;
  begin
    
   /* begin
      delete from parafiscales t
       where t.periodo_no_salud = p_periodo_no_salud;
      commit;
    end;*/
  
    for r0_2 in c0_2 loop
    
      for r2 in c2(r0_2.id_tercero) loop
        v_mesada_compartida := 0;
        v_ibc_eps     := 0;
        v_ibc_pension := 0;
        v_ibc_caja    := 0;
        v_ibc_arl     := 0;
        v_riesgo      := 0;
        v_nmro_dias   := 30;
      
        v_slrio_bsco    := r2.salario_basico;
        v_slrio_intgral := ' ';
        v_tpo_ctznte    := '10';
        v_vacaciones    := 'N';
      
        v_ini_vacaciones := null;
        v_fin_vacaciones := null;
      
        if r2.id_convencion = 2 then
          v_centro_costo := 'JB';
        end if;
      
        v_query := 'select nvl(sum(t.valor_concepto), 0) valor_concepto
        from FI_NOVEDADES t
       where t.ID_TRCRO = :r_id_tercero          
         and t.id_periodo in
             (select s.id
                from df_periodos s
                join df_proceso o
                  on s.id_prcso = o.id
                  and s.id_prcso = 23
               where to_char(s.fcha_fnal, ''yyyy-mm'') = :p_periodo)
         and t.id_concepto = :r_concepto';
      --v_mesada_compartida
      
      
        begin
          execute immediate v_query
            into v_ibc_eps
            using r2.id, p_periodo_no_salud, 581;
        end;
         
         
         
         begin
          execute immediate v_query
            into v_mesada_compartida
            using r2.id, p_periodo_no_salud, 32112;
        end;
        v_ibc_eps := v_ibc_eps-nvl(v_mesada_compartida,0);
        
        v_ibc_eps := redondeo_mil_superior(v_ibc_eps);
        
        V_BASE_FONDO := 0;
      
        v_ibc_cesantias := 0;
      
        v_nmro_hras      := 0;
        v_cdgo_eps_tr    := null;
        v_cdgo_pnsion_tr := null;
      
        v_dia_eps     := v_nmro_dias;
        v_dia_arl     := 0;
        v_dia_caja    := 0;
        v_dia_pension := 0;
      
        /*CALCULOS PARAFISCALES*/
      
        v_subsistencia := 0;
      
        --SOLIDARIDAD             
      
        v_solidaridad := 0;
      
        begin
          execute immediate v_query
            into v_solidaridad
            using r2.id, p_periodo_no_salud, 199;
        end;
      
        --COTIZACION RIESGO
        v_riesgo_t := 0;
      
        --ICBF
        v_icbf        := 0;
        v_tarifa_icbf := '0.00000';
      
        --SENA
        v_sena        := 0;
        v_tarifa_sena := '0.00000';
      
        --CAJA COMPENSACION
        v_comfamiliar := 0;
        v_trfa_caja   := '0.00000';
      
        --ESAP
        v_tarifa_esap := '0.00000';
        v_vlor_esap   := 0;
      
        --MEN
      
        v_tarifa_men := '0.00000';
        v_vlor_men   := 0;
      
        --CALCULO PENSION
        v_pension        := 0;
        v_tarifa_pension := '0.00400';
        
        --- calcula la pension
        begin
          execute immediate v_query
            into v_pension
            using r2.id, p_periodo_no_salud, 14;
        end;
        
        
      
        --CALCULO SALUD
        v_salud      := 0;
        v_trfa_salud := '0.00000';
        v_exonerado  := 'N';
      
        begin
          execute immediate v_query
            into v_salud
            using r2.id, p_periodo_no_salud, 13;
        end;
        
        v_salud := redondeo_centena_superior(v_salud);
       --v_salud := red(v_salud);
       
        
        begin
          select TRIM(to_char(t.valor_concepto / 100, '0.99999')) tarifa
            into v_trfa_salud
            from FI_NOVEDADES t
           where t.ID_TRCRO = r2.id
             and t.id_periodo in
                 (select s.id
                    from df_periodos s
                    join df_proceso o
                      on s.id_prcso = o.id
                     and s.id_prcso = 23
                   where to_char(s.fcha_fnal, 'yyyy-mm') =
                         p_periodo_no_salud)
             and t.id_concepto = 717;
        exception
          when others then
            v_trfa_salud := '0.00000';
        end;
      
        v_ING := null; --: ingreso - (X/ )
        v_RET := null; --: retiro - (X/ )
        v_TDE := null; --: traslado desde otra EPS/ECO - (X/ )
        v_TAE := null; --: traslado a otra EPS/ECO - (X/ )
        v_TDP := null; --: traslado desde otra administradora de pensiones - (X/ )
        v_TAP := null; --: traslado a otra administradora de pensiones - (X/ )
        v_VSP := null; --: Variaci?n permanente salario - (X/ )
        v_CRR := null; --: correcciones - (X/ )
        V_VST := null; --. Variaci?n transitoria del salario - (X/ )
      
        /*if r2.id_convencion not in (2, 3) then
          V_VST := 'X'; --. Variaci?n transitoria del salario - (X/ )
        end if;*/
      
        if v_fcha_rtro is not null then
          v_RET := 'X';
          V_VST := ' '; --. Variaci?n transitoria del salario - (X/ )
        end if;
      
        if v_fcha_ingrso is not null then
          v_ING := 'X';
          V_VST := ' '; --. Variaci?n transitoria del salario - (X/ )
        end if;
      
        v_SLN := null; --: Suspensi?n temporal/ licencia no remunerada/ comisi?n de servicios - (X/ )
        v_IGE := null; --: Incapacidad temporal por enf.general - (X/ )
        v_LMA := null; --: licencia de maternidad/paternidad - (X/ )
        v_AVP := null; --: Aporte voluntario - (X/ )
        v_VCT := null; --: Variaci?n centos de trabajo - (X/ )
      
        v_cdgo_pnsion_ac := null;
        
        
        begin
          select p.cdgo
            into v_cdgo_pnsion_ac
            from Df_Fondo_Pension p
           where p.id = r2.id_fondo_pension;
        exception
          when others then
            v_cdgo_pnsion_ac := null;
        end;
      
        begin
          select p.cdgo
            into v_cdgo_eps_ac
            from Df_Eps p
           where p.id = r2.id_eps;
        exception
          when others then
            v_cdgo_eps_ac := null;
        end;
      
        begin
          select d.id_unidad
            into v_unidad_archivo
            from df_centro_costo d
           where d.id = r2.id_centro_costo;
        exception
          when others then
            v_unidad_archivo := 0;
          
        end;
      
        v_cja_cmpnscion := null;
        v_arl           := null;
      
        if v_pension = 0 then
          v_cdgo_pnsion_ac := 'SINAFP';
        else
          v_ibc_pension:=v_ibc_eps;  
        end if;
      
        /* if v_tpo_ctznte in ('19', '20') then
          v_cja_cmpnscion := null;
        end if;*/
      
        if v_vacaciones = 'S' then
          v_VAC      := 'X';
          V_VST      := null; --. Variaci?n transitoria del salario - (X/ )
          v_riesgo   := 0;
          v_riesgo_t := 0;
          -- v_trfa_caja := '0.00000';
        else
          v_VAC := null; --: Vacaciones/licienica remunerada - (X/L/ )
        end if;
      
        v_tarifa_arl := to_char((v_riesgo / 100), '0.9999999');
      
        if v_salud > 0 or v_nmro_dias > 0 then
          select fi_parafiscales_id_seq.nextval into v_id from dual;
        
         /* insert into parafiscales
            (id,
             periodo_no_salud,
             periodo_salud,
             id_tercero,
             tipo_identificacion,
             numero_identificacion,
             tipo_cotizante,
             primer_apellido,
             segundo_apellido,
             primer_nombre,
             segundo_nombre,
             nombres_completo,
             divipol,
             indicador_ing,
             indicador_ret,
             indicador_tde,
             indicador_tae,
             indicador_tdp,
             indicador_tap,
             indicador_vsp,
             indicador_crr,
             indicador_vst,
             indicador_sln,
             indicador_ige,
             indicador_lma,
             indicador_vac,
             indicador_avp,
             indicador_vct,
             dias_incapacidad,
             pension_actual,
             pension_traslado,
             eps_actual,
             eps_traslado,
             caja_compensacion,
             arl,
             dias_pension,
             dias_eps,
             dias_arl,
             dias_caja,
             salario_basico,
             base_pension,
             base_eps,
             base_arl,
             base_caja,
             tarifa_pension,
             total_pension,
             solidaridad,
             subsistencia,
             tarifa_salud,
             total_salud,
             valor_upc,
             tarifa_riesgo,
             unidad,
             total_riesgo,
             tarifa_caja,
             total_caja,
             tarifa_sena,
             total_sena,
             tarifa_icbf,
             total_icbf,
             exonerado,
             fecha_ingreso,
             fecha_retiro,
             fecha_vacaciones_ini,
             fecha_vacaciones_fin,
             usurio_registra,
             codigo_empresa,
             tarifa_esap,
             total_esap,
             tarifa_men,
             total_men,
             centro_costo)
          values
            (v_id,
             p_periodo_no_salud,
             p_periodo_salud,
             r2.id,
             r2.tipo_identificacion,
             r2.identificacion,
             v_tpo_ctznte,
             r2.primer_apellido,
             r2.segundo_apellido,
             r2.primer_nombre,
             r2.segundo_nombre,
             r2.primer_apellido || ' ' || r2.segundo_apellido || ' ' ||
             r2.primer_nombre || ' ' || r2.segundo_nombre,
             '54001',
             v_ING,
             v_RET,
             v_TDE,
             v_TAE,
             v_TDP,
             v_TAP,
             v_VSP,
             v_CRR,
             v_VST,
             v_SLN,
             v_IGE,
             v_LMA,
             v_VAC,
             v_AVP,
             v_VCT,
             0, --Dias de incapacidad
             v_cdgo_pnsion_ac,
             v_cdgo_pnsion_tr,
             v_cdgo_eps_ac,
             v_cdgo_eps_tr,
             v_cja_cmpnscion,
             v_arl,
             nvl(v_dia_pension, 0),
             nvl(v_dia_eps, 0),
             nvl(v_dia_arl, 0),
             nvl(v_dia_caja, 0),
             nvl(v_slrio_bsco, 0),
             nvl(v_ibc_pension, 0),-- base de la pesnion
             nvl(v_ibc_eps, 0),
             nvl(v_ibc_arl, 0),
             nvl(v_ibc_caja, 0),
             v_tarifa_pension,
             v_pension,
             v_solidaridad,
             v_subsistencia,
             v_trfa_salud,
             v_salud,--v_salud
             0,
             v_tarifa_arl,
             v_unidad_archivo,
             v_riesgo_t,
             v_trfa_caja,
             v_comfamiliar,
             v_tarifa_sena,
             v_sena,
             v_tarifa_icbf,
             v_icbf,
             v_exonerado,
             v_fcha_ingrso,
             v_fcha_rtro,
             v_ini_vacaciones,
             v_fin_vacaciones,
             user,
             p_cod_empresa,
             v_tarifa_esap,
             v_vlor_esap,
             v_tarifa_men,
             v_vlor_men,
             v_centro_costo);*/
        end if;
      
        --commit;
      
      end loop;
    
    end loop;
  end;

  procedure prc_calculo_parafiscales_vacaciones(p_id_tercero       in number,
                                                P_dias_vacaciones  in number,
                                                P_ibc_pension      in number,
                                                p_cod_empresa      in varchar2,
                                                p_periodo_no_salud in varchar2,
                                                p_periodo_salud    in varchar2,
                                                p_id_proceso       in number) is
  
    cursor c2(r_id_tercero number) is
      select t.* from FI_TERCERO t where t.id = r_id_tercero and t.estado=1;
  
    cursor c3(r_id_tercero number) is
      select nvl(t.id_cargo, null) as cargo
        from fi_tercero t
       where t.id = r_id_tercero
        and t.estado=1
         and t.id_cargo in
             (select d.id
                from DF_CARGO d
               where lower(nmbre) like '%bombero%');
  
    cursor c4(r_id_tercero number) is
      select v.incio, v.fnal
        from fi_vacaciones_detalle v
       where (to_char(v.incio, 'yyyy-mm') = p_periodo_no_salud or
             to_char(v.fnal, 'yyyy-mm') = p_periodo_no_salud)
         and v.id_vcaciones in
             (select tv.id
                from fi_tercero_vacaciones tv
               where tv.id_trcro = r_id_tercero);
  
    v_ING            varchar2(1); --: ingreso - (X/ )
    v_RET            varchar2(1); --: retiro - (X/ )
    v_TDE            varchar2(1); --: traslado desde otra EPS/ECO - (X/ )
    v_TAE            varchar2(1); --: traslado a otra EPS/ECO - (X/ )
    v_TDP            varchar2(1); --: traslado desde otra administradora de pensiones - (X/ )
    v_TAP            varchar2(1); --: traslado a otra administradora de pensiones - (X/ )
    v_VSP            varchar2(1); --: Variaci?n permanente salario - (X/ )
    v_CRR            varchar2(1); --: correcciones - (X/ )
    v_VST            varchar2(1); --. Variaci?n transitoria del salario - (X/ )
    v_SLN            varchar2(1); --: Suspensi?n temporal/ licencia no remunerada/ comisi?n de servicios - (X/ )
    v_IGE            varchar2(1); --: Incapacidad temporal por enf.general - (X/ )
    v_LMA            varchar2(1); --: licencia de maternidad/paternidad - (X/ )
    v_VAC            varchar2(1); --: Vacaciones/licienica remunerada - (X/L/ )
    v_AVP            varchar2(1); --: Aporte voluntario - (X/ )
    v_VCT            varchar2(1); --: Variaci?n centos de trabajo - (X/ )
    v_dia_inc        number(5);
    v_tarifa_pension varchar2(10);
    v_tarifa_arl     varchar2(10);
    v_tarifa_sena    varchar2(10);
    v_tarifa_icbf    varchar2(10);
  
    v_dia_eps     number(5);
    v_dia_arl     number(5);
    v_dia_caja    number(5);
    v_dia_pension number(5);
  
    v_slrio_bsco    number(12);
    v_slrio_intgral varchar2(1);
  
    v_ibc_eps       number(12);
    v_ibc_pension   number(12);
    v_ibc_arl       number(12);
    v_ibc_caja      number(12);
    v_ibc_cesantias number(12);
    v_fcha_rtro     varchar2(10);
    v_fcha_ingrso   varchar2(10);
    v_subsistencia  number(12);
    v_solidaridad   number(12);
    v_trfa_salud    varchar2(7);
    v_salud         number(12);
    v_pension       number(12);
    v_comfamiliar   number(12);
    v_riesgo_t      number(12);
    v_trfa_caja     varchar2(7);
    v_icbf          number(12);
    v_sena          number(12);
    v_centro_costo  varchar2(2);
    v_tpo_ctznte    varchar2(2);
    v_riesgo        DF_RIESGO_ARL.PORCENTAJE%type;
  
    v_unidad_archivo varchar2(2);
  
    v_nmro_dias number(5);
    v_nmro_hras number(10);
  
    v_vacaciones     varchar2(1);
    v_ini_vacaciones varchar2(10);
    v_fin_vacaciones varchar2(10);
    v_exonerado      varchar2(1);
    --v_exonerado_caja varchar2(1);
    v_id           number(10);
    v_tpo_empleado VARCHAR2(1);
  
    v_cdgo_pnsion_ac Df_Fondo_Pension.Cdgo%type;
    v_cdgo_pnsion_tr Df_Fondo_Pension.Cdgo%type;
    v_cdgo_eps_ac    Df_Eps.Cdgo%type;
    v_cdgo_eps_tr    Df_Eps.Cdgo%type;
    v_cja_cmpnscion  Df_Caja_Compensacion.Cdgo%type;
    v_arl            DF_RIESGO_ARL.Codigo%type;
  
    v_tarifa_esap     varchar2(10);
    v_vlor_esap       number(12);
    v_tarifa_men      varchar2(10);
    v_vlor_men        number(12);
    v_fcha_incio_prdo date;
    v_fcha_fin_prdo   date;
  
    v_query varchar2(1000);
  
    v_id_crgo_bmbro number(10);
  
  begin
  
    begin
      select t.fcha_incial, t.fcha_fnal
        into v_fcha_incio_prdo, v_fcha_fin_prdo
        from df_periodos t
       where t.id in
             (select s.id
                from df_periodos s
                join df_proceso o
                  on s.id_prcso = o.id
                 and s.id_prcso = p_id_proceso
               where to_char(s.fcha_fnal, 'yyyy-mm') = p_periodo_no_salud);
    end;
  
    v_query := 'select nvl(sum(t.valor_concepto), 0) valor_concepto
        from FI_NOVEDADES t
       where t.ID_TRCRO = :r_id_tercero         
         and t.id_periodo_causado in
             (select s.id
                from df_periodos s
                join df_proceso o
                  on s.id_prcso = o.id
                   and s.id_prcso = :r_id_proceso
               where to_char(s.fcha_fnal, ''yyyy-mm'') = :p_periodo)
         and t.id_concepto = :r_concepto';
  
    for r2 in c2(p_id_tercero) loop
      v_ibc_eps       := 0;
      v_ibc_pension   := 0;
      v_ibc_caja      := 0;
      v_ibc_arl       := 0;
      v_ibc_cesantias := 0;
    
      v_id_crgo_bmbro := null;
    
      for r3 in c3(r2.id) loop
      
        v_id_crgo_bmbro := r3.cargo;
      end loop;
    
      v_nmro_dias := P_dias_vacaciones;
    
      v_tpo_empleado := R2.Id_Convencion;
    
      if r2.no_aplica_convencion = 'N' and R2.Id_Convencion = 1 then
        v_tpo_empleado := 'E';
      end if;
    
      if r2.id_convencion = 1 then
        v_centro_costo := 'PC';
      elsif r2.id_convencion = 2 then
        v_centro_costo := 'JB';
      elsif r2.id_convencion = 3 then
        v_centro_costo := 'S1';
      elsif r2.id_convencion = 4 then
        v_centro_costo := 'S2';
      elsif r2.id_convencion = 5 then
        v_centro_costo := 'NU';
      elsif r2.id_convencion = 6 then
        v_centro_costo := 'SC';
      elsif r2.id_convencion = 7 then
        v_centro_costo := 'SP';
      elsif r2.id_convencion = 8 then
        v_centro_costo := 'NE';
      elsif r2.id_convencion = 9 then
        v_centro_costo := 'NC';
      else
        v_centro_costo := 'PM';
      end if;
    
      begin
        execute immediate v_query
          into v_ibc_eps
          using r2.id, p_id_proceso, p_periodo_no_salud, 826;
      end;
    
      begin
        select d.id_unidad
          into v_unidad_archivo
          from df_centro_costo d
         where d.id = r2.id_centro_costo;
      exception
        when others then
          v_unidad_archivo := 0;
        
      end;
    
      v_ibc_pension := v_ibc_eps;
      --  v_ibc_caja    := v_ibc_eps;
    
      begin
        execute immediate v_query
          into v_ibc_caja
          using r2.id, p_id_proceso, p_periodo_no_salud, 1008;
      end;
    
      if v_nmro_dias > 0 then
      
        v_slrio_bsco     := r2.salario_basico;
        v_slrio_intgral  := ' ';
        v_tpo_ctznte     := '01';
        v_vacaciones     := 'N';
        v_ini_vacaciones := NULL;
        v_fin_vacaciones := NULL;
        v_fcha_rtro      := NULL;
        v_fcha_ingrso    := NULL;
      
        v_nmro_hras := v_nmro_dias * 8;
      
        v_dia_eps     := v_nmro_dias;
        v_dia_arl     := v_nmro_dias;
        v_dia_caja    := v_nmro_dias;
        v_dia_pension := v_nmro_dias;
      
        begin
          select case
                   when R.Porcentaje = 1.044 then
                    R.Porcentaje / 2
                   else
                    R.Porcentaje
                 end
            into v_riesgo
            from DF_RIESGO_ARL R
           where r.id = r2.id_riesgo_arl;
        exception
          when others then
            v_riesgo := 0;
          
        end;
      
        for r4 in c4(r2.id) loop
          v_vacaciones := 'S';
        
          if r4.incio < v_fcha_incio_prdo then
            v_ini_vacaciones := to_char(v_fcha_incio_prdo, 'yyyy-mm-dd');
          else
            v_ini_vacaciones := to_char(r4.incio, 'yyyy-mm-dd');
          end if;
        
          if r4.fnal > v_fcha_fin_prdo then
            v_fin_vacaciones := to_char(v_fcha_fin_prdo, 'yyyy-mm-dd');
          else
            v_fin_vacaciones := to_char(r4.fnal, 'yyyy-mm-dd');
          end if;
        
        end loop;
      
        /*CALCULOS PARAFISCALES*/
      
        --SUBSISTENCIA
      
        v_subsistencia := 0;
      
        begin
          execute immediate v_query
            into v_subsistencia
            using r2.id, p_id_proceso, p_periodo_no_salud, 453;
        end;
      
        --SOLIDARIDAD             
      
        v_solidaridad := 0;
      
        begin
          execute immediate v_query
            into v_solidaridad
            using r2.id, p_id_proceso, p_periodo_no_salud, 445;
        end;
      
        --ESAP
        v_tarifa_esap := '0.00000';
        v_vlor_esap   := 0;
      
        begin
          execute immediate v_query
            into v_vlor_esap
            using r2.id, p_id_proceso, p_periodo_no_salud, 857;
        end;
      
        if v_vlor_esap > 0 then
          v_tarifa_esap := '0.00500';
        end if;
      
        --MEN      
        v_tarifa_men := '0.00000';
        v_vlor_men   := 0;
      
        begin
          execute immediate v_query
            into v_vlor_men
            using r2.id, p_id_proceso, p_periodo_no_salud, 860;
        end;
      
        if v_vlor_men > 0 then
          v_tarifa_men := '0.01000';
        end if;
      
        --ICBF
        v_icbf        := 0;
        v_tarifa_icbf := '0.03000';
      
        begin
          execute immediate v_query
            into v_icbf
            using r2.id, p_id_proceso, p_periodo_no_salud, 851;
        end;
      
        --SENA
        v_sena        := 0;
        v_tarifa_sena := '0.00500';
      
        begin
          execute immediate v_query
            into v_sena
            using r2.id, p_id_proceso, p_periodo_no_salud, 878;
        end;
      
        --CAJA COMPENSACION
        v_comfamiliar := 0;
        v_trfa_caja   := '0.00000';
      
        begin
          execute immediate v_query
            into v_comfamiliar
            using r2.id, p_id_proceso, p_periodo_no_salud, 854;
        end;
      
        if v_comfamiliar > 0 then
          v_trfa_caja := '0.04000';
        end if;
      
        v_query := 'select nvl(sum(t.valor_concepto), 0) valor_concepto
        from FI_NOVEDADES t
       where t.ID_TRCRO = :r_id_tercero         
         and t.id_periodo_causado in
             (select s.id
                from df_periodos s
                join df_proceso o
                  on s.id_prcso = o.id
                   and s.id_prcso = :r_id_proceso
               where to_char(s.fcha_fnal, ''yyyy-mm'') = :p_periodo)
         and t.id_concepto in(:r_concepto1, :r_concepto2)';
      
        --CALCULO SALUD
        v_salud      := 0;
        v_trfa_salud := '0.12500';
        v_exonerado  := 'N';
      
        begin
          execute immediate v_query
            into v_salud
            using r2.id, p_id_proceso, p_periodo_no_salud, 2120, 875;
        end;
      
        if v_salud = 0 then
          v_trfa_salud := '0.00000';
        end if;
      
        --CALCULO PENSION
        v_pension := 0;
      
        begin
          execute immediate v_query
            into v_pension
            using r2.id, p_id_proceso, p_periodo_no_salud, 2050, 863;
        end;
      
        if v_pension > 0 and v_id_crgo_bmbro is null then
          v_tarifa_pension := '0.16000';
        elsif v_pension > 0 and v_id_crgo_bmbro is not null then
          v_tarifa_pension := '0.26000';
        else
          v_tarifa_pension := '0.00000';
        end if;
      
        --COTIZACION RIESGO
        v_riesgo_t   := 0;
        v_tarifa_arl := '0.0000000';
        v_ibc_arl    := v_ibc_eps;
      
        v_ING := null; --: ingreso - (X/ )
        v_RET := null; --: retiro - (X/ )
        v_TDE := null; --: traslado desde otra EPS/ECO - (X/ )
        v_TAE := null; --: traslado a otra EPS/ECO - (X/ )
        v_TDP := null; --: traslado desde otra administradora de pensiones - (X/ )
        v_TAP := null; --: traslado a otra administradora de pensiones - (X/ )
        v_VSP := null; --: Variaci?n permanente salario - (X/ )
        v_CRR := null; --: correcciones - (X/ )
        V_VST := null; --. Variaci?n transitoria del salario - (X/ )      
      
        V_VST := null; --. Variaci?n transitoria del salario - (X/ )
      
        v_SLN := null; --: Suspensi?n temporal/ licencia no remunerada/ comisi?n de servicios - (X/ )
      
        v_IGE := null; --: Incapacidad temporal por enf.general - (X/ )
        v_LMA := null; --: licencia de maternidad/paternidad - (X/ )
        v_AVP := null; --: Aporte voluntario - (X/ )
        v_VCT := null; --: Variaci?n centos de trabajo - (X/ )
      
        begin
          select p.cdgo
            into v_cdgo_pnsion_ac
            from Df_Fondo_Pension p
           where p.id = r2.id_fondo_pension;
        exception
          when others then
            v_cdgo_pnsion_ac := null;
        end;
      
        begin
          select p.cdgo
            into v_cdgo_eps_ac
            from Df_Eps p
           where p.id = r2.id_eps;
        exception
          when others then
            v_cdgo_eps_ac := null;
        end;
      
        begin
          select p.cdgo
            into v_cja_cmpnscion
            from Df_Caja_Compensacion p
           where p.id = r2.id_caja_compensacion;
        exception
          when others then
            v_cja_cmpnscion := null;
        end;
      
        begin
          select p.cdgo into v_arl from Df_Arl p where p.id = r2.id_arl;
        exception
          when others then
            v_arl := null;
        end;
      
        V_VAC := 'X';
      
        v_dia_inc := 0;
        if v_ini_vacaciones is not null and v_fin_vacaciones is not null then
        
          select fi_parafiscales_id_seq.nextval into v_id from dual;
        
          insert into parafiscales
            (id,
             periodo_no_salud,
             periodo_salud,
             id_tercero,
             tipo_identificacion,
             numero_identificacion,
             tipo_cotizante,
             primer_apellido,
             segundo_apellido,
             primer_nombre,
             segundo_nombre,
             nombres_completo,
             divipol,
             indicador_ing,
             indicador_ret,
             indicador_tde,
             indicador_tae,
             indicador_tdp,
             indicador_tap,
             indicador_vsp,
             indicador_crr,
             indicador_vst,
             indicador_sln,
             indicador_ige,
             indicador_lma,
             indicador_vac,
             indicador_avp,
             indicador_vct,
             dias_incapacidad,
             pension_actual,
             pension_traslado,
             eps_actual,
             eps_traslado,
             caja_compensacion,
             arl,
             dias_pension,
             dias_eps,
             dias_arl,
             dias_caja,
             salario_basico,
             base_pension,
             base_eps,
             base_arl,
             base_caja,
             tarifa_pension,
             total_pension,
             solidaridad,
             subsistencia,
             tarifa_salud,
             total_salud,
             valor_upc,
             tarifa_riesgo,
             unidad,
             total_riesgo,
             tarifa_caja,
             total_caja,
             tarifa_sena,
             total_sena,
             tarifa_icbf,
             total_icbf,
             exonerado,
             fecha_ingreso,
             fecha_retiro,
             fecha_vacaciones_ini,
             fecha_vacaciones_fin,
             usurio_registra,
             codigo_empresa,
             tarifa_esap,
             total_esap,
             tarifa_men,
             total_men,
             centro_costo)
          values
            (v_id,
             p_periodo_no_salud,
             p_periodo_salud,
             trunc(r2.id),
             r2.tipo_identificacion,
             r2.identificacion,
             v_tpo_ctznte,
             r2.primer_apellido,
             r2.segundo_apellido,
             r2.primer_nombre,
             r2.segundo_nombre,
             r2.primer_apellido || ' ' || r2.segundo_apellido || ' ' ||
             r2.primer_nombre || ' ' || r2.segundo_nombre,
             '54001',
             v_ING,
             v_RET,
             v_TDE,
             v_TAE,
             v_TDP,
             v_TAP,
             v_VSP,
             v_CRR,
             v_VST,
             v_SLN,
             v_IGE,
             v_LMA,
             v_VAC,
             v_AVP,
             v_VCT,
             nvl(v_dia_inc, 0),
             v_cdgo_pnsion_ac,
             v_cdgo_pnsion_tr,
             v_cdgo_eps_ac,
             v_cdgo_eps_tr,
             v_cja_cmpnscion,
             v_arl,
             nvl(v_dia_pension, 0),
             nvl(v_dia_eps, 0),
             nvl(v_dia_arl, 0),
             nvl(v_dia_caja, 0),
             nvl(v_slrio_bsco, 0),
             redondeo_centena_superior(trunc(v_ibc_pension)),
             redondeo_centena_superior(trunc(v_ibc_eps)),
             redondeo_centena_superior(trunc(v_ibc_eps)),
             redondeo_centena_superior(trunc(v_ibc_caja)),
             v_tarifa_pension,
             redondeo_centena_superior(trunc(v_pension)),
             redondeo_centena_superior(trunc(v_solidaridad)),
             redondeo_centena_superior(trunc(v_subsistencia)),
             v_trfa_salud,
             redondeo_centena_superior(trunc(v_salud)),
             0,
             v_tarifa_arl,
             v_unidad_archivo,
             redondeo_centena_superior(trunc(v_riesgo_t)),
             v_trfa_caja,
             redondeo_centena_superior(trunc(v_comfamiliar)),
             v_tarifa_sena,
             redondeo_centena_superior(trunc(v_sena)),
             v_tarifa_icbf,
             redondeo_centena_superior(trunc(v_icbf)),
             v_exonerado,
             v_fcha_ingrso,
             v_fcha_rtro,
             v_ini_vacaciones,
             v_fin_vacaciones,
             user,
             p_cod_empresa,
             v_tarifa_esap,
             redondeo_centena_superior(trunc(v_vlor_esap)),
             v_tarifa_men,
             redondeo_centena_superior(trunc(v_vlor_men)),
             v_centro_costo);
        
          commit;
        end if;
      end if;
    
    end loop;
  
  end prc_calculo_parafiscales_vacaciones;

  procedure prc_calculo_parafiscales_incapacidad(p_id_tercero       in number,
                                                 p_dias_incapacidad in number,
                                                 p_cod_empresa      in varchar2,
                                                 p_periodo_no_salud in varchar2,
                                                 p_periodo_salud    in varchar2,
                                                 p_id_proceso       in number) is
  
    cursor c2(r_id_tercero number) is
      select t.* from FI_TERCERO t where t.id = r_id_tercero and t.estado=1;
  
    cursor c3(r_id_tercero number) is
      select nvl(t.id_cargo, null) as cargo
        from fi_tercero t
       where t.id = r_id_tercero
        and t.estado=1
         and t.id_cargo in
             (select d.id
                from DF_CARGO d
               where lower(nmbre) like '%bombero%');
  
    cursor c4(r_id_tercero number) is
      select s.fcha_incio, s.fcha_fnal
        from fi_tercero_incapacidad s
       where s.id_trcro = r_id_tercero;
  
    v_ING            varchar2(1); --: ingreso - (X/ )
    v_RET            varchar2(1); --: retiro - (X/ )
    v_TDE            varchar2(1); --: traslado desde otra EPS/ECO - (X/ )
    v_TAE            varchar2(1); --: traslado a otra EPS/ECO - (X/ )
    v_TDP            varchar2(1); --: traslado desde otra administradora de pensiones - (X/ )
    v_TAP            varchar2(1); --: traslado a otra administradora de pensiones - (X/ )
    v_VSP            varchar2(1); --: Variaci?n permanente salario - (X/ )
    v_CRR            varchar2(1); --: correcciones - (X/ )
    v_VST            varchar2(1); --. Variaci?n transitoria del salario - (X/ )
    v_SLN            varchar2(1); --: Suspensi?n temporal/ licencia no remunerada/ comisi?n de servicios - (X/ )
    v_IGE            varchar2(1); --: Incapacidad temporal por enf.general - (X/ )
    v_LMA            varchar2(1); --: licencia de maternidad/paternidad - (X/ )
    v_VAC            varchar2(1); --: Vacaciones/licienica remunerada - (X/L/ )
    v_AVP            varchar2(1); --: Aporte voluntario - (X/ )
    v_VCT            varchar2(1); --: Variaci?n centos de trabajo - (X/ )
    v_dia_inc        number(5);
    v_tarifa_pension varchar2(10);
    v_tarifa_arl     varchar2(10);
    v_tarifa_sena    varchar2(10);
    v_tarifa_icbf    varchar2(10);
  
    v_dia_eps     number(5);
    v_dia_arl     number(5);
    v_dia_caja    number(5);
    v_dia_pension number(5);
  
    v_slrio_bsco    number(12);
    v_slrio_intgral varchar2(1);
  
    v_ibc_eps       number(12);
    v_ibc_pension   number(12);
    v_ibc_arl       number(12);
    v_ibc_caja      number(12);
    v_ibc_cesantias number(12);
    v_fcha_rtro     varchar2(10);
    v_fcha_ingrso   varchar2(10);
    v_subsistencia  number(12);
    v_solidaridad   number(12);
    v_trfa_salud    varchar2(7);
    v_salud         number(12);
    v_pension       number(12);
    v_comfamiliar   number(12);
    v_riesgo_t      number(12);
    v_trfa_caja     varchar2(7);
    v_icbf          number(12);
    v_sena          number(12);
    v_tpo_ctznte    varchar2(2);
    v_riesgo        DF_RIESGO_ARL.PORCENTAJE%type;
  
    v_nmro_dias number(5);
    v_nmro_hras number(5);
  
    v_ini_incapacidad varchar2(10);
    v_fin_incapacidad varchar2(10);
    v_exonerado       varchar2(1);
    -- v_exonerado_caja  varchar2(1);
    v_id number(10);
  
    v_cdgo_pnsion_ac Df_Fondo_Pension.Cdgo%type;
    v_cdgo_pnsion_tr Df_Fondo_Pension.Cdgo%type;
    v_cdgo_eps_ac    Df_Eps.Cdgo%type;
    v_cdgo_eps_tr    Df_Eps.Cdgo%type;
    v_cja_cmpnscion  Df_Caja_Compensacion.Cdgo%type;
    v_arl            DF_RIESGO_ARL.Codigo%type;
  
    v_tpo_empleado VARCHAR2(1);
  
    v_query varchar2(1000);
  
    v_centro_costo   varchar2(2);
    v_unidad_archivo varchar2(2);
  
    v_tarifa_men varchar2(10);
    v_vlor_men   number(12);
  
    v_fcha_incio_prdo date;
    v_fcha_fin_prdo   date;
  
    v_id_crgo_bmbro number(10);
  
  begin
  
    begin
      select t.fcha_incial, t.fcha_fnal
        into v_fcha_incio_prdo, v_fcha_fin_prdo
        from df_periodos t
       where t.id in
             (select s.id
                from df_periodos s
                join df_proceso o
                  on s.id_prcso = o.id
                 and s.id_prcso = p_id_proceso
               where to_char(s.fcha_fnal, 'yyyy-mm') = p_periodo_no_salud);
    end;
  
    for r2 in c2(p_id_tercero) loop
      v_ibc_eps       := 0;
      v_ibc_pension   := 0;
      v_ibc_caja      := 0;
      v_ibc_arl       := 0;
      v_ibc_cesantias := 0;
    
      if r2.id_convencion = 1 then
        v_centro_costo := 'PC';
      elsif r2.id_convencion = 2 then
        v_centro_costo := 'JB';
      elsif r2.id_convencion = 3 then
        v_centro_costo := 'S1';
      elsif r2.id_convencion = 4 then
        v_centro_costo := 'S2';
      elsif r2.id_convencion = 5 then
        v_centro_costo := 'NU';
      elsif r2.id_convencion = 6 then
        v_centro_costo := 'SC';
      elsif r2.id_convencion = 7 then
        v_centro_costo := 'SP';
      elsif r2.id_convencion = 8 then
        v_centro_costo := 'NE';
      elsif r2.id_convencion = 9 then
        v_centro_costo := 'NC';
      else
        v_centro_costo := 'PM';
      end if;
    
      v_id_crgo_bmbro := null;
    
      for r3 in c3(r2.id) loop
      
        v_id_crgo_bmbro := r3.cargo;
      end loop;
    
      begin
        select d.id_unidad
          into v_unidad_archivo
          from df_centro_costo d
         where d.id = r2.id_centro_costo;
      exception
        when others then
          v_unidad_archivo := 0;
        
      end;
    
      v_nmro_dias := p_dias_incapacidad;
    
      if v_nmro_dias > 0 then
      
        v_tpo_empleado := R2.Id_Convencion;
      
        v_query := 'select NVL(sum(t.valor_concepto), 0) valor_concepto
          from FI_NOVEDADES t
         where t.ID_TRCRO = :r_id_tercero         
           and t.id_periodo_causado in
               (select s.id
                  from df_periodos s
                  join df_proceso o
                    on s.id_prcso = o.id
                    and s.id_prcso = :r_id_proceso
                 where to_char(s.fcha_fnal, ''yyyy-mm'') = :p_periodo)
           and t.id_concepto in (:r_concepto1, :r_concepto2)';
      
        begin
          execute immediate v_query
            into v_ibc_eps
            using r2.id, p_id_proceso, p_periodo_no_salud, 565, 181;
        end;
      
        v_ibc_pension := v_ibc_eps;
      
        --CALCULO PENSION
        v_pension := 0;
      
        begin
          execute immediate v_query
            into v_pension
            using r2.id, p_id_proceso, p_periodo_no_salud, 2030, 861;
        end;
      
        if v_pension > 0 and v_id_crgo_bmbro is null then
          v_tarifa_pension := '0.16000';
        elsif v_pension > 0 and v_id_crgo_bmbro is not null then
          v_tarifa_pension := '0.26000';
        else
          v_tarifa_pension := '0.00000';
        end if;
      
        --CALCULO SALUD
        v_salud      := 0;
        v_trfa_salud := '0.12500';
        v_exonerado  := 'N';
      
        begin
          execute immediate v_query
            into v_salud
            using r2.id, p_id_proceso, p_periodo_no_salud, 2090, 873;
        end;
      
        if v_salud = 0 then
          v_trfa_salud := '0.00000';
        end if;
      
        v_query := 'select NVL(sum(t.valor_concepto), 0) valor_concepto
        from FI_NOVEDADES t
       where t.ID_TRCRO = :r_id_tercero          
         and t.id_periodo_causado in
             (select s.id
                from df_periodos s
                join df_proceso o
                  on s.id_prcso = o.id
                  and s.id_prcso = :r_id_proceso
               where to_char(s.fcha_fnal, ''yyyy-mm'') = :p_periodo)
         and t.id_concepto = :r_concepto ';
      
        begin
          execute immediate v_query
            into v_ibc_caja
            using r2.id, p_id_proceso, p_periodo_no_salud, 565;
        end;
      
        v_slrio_bsco      := r2.salario_basico;
        v_slrio_intgral   := ' ';
        v_tpo_ctznte      := '01';
        v_ini_incapacidad := NULL;
        v_fin_incapacidad := NULL;
        v_fcha_rtro       := NULL;
        v_fcha_ingrso     := NULL;
      
        v_nmro_hras := v_nmro_dias * 8;
      
        v_dia_eps     := v_nmro_dias;
        v_dia_arl     := v_nmro_dias;
        v_dia_caja    := v_nmro_dias;
        v_dia_pension := v_nmro_dias;
      
        begin
          select case
                   when R.Porcentaje = 1.044 then
                    R.Porcentaje / 2
                   else
                    R.Porcentaje
                 end
            into v_riesgo
            from DF_RIESGO_ARL R
           where r.id = r2.id_riesgo_arl;
        exception
          when others then
            v_riesgo := 0;
          
        end;
      
        for r4 in c4(r2.id) loop
        
          if r4.fcha_incio < v_fcha_incio_prdo then
            v_ini_incapacidad := to_char(v_fcha_incio_prdo, 'yyyy-mm-dd');
          else
            v_ini_incapacidad := to_char(r4.fcha_incio, 'yyyy-mm-dd');
          end if;
        
          if r4.fcha_fnal > v_fcha_fin_prdo then
            v_fin_incapacidad := to_char(v_fcha_fin_prdo, 'yyyy-mm-dd');
          else
            v_fin_incapacidad := to_char(r4.fcha_fnal, 'yyyy-mm-dd');
          end if;
        
        end loop;
      
        /*CALCULOS PARAFISCALES*/
      
        --SUBSISTENCIA     
      
        v_subsistencia := 0;
      
        begin
          execute immediate v_query
            into v_subsistencia
            using r2.id, p_id_proceso, p_periodo_no_salud, 439;
        end;
      
        --SOLIDARIDAD             
      
        v_solidaridad := 0;
      
        begin
          execute immediate v_query
            into v_solidaridad
            using r2.id, p_id_proceso, p_periodo_no_salud, 447;
        end;
      
        --ICBF
        v_icbf        := 0;
        v_tarifa_icbf := '0.00000';
      
        /*begin
          execute immediate v_query
            into v_icbf
            using r2.id, p_id_proceso, p_periodo_no_salud, 999;
        end;*/
      
        --SENA
        v_sena        := 0;
        v_tarifa_sena := '0.00000';
      
        /*begin
          execute immediate v_query
            into v_sena
            using r2.id, p_id_proceso, p_periodo_no_salud, 998;
        end;
        
        */
      
        --MEN      
        v_tarifa_men := '0.00000';
        v_vlor_men   := 0;
      
        begin
          execute immediate v_query
            into v_vlor_men
            using r2.id, p_id_proceso, p_periodo_no_salud, 858;
        end;
      
        if v_vlor_men > 0 then
          v_tarifa_men := '0.01000';
        end if;
      
        --CAJA COMPENSACION
        v_comfamiliar := 0;
        v_trfa_caja   := '0.00000';
      
        /*begin
          execute immediate v_query
            into v_comfamiliar
            using r2.id, p_id_proceso, p_periodo_no_salud, 997;
        end;
        */
      
        --COTIZACION RIESGO
        v_riesgo_t := 0;
        v_riesgo   := 0;
      
        --v_exonerado_caja := 'N';
      
        /*IF p_valor_caja_total <= 10 * v_slrio_mnmo then
          v_exonerado_caja := 'S';
        END IF;*/
      
        v_ING := null; --: ingreso - (X/ )
        v_RET := null; --: retiro - (X/ )
        v_TDE := null; --: traslado desde otra EPS/ECO - (X/ )
        v_TAE := null; --: traslado a otra EPS/ECO - (X/ )
        v_TDP := null; --: traslado desde otra administradora de pensiones - (X/ )
        v_TAP := null; --: traslado a otra administradora de pensiones - (X/ )
        v_VSP := null; --: Variaci?n permanente salario - (X/ )
        v_CRR := null; --: correcciones - (X/ )
        V_VST := null; --. Variaci?n transitoria del salario - (X/ )
        v_VAC := null; --: Vacaciones/licienica remunerada - (X/L/ )
        V_SLN := null; --: Suspensi?n temporal/ licencia no remunerada/ comisi?n de servicios - (X/ )
        v_IGE := 'X'; --: Incapacidad temporal por enf.general - (X/ )
        v_LMA := null; --: licencia de maternidad/paternidad - (X/ )
        v_AVP := null; --: Aporte voluntario - (X/ )
        v_VCT := null; --: Variaci?n centos de trabajo - (X/ )
      
        begin
          select p.cdgo
            into v_cdgo_pnsion_ac
            from Df_Fondo_Pension p
           where p.id = r2.id_fondo_pension;
        exception
          when others then
            v_cdgo_pnsion_ac := null;
        end;
      
        begin
          select p.cdgo
            into v_cdgo_eps_ac
            from Df_Eps p
           where p.id = r2.id_eps;
        exception
          when others then
            v_cdgo_eps_ac := null;
        end;
      
        begin
          select p.cdgo
            into v_cja_cmpnscion
            from Df_Caja_Compensacion p
           where p.id = r2.id_caja_compensacion;
        exception
          when others then
            v_cja_cmpnscion := null;
        end;
      
        begin
          select p.cdgo into v_arl from Df_Arl p where p.id = r2.id_arl;
        exception
          when others then
            v_arl := null;
        end;
      
        v_dia_inc := v_nmro_dias;
      
        v_tarifa_arl := '0.0000000';
      
        v_ibc_arl := v_ibc_eps;
      
        select fi_parafiscales_id_seq.nextval into v_id from dual;
      
        insert into parafiscales
          (id,
           periodo_no_salud,
           periodo_salud,
           id_tercero,
           tipo_identificacion,
           numero_identificacion,
           tipo_cotizante,
           primer_apellido,
           segundo_apellido,
           primer_nombre,
           segundo_nombre,
           nombres_completo,
           divipol,
           indicador_ing,
           indicador_ret,
           indicador_tde,
           indicador_tae,
           indicador_tdp,
           indicador_tap,
           indicador_vsp,
           indicador_crr,
           indicador_vst,
           indicador_sln,
           indicador_ige,
           indicador_lma,
           indicador_vac,
           indicador_avp,
           indicador_vct,
           dias_incapacidad,
           pension_actual,
           pension_traslado,
           eps_actual,
           eps_traslado,
           caja_compensacion,
           arl,
           dias_pension,
           dias_eps,
           dias_arl,
           dias_caja,
           salario_basico,
           base_pension,
           base_eps,
           base_arl,
           base_caja,
           tarifa_pension,
           total_pension,
           solidaridad,
           subsistencia,
           tarifa_salud,
           total_salud,
           valor_upc,
           tarifa_riesgo,
           unidad,
           total_riesgo,
           tarifa_caja,
           total_caja,
           tarifa_sena,
           total_sena,
           tarifa_icbf,
           total_icbf,
           exonerado,
           fecha_ingreso,
           fecha_retiro,
           fecha_vacaciones_ini,
           fecha_vacaciones_fin,
           usurio_registra,
           codigo_empresa,
           fecha_incapacidad_ini,
           fecha_incapacidad_fin,
           tarifa_esap,
           total_esap,
           tarifa_men,
           total_men,
           centro_costo)
        values
          (v_id,
           p_periodo_no_salud,
           p_periodo_salud,
           r2.id,
           r2.tipo_identificacion,
           r2.identificacion,
           v_tpo_ctznte,
           r2.primer_apellido,
           r2.segundo_apellido,
           r2.primer_nombre,
           r2.segundo_nombre,
           r2.primer_apellido || ' ' || r2.segundo_apellido || ' ' ||
           r2.primer_nombre || ' ' || r2.segundo_nombre,
           '54001',
           v_ING,
           v_RET,
           v_TDE,
           v_TAE,
           v_TDP,
           v_TAP,
           v_VSP,
           v_CRR,
           v_VST,
           v_SLN,
           v_IGE,
           v_LMA,
           v_VAC,
           v_AVP,
           v_VCT,
           nvl(v_dia_inc, 0),
           v_cdgo_pnsion_ac,
           v_cdgo_pnsion_tr,
           v_cdgo_eps_ac,
           v_cdgo_eps_tr,
           v_cja_cmpnscion,
           v_arl,
           nvl(v_dia_pension, 0),
           nvl(v_dia_eps, 0),
           nvl(v_dia_arl, 0),
           nvl(v_dia_caja, 0),
           nvl(v_slrio_bsco, 0),
           nvl(v_ibc_pension, 0),
           nvl(v_ibc_eps, 0),
           nvl(v_ibc_arl, 0),
           nvl(v_ibc_caja, 0),
           v_tarifa_pension,
           redondeo_centena_superior(trunc(v_pension)),
           redondeo_centena_superior(trunc(v_solidaridad)),
           redondeo_centena_superior(trunc(v_subsistencia)),
           v_trfa_salud,
           redondeo_centena_superior(trunc(v_salud)),
           0,
           v_tarifa_arl,
           v_unidad_archivo,
           redondeo_centena_superior(trunc(v_riesgo_t)),
           v_trfa_caja,
           redondeo_centena_superior(trunc(v_comfamiliar)),
           v_tarifa_sena,
           redondeo_centena_superior(trunc(v_sena)),
           v_tarifa_icbf,
           redondeo_centena_superior(trunc(v_icbf)),
           v_exonerado,
           v_fcha_ingrso,
           v_fcha_rtro,
           null,
           null,
           user,
           p_cod_empresa,
           v_ini_incapacidad,
           v_fin_incapacidad,
           '0.00000',
           0,
           v_tarifa_men,
           redondeo_centena_superior(trunc(v_vlor_men)),
           v_centro_costo);
      
        commit;
      
      end if;
    
    end loop;
  
  end prc_calculo_parafiscales_incapacidad;

  procedure prc_calculo_parafiscales_padres(p_cod_empresa      in varchar2,
                                            p_periodo_no_salud in varchar2,
                                            p_periodo_salud    in varchar2) is
  
    cursor c2 is
    ---Papas beneficiarios
      select T.*, Tercero.Identificacion idenEmpleado
        from Fi_Tercero_Benificiarios t
        join Fi_Tercero Tercero
          on t.id_trcro = Tercero.Id
       where t.estdo = 1;
  
    v_ING     varchar2(1); --: ingreso - (X/ )
    v_RET     varchar2(1); --: retiro - (X/ )
    v_TDE     varchar2(1); --: traslado desde otra EPS/ECO - (X/ )
    v_TAE     varchar2(1); --: traslado a otra EPS/ECO - (X/ )
    v_TDP     varchar2(1); --: traslado desde otra administradora de pensiones - (X/ )
    v_TAP     varchar2(1); --: traslado a otra administradora de pensiones - (X/ )
    v_VSP     varchar2(1); --: Variaci?n permanente salario - (X/ )
    v_CRR     varchar2(1); --: correcciones - (X/ )
    v_VST     varchar2(1); --. Variaci?n transitoria del salario - (X/ )
    v_SLN     varchar2(1); --: Suspensi?n temporal/ licencia no remunerada/ comisi?n de servicios - (X/ )
    v_IGE     varchar2(1); --: Incapacidad temporal por enf.general - (X/ )
    v_LMA     varchar2(1); --: licencia de maternidad/paternidad - (X/ )
    v_VAC     varchar2(1); --: Vacaciones/licienica remunerada - (X/L/ )
    v_AVP     varchar2(1); --: Aporte voluntario - (X/ )
    v_VCT     varchar2(1); --: Variaci?n centos de trabajo - (X/ )
    v_dia_inc number;
  
    v_dia_eps     number;
    v_dia_arl     number;
    v_dia_caja    number;
    v_dia_pension number;
  
    v_slrio_bsco    number;
    v_slrio_intgral varchar2(1);
  
    v_ibc_eps     number;
    v_ibc_pension number;
    v_ibc_arl     number;
    v_ibc_caja    number;
    v_fcha_rtro   varchar2(10);
    v_fcha_ingrso varchar2(10);
    v_id          number;
  
    v_cdgo_pnsion_ac Df_Fondo_Pension.Cdgo%type;
    v_cdgo_pnsion_tr Df_Fondo_Pension.Cdgo%type;
    v_cdgo_eps_ac    Df_Eps.Cdgo%type;
    v_cdgo_eps_tr    Df_Eps.Cdgo%type;
    v_cja_cmpnscion  Df_Caja_Compensacion.Cdgo%type;
    v_arl            DF_RIESGO_ARL.Codigo%type;
  
  begin
  
    v_dia_eps := 30;
  
    v_dia_arl     := 00;
    v_dia_caja    := 00;
    v_dia_pension := 00;
  
    for r2 in c2 loop
    
      v_slrio_bsco    := 0;
      v_slrio_intgral := ' ';
      v_ibc_arl       := 0;
      v_ibc_pension   := 0;
      v_ibc_eps       := 0;
      v_ibc_caja      := 0;
    
      v_fcha_rtro   := NULL;
      v_fcha_ingrso := NULL;
    
      v_dia_inc := 0;
    
      v_cdgo_eps_tr    := null;
      v_cdgo_pnsion_tr := null;
    
      v_cdgo_pnsion_ac := null;
      v_cdgo_eps_ac    := r2.administradora;
      v_cja_cmpnscion  := null;
      v_arl            := null;
    
      v_ING := null; --: ingreso - (X/ )
      v_RET := null; --: retiro - (X/ )
      v_TDE := null; --: traslado desde otra EPS/ECO - (X/ )
      v_TAE := null; --: traslado a otra EPS/ECO - (X/ )
      v_TDP := null; --: traslado desde otra administradora de pensiones - (X/ )
      v_TAP := null; --: traslado a otra administradora de pensiones - (X/ )
      v_VSP := null; --: Variaci?n permanente salario - (X/ )
      v_CRR := null; --: correcciones - (X/ )
      v_VST := null; --. Variaci?n transitoria del salario - (X/ )
      v_SLN := null; --: Suspensi?n temporal/ licencia no remunerada/ comisi?n de servicios - (X/ )
      v_IGE := null; --: Incapacidad temporal por enf.general - (X/ )
      v_LMA := null; --: licencia de maternidad/paternidad - (X/ )
      v_VAC := null; --: Vacaciones/licienica remunerada - (X/L/ )
      v_AVP := null; --: Aporte voluntario - (X/ )
      v_VCT := null; --: Variaci?n centos de trabajo - (X/ )
    
      select fi_parafiscales_id_seq.nextval into v_id from dual;
    
      insert into parafiscales
        (id,
         periodo_no_salud,
         periodo_salud,
         id_tercero,
         tipo_identificacion,
         numero_identificacion,
         tipo_cotizante,
         primer_apellido,
         segundo_apellido,
         primer_nombre,
         segundo_nombre,
         nombres_completo,
         divipol,
         indicador_ing,
         indicador_ret,
         indicador_tde,
         indicador_tae,
         indicador_tdp,
         indicador_tap,
         indicador_vsp,
         indicador_crr,
         indicador_vst,
         indicador_sln,
         indicador_ige,
         indicador_lma,
         indicador_vac,
         indicador_avp,
         indicador_vct,
         dias_incapacidad,
         pension_actual,
         pension_traslado,
         eps_actual,
         eps_traslado,
         caja_compensacion,
         arl,
         dias_pension,
         dias_eps,
         dias_arl,
         dias_caja,
         salario_basico,
         base_pension,
         base_eps,
         base_arl,
         base_caja,
         tarifa_pension,
         total_pension,
         solidaridad,
         subsistencia,
         tarifa_salud,
         total_salud,
         valor_upc,
         tarifa_riesgo,
         unidad,
         total_riesgo,
         tarifa_caja,
         total_caja,
         tarifa_sena,
         total_sena,
         tarifa_icbf,
         total_icbf,
         exonerado,
         fecha_ingreso,
         fecha_retiro,
         fecha_vacaciones_ini,
         fecha_vacaciones_fin,
         COTIZANTE_PRINCIPAL,
         usurio_registra,
         codigo_empresa)
      values
        (v_id,
         p_periodo_no_salud,
         p_periodo_salud,
         r2.id_trcro, --r2.id,
         r2.tpo_dcmento,
         r2.idntfcacion_bnfcrio,
         r2.tpo_ctzante,
         r2.prmer_apllido,
         r2.sgndo_apllido,
         r2.prmer_nmbre,
         r2.sgndo_nmbre,
         r2.prmer_apllido || ' ' || r2.sgndo_apllido || ' ' ||
         r2.prmer_nmbre || ' ' || r2.sgndo_nmbre,
         lpad(r2.departamento, '2', '0') || '001',
         v_ING,
         v_RET,
         v_TDE,
         v_TAE,
         v_TDP,
         v_TAP,
         v_VSP,
         v_CRR,
         v_VST,
         v_SLN,
         v_IGE,
         v_LMA,
         v_VAC,
         v_AVP,
         v_VCT,
         nvl(v_dia_inc, 0),
         v_cdgo_pnsion_ac,
         v_cdgo_pnsion_tr,
         v_cdgo_eps_ac,
         v_cdgo_eps_tr,
         v_cja_cmpnscion,
         v_arl,
         nvl(v_dia_pension, 0),
         nvl(v_dia_eps, 0),
         nvl(v_dia_arl, 0),
         nvl(v_dia_caja, 0),
         nvl(v_slrio_bsco, 0),
         nvl(v_ibc_pension, 0),
         nvl(v_ibc_eps, 0),
         nvl(v_ibc_arl, 0),
         nvl(v_ibc_caja, 0),
         '0.00000',
         0,
         0,
         0,
         '0.00000',
         0,
         r2.valor,
         to_char(0, '0.9999999'),
         0,
         0,
         '0.00000',
         0,
         '0.00000',
         0,
         '0.00000', --tarifa icbf
         0, --v_icbf,
         'N',
         v_fcha_ingrso,
         v_fcha_rtro,
         null,
         null,
         r2.idenempleado,
         user,
         p_cod_empresa);
    
      commit;
    
    end loop;
  
  end prc_calculo_parafiscales_padres;

  procedure prc_generacion_plano_parafiscales( --p_fcha_pago        date,
                                              p_periodo_no_salud in varchar2,
                                              p_periodo_salud    in varchar2,
                                              p_centro_costo     in varchar2,
                                              p_nombre_archivo   in varchar2) is
  
    cursor c0 is
      select count(*) cantidad
        from parafiscales p
       where p.periodo_no_salud = p_periodo_no_salud
         and p.periodo_salud = p_periodo_salud
            -- and p.id_tercero in (1145, 1077, 1163,1058,1146)
         and p.cotizante_principal is null
         and p.indicador_vac is null
         and p.indicador_ige is null
         and p.centro_costo = p_centro_costo;
  
    cursor c1 is
      select sum(p.base_caja) valor
        from parafiscales p
       where p.periodo_no_salud = p_periodo_no_salud
         and p.periodo_salud = p_periodo_salud
         and p.centro_costo = p_centro_costo;
    --   and p.id_tercero in (1145, 1077, 1163,1058,1146);
  
    cursor c2 is
      select *
        from parafiscales p
       where p.periodo_no_salud = p_periodo_no_salud
         and p.periodo_salud = p_periodo_salud
         and p.centro_costo = p_centro_costo
      -- and p.id_tercero in (1145, 1077, 1163,1058,1146)
       order by p.id;
  
    cursor c4 is
      select sum(p.total_riesgo) valor
        from parafiscales p
       where p.periodo_no_salud = p_periodo_no_salud
         and p.periodo_salud = p_periodo_salud
         and p.centro_costo = p_centro_costo;
  
    cursor c5 is
      select COUNT(*) cantidad_arl
        from parafiscales p
       where p.periodo_no_salud = p_periodo_no_salud
         and p.periodo_salud = p_periodo_salud
         and p.centro_costo = p_centro_costo
         and p.total_riesgo > 0;
  
    v_cantidad         number;
    v_valor_nomina     number;
    v_rgstro           number;
    v_cdna             varchar2(4000);
    v_nmro_hras        number;
    v_clse_riesgo      varchar2(1);
    v_salario_integral varchar2(1);
    v_actividad        varchar2(15);
    v_unidad           varchar2(3);
    v_numero           varchar2(20);
    v_nombre           varchar2(200);
    v_arl              varchar2(10);
    v_vlor_arl         number(16, 2);
    v_cntdad_arl       number;
  
  begin
  
    v_cantidad         := 0;
    v_valor_nomina     := 0;
    v_salario_integral := ' ';
    v_actividad        := null;
    v_arl              := null;
  
    for r0 in c0 loop
      v_cantidad := r0.cantidad;
    end loop;
  
    for r1 in c1 loop
      v_valor_nomina := r1.valor;
    end loop;
  
   
    if p_centro_costo = 'PC' then
      v_numero := '001';
      v_nombre := 'PLANTA CENTRAL';
    elsif p_centro_costo = 'JB' then
      v_numero := '002';
      v_nombre := 'JUBILADOS';
    elsif p_centro_costo = 'S1' then
      v_numero := '003';
      v_nombre := 'SALUD 1';
    elsif p_centro_costo = 'S2' then
      v_numero := '004';
      v_nombre := 'SALUD 2';
    elsif p_centro_costo = 'SP' then
      v_numero := '007';
      v_nombre := 'NOMINA SUPERNUMERARIOS';
    end if;
  
  
    sitpr002('01' || --01
             '1' || '0001' ||
             rpad('MUNICIPIO DE SAN JOSE DE CUCUTA', 200, ' ') || --02-03-04
             'NI' || rpad('890501434', 16, ' ') || '2' || --05-06-07
             'E' || --08
             rpad(' ', 10, ' ') || --09
             rpad(' ', 10, ' ') || --10
             'S' || --11
             rpad(v_numero, 10, ' ') || --12
             rpad(v_nombre, 40, ' ') || --13
             rpad('14-23', 6, ' ') || --14
             rpad(p_periodo_no_salud, 7, ' ') || --15
             rpad(p_periodo_salud, 7, ' ') || --16
             rpad(' ', 10, ' ') || --17
             rpad(' ', 10, ' ') || --TO_CHAR(p_fcha_pago, 'yyyy-mm-dd') || --18
             lpad(v_cantidad, 5, '0') || --19
             lpad(v_valor_nomina, 12, '0') || --20
             '01' || --21
             '83' --22
            ,
             p_nombre_archivo);
  
    v_rgstro := 1;
  
    for r2 in c2 loop
    
      if v_arl is null then
        v_arl := r2.arl;
      end if;
    
      v_nmro_hras        := r2.dias_pension * 8;
      v_salario_integral := ' ';
    
      begin
        select t.id_riesgo_arl
          into v_clse_riesgo
          from fi_tercero t
         where t.id = r2.id_tercero
         and t.estado = 1;
      exception
        when others then
          v_clse_riesgo := ' ';
      end;
    
      if r2.tipo_cotizante in ('13', '40') then
        v_clse_riesgo := ' ';
      end if;
    
      if r2.tipo_cotizante = '01' then
        v_salario_integral := 'F';
      end if;
    
      begin
        select d.id_unidad
          into v_unidad
          from fi_tercero d
         where d.id = r2.id_tercero  and d.estado=1;
      exception
        when others then
          v_unidad := null;
      end;
    
      if v_unidad = 1 then
        v_actividad := '1841201';
      else
        v_actividad := '1841201';
      end if;
    
      
      v_cdna := '02'; -- 01
      
      v_cdna := v_cdna || lpad(v_rgstro, 5, 0); -- 02
      v_cdna := v_cdna || r2.tipo_identificacion; -- 03
      v_cdna := v_cdna || rpad(r2.numero_identificacion, 16, ' '); -- 04
      v_cdna := v_cdna || r2.tipo_cotizante || '00'; -- 05 06
      v_cdna := v_cdna || '  '; -- 07 08
      v_cdna := v_cdna || r2.divipol; -- 09 10
      v_cdna := v_cdna || rpad(nvl(quitar_caracteres_especiales(r2.primer_apellido),
                                   ' '),
                               20,
                               ' '); -- 11
      v_cdna := v_cdna || rpad(nvl(quitar_caracteres_especiales(r2.segundo_apellido),
                                   ' '),
                               30,
                               ' '); -- 12
      v_cdna := v_cdna || rpad(nvl(quitar_caracteres_especiales(r2.primer_nombre),
                                   ' '),
                               20,
                               ' '); -- 13
      v_cdna := v_cdna || rpad(nvl(quitar_caracteres_especiales(r2.segundo_nombre),
                                   ' '),
                               30,
                               ' '); -- 14
      v_cdna := v_cdna || nvl(r2.indicador_ing, ' '); -- 15 :ING
      v_cdna := v_cdna || nvl(r2.indicador_ret, ' '); -- 16 :RET
      v_cdna := v_cdna || nvl(r2.indicador_tde, ' '); -- 17 :TDE
      v_cdna := v_cdna || nvl(r2.indicador_tae, ' '); -- 18: TAE
      v_cdna := v_cdna || nvl(r2.indicador_tdp, ' '); -- 19: TDP
      v_cdna := v_cdna || nvl(r2.indicador_tap, ' '); -- 20: TAP
      v_cdna := v_cdna || nvl(r2.indicador_vsp, ' '); -- 21: VSP
      v_cdna := v_cdna || nvl(r2.indicador_crr, ' '); -- 22: CRR
      v_cdna := v_cdna || nvl(r2.indicador_vst, ' '); -- 23: VST
      v_cdna := v_cdna || nvl(r2.indicador_sln, ' '); -- 24: SLN
      v_cdna := v_cdna || nvl(r2.indicador_ige, ' '); -- 25: IGE
      v_cdna := v_cdna || nvl(r2.indicador_lma, ' '); -- 26: LMA
      v_cdna := v_cdna || nvl(r2.indicador_vac, ' '); -- 27: VAC
      v_cdna := v_cdna || nvl(r2.indicador_avp, ' '); -- 28: AVP
      v_cdna := v_cdna || nvl(r2.indicador_vct, ' '); -- 29: VCT
      v_cdna := v_cdna || lpad(r2.dias_incapacidad, 2, 0); -- 30: dias incapacidad
      v_cdna := v_cdna || rpad(nvl(r2.pension_actual, ' '), 6, ' '); -- 31: pension actual
      v_cdna := v_cdna || rpad(nvl(r2.pension_traslado, ' '), 6, ' '); -- 32: pension traslado
      v_cdna := v_cdna || rpad(nvl(r2.eps_actual, ' '), 6, ' '); -- 33: eps actual
      v_cdna := v_cdna || rpad(nvl(r2.eps_traslado, ' '), 6, ' '); -- 34: eps traslado
      v_cdna := v_cdna || rpad(nvl(r2.caja_compensacion, 'SINCCF'), 6, ' '); -- 35: caja compensacion
      v_cdna := v_cdna || lpad(nvl(r2.dias_pension, 0), 2, 0); -- 36: dias pension
      --v_cdna := v_cdna || lpad('30', 2, 0); 
      v_cdna := v_cdna || lpad(nvl(r2.dias_eps, 0), 2, 0); -- 37: dias eps
      --v_cdna := v_cdna || lpad('30', 2, 0);
      v_cdna := v_cdna || lpad(nvl(r2.dias_arl, 0), 2, 0); -- 38: dias arl
      --v_cdna := v_cdna || lpad('30', 2, 0);
      v_cdna := v_cdna || lpad(nvl(r2.dias_caja, 0), 2, 0); -- 39: dias caja compensacion
      --v_cdna := v_cdna || lpad('30', 2, 0);
      v_cdna := v_cdna || lpad(nvl(r2.salario_basico, 0), 9, 0); -- 40: salario basico
      v_cdna := v_cdna || v_salario_integral; -- 41: salario integral
      v_cdna := v_cdna || lpad(nvl(r2.base_pension, 0), 9, 0); -- 42: ibc pension
      v_cdna := v_cdna || lpad(nvl(r2.base_eps, 0), 9, 0); -- 43: ibc salud
      v_cdna := v_cdna || lpad(nvl(r2.base_arl, 0), 9, 0); -- 44: ibc arl
      v_cdna := v_cdna || lpad(nvl(r2.base_caja, 0), 9, 0); -- 45: ibc caja
      v_cdna := v_cdna || r2.tarifa_pension; -- 46: tarifa aporte pension
      v_cdna := v_cdna || lpad(r2.total_pension, 9, 0); -- 47: cotizacion pension
      v_cdna := v_cdna || lpad('0', 9, 0); -- 48: pension voluntaria afiliado
      v_cdna := v_cdna || lpad('0', 9, 0); -- 49: pension voluntaria aportante
      v_cdna := v_cdna || lpad('0', 9, 0); -- r2.total_pension 50: total cotizacion pension
      v_cdna := v_cdna || lpad(r2.solidaridad, 9, 0); -- 51 fondo solidaridad
      v_cdna := v_cdna || lpad(r2.subsistencia, 9, 0); -- 52 fondo subsistencia
      v_cdna := v_cdna || lpad('0', 9, 0); -- 53 valor no retenido
      v_cdna := v_cdna || r2.tarifa_salud; -- 54 tarifa eps
      v_cdna := v_cdna || lpad(r2.total_salud, 9, 0); -- 55 cotizacion salud
      v_cdna := v_cdna || lpad(r2.valor_upc, 9, 0); -- 56 valor upc
      v_cdna := v_cdna || lpad(' ', 15, ' '); -- 57 numero autorizacion incapacidad
      v_cdna := v_cdna || lpad('0', 9, 0); -- 58 valor incapacidad
      v_cdna := v_cdna || lpad(' ', 15, ' '); -- 59 numero autorizacion maternidad
      v_cdna := v_cdna || lpad('0', 9, 0); -- 60 valor maternidad
      v_cdna := v_cdna || ltrim(r2.tarifa_riesgo); -- 61 tarifa riesgo
      v_cdna := v_cdna || lpad(r2.unidad, 9, 0); -- 62 centro de trabajo ct
      v_cdna := v_cdna || lpad(r2.total_riesgo, 9, 0); -- 63 cotizacion riesgo
      v_cdna := v_cdna || r2.tarifa_caja; -- 64 tarifa caja compesacion
      v_cdna := v_cdna || lpad(r2.total_caja, 9, 0); -- 65 aporte caja
      v_cdna := v_cdna || r2.tarifa_sena; -- 66 tarifa sena
      v_cdna := v_cdna || lpad(r2.total_sena, 9, 0); -- 67 valor sena
      v_cdna := v_cdna || r2.tarifa_icbf; -- 68 tarifa icbf
      v_cdna := v_cdna || lpad(r2.total_icbf, 9, 0); -- 69 valor icbf
      v_cdna := v_cdna || r2.Tarifa_Esap; -- 70 tarifa esap
      v_cdna := v_cdna || lpad(r2.total_esap, 9, 0); -- 71 valor esap
      v_cdna := v_cdna || r2.tarifa_men; -- 72 tarifa men
      v_cdna := v_cdna || lpad(r2.total_men, 9, 0); -- 73 valor men
      if r2.cotizante_principal is null then
        v_cdna := v_cdna || '  '; -- 74 tipo documento cotizante principal
      else
        v_cdna := v_cdna || 'CC'; -- 74 tipo documento cotizante principal
      end if;
      v_cdna := v_cdna || lpad(nvl(r2.cotizante_principal, ' '), 16, ' '); -- 75 documento cotizante principal
      v_cdna := v_cdna || r2.exonerado; -- 76 exonerado de pago aportes salud, sena, icbf
      v_cdna := v_cdna || rpad(nvl(r2.arl, ' '), 6, ' '); -- 77 arl
      v_cdna := v_cdna || v_clse_riesgo; -- 78 clase de riesgo
      v_cdna := v_cdna || ' '; -- 79 indicador tarifa especial pensiones
      v_cdna := v_cdna || nvl(r2.fecha_ingreso, '          '); -- 80 fecha de ingreso
      v_cdna := v_cdna || nvl(r2.fecha_retiro, '          '); -- 81 fecha de retiro
      v_cdna := v_cdna || '          '; -- 82 fecha inicio vsp
      v_cdna := v_cdna || '          '; -- 83 fecha inicio sln
      v_cdna := v_cdna || '          '; -- 84 fecha fin sln
      v_cdna := v_cdna || nvl(r2.fecha_incapacidad_ini, '          '); -- 85 fecha inicio ige
      v_cdna := v_cdna || nvl(r2.fecha_incapacidad_fin, '          '); -- -- 86 fecha fin ige
    
      v_cdna := v_cdna || '          '; -- 87 fecha inicio lma
      v_cdna := v_cdna || '          '; -- 88 fecha fin lma
      v_cdna := v_cdna || nvl(r2.fecha_vacaciones_ini, '          '); -- 89 fecha inicio vac
      v_cdna := v_cdna || nvl(r2.fecha_vacaciones_fin, '          '); -- 90 fecha fin vac
      v_cdna := v_cdna || '          '; -- 91 fecha inicio vct
      v_cdna := v_cdna || '          '; -- 92 fecha fin vct
      v_cdna := v_cdna || '          '; -- 93 fecha inicio irl
      v_cdna := v_cdna || '          '; -- 94 fecha fin irl
      v_cdna := v_cdna || lpad(nvl(r2.base_eps, 0), 9, 0); -- 95 ibc otros parafiscales diferentes ccf 
    
      if r2.fecha_vacaciones_ini is not null and
         r2.fecha_vacaciones_fin is not null then
        v_cdna := v_cdna || lpad(nvl(0, 0), 3, 0); -- 96 numero de horas laboradas
      else
        v_cdna := v_cdna || lpad(nvl(v_nmro_hras, 0), 3, 0); -- 96 numero de horas laboradas
      end if;
    
      v_cdna := v_cdna || '          '; -- 97 Fecha radicacion en el exterior
      v_cdna := v_cdna || v_actividad; --actividad

      sitpr002(v_cdna, p_nombre_archivo);
    
      v_rgstro := v_rgstro + 1;
    
    end loop;
  
    v_vlor_arl := 0;
  
    for r4 in c4 loop
      v_vlor_arl := r4.valor;
    end loop;
  
    v_cntdad_arl := 0;
  
    for r5 in c5 loop
      v_cntdad_arl := r5.cantidad_arl;
    end loop;
  
    sitpr002('05' || --01 Tipo de registro.
             '00001' || --2 secuencia
             rpad(v_arl, 6, ' ') || --3 codigo arl
             rpad('860002400', 16, ' ') || '0' || --4 y5 nit y dv arl
             lpad(v_vlor_arl, 13, 0) || --6 VALOR TOTAL RIESGO
             rpad(' ', 15, ' ') || --7 NUMERO DE LA AUTOIZACION DE PAGO INCAPACIDAD
             rpad('0', 13, '0') || --8 valor total de las incapacidades pagas
             rpad('0', 13, '0') || --9 valores pagados a otros sistemas
             lpad(v_vlor_arl, 13, 0) || --10 igual al campo 6-7-8
             rpad('0', 4, '0') || --11 numero dias mora liquidados
             rpad('0', 11, '0') || --12 numero dias mora liquidados
             lpad(v_vlor_arl, 13, 0) || --13 subtotal aportes cotizacion
             rpad('0', 10, ' ') || --14 numero formulario unico
             rpad('0', 11, '0') || --15 saldo a favor periodo anterior
             lpad(v_vlor_arl, 13, 0) || --16 total a pagar arl
             rpad('0', 11, '0') || --17 fondo de riesgos laborales
             lpad(v_cntdad_arl, 8, '0'),
             p_nombre_archivo);
  
  end;

  procedure prc_generacion_plano_parafiscales_pe( --p_fcha_pago        date,
                                                 p_periodo_no_salud in varchar2,
                                                 p_periodo_salud    in varchar2,
                                                 p_centro_costo     in varchar2,
                                                 p_nombre_archivo   in varchar2) is
  
    cursor c0 is
      select count(*) cantidad
        from parafiscales p
       where p.periodo_no_salud = p_periodo_no_salud
         and p.periodo_salud = p_periodo_salud
         and p.centro_costo = p_centro_costo;
  
    cursor c1 is
      select sum(p.Base_Eps) valor
        from parafiscales p
       where p.periodo_no_salud = p_periodo_no_salud
         and p.periodo_salud = p_periodo_salud
         and p.centro_costo = p_centro_costo;
    --   and p.id_tercero in (1145, 1077, 1163,1058,1146);
  
    cursor c2 is
      select p.*, t.pensionado,t.id_sustituto
        from parafiscales p
        join fi_tercero t
          on t.id = p.id_tercero
       where p.periodo_no_salud = p_periodo_no_salud
         and p.periodo_salud = p_periodo_salud
         and p.centro_costo = p_centro_costo
         and t.estado = 1
      -- and p.id_tercero in (1145, 1077, 1163,1058,1146)
       order by p.id;
  
    cursor c3(r_id number) is
      select t.tipo_identificacion,
             t.identificacion,
             t.primer_apellido,
             t.segundo_apellido,
             t.primer_nombre,
             t.segundo_nombre
        from fi_tercero_sustituto s
        join fi_tercero t
          on t.id = s.id_trcero
       where s.id_trcero_sustto = r_id  and t.estado=1;
  
    v_cantidad         number;
    v_valor_nomina     number;
    v_rgstro           number;
    v_cdna             varchar2(4000);
    v_nmro_hras        number;
    v_salario_integral varchar2(1);
    v_actividad        varchar2(15);
    v_unidad           varchar2(3);
    v_numero           number;
    v_nombre           varchar2(200);
  
    v_prmer_aplldo_csnte   varchar2(50);
    v_sgndo_aplldo_csnte   varchar2(50);
    v_prmer_nmbre_csnte    varchar2(50);
    v_sgndo_nmbre_csnte    varchar2(50);
    v_tpo_idntfccion_csnte varchar2(2);
    v_idntfccion_csnte     varchar2(20);
    v_tarifa_salud         varchar2(7);
    v_total_salud number;
    v_parte1 varchar2(2000);
    v_parte2 Varchar2(2000);
    v_tarifa_pension varchar2(7);
  begin
  
    v_cantidad         := 0;
    v_valor_nomina     := 0;
    v_salario_integral := ' ';
  
    for r0 in c0 loop
      v_cantidad := r0.cantidad;
    end loop;
  
    for r1 in c1 loop
      v_valor_nomina := r1.valor;
    end loop;
  
    if p_centro_costo = 'JB' then
      v_numero := 2;
      v_nombre := 'JUBILADOS';
    end if;
  
    sitpr002('01' || --01
             '00001' ||
             rpad('ALCALDIA DE CUCUTA', 150, ' ') || --02-03-04
             'NI' || rpad('890501434', 16, ' ') || '2S' || --05-06-07
             rpad(v_numero, 10, ' ') || --08
             rpad(v_nombre, 40, ' ') || --09
             rpad(p_periodo_no_salud, 7, ' ') || --15
             rpad(p_periodo_salud, 7, ' ') || --16
             rpad('0', 10, '0') || --17
             rpad(' ', 10, ' ') || --TO_CHAR(p_fcha_pago, 'yyyy-mm-dd') || --18
             lpad(v_cantidad, 7, '0') || --19
             lpad(v_valor_nomina, 12, '0') || --20
             '0100P',
             p_nombre_archivo);
  
    v_rgstro := 1;
  
    for r2 in c2 loop
    
      v_nmro_hras := r2.dias_pension * 8;
    
      v_prmer_aplldo_csnte   := ' ';
      v_sgndo_aplldo_csnte   := ' ';
      v_prmer_nmbre_csnte    := ' ';
      v_sgndo_nmbre_csnte    := ' ';
      v_tpo_idntfccion_csnte := '  ';
      v_idntfccion_csnte     := ' ';
    
      for r3 in c3(r2.id_tercero) loop
        v_prmer_aplldo_csnte   := r3.primer_apellido;
        v_sgndo_aplldo_csnte   := r3.segundo_apellido;
        v_prmer_nmbre_csnte    := r3.primer_nombre;
        v_sgndo_nmbre_csnte    := r3.segundo_nombre;
        v_tpo_idntfccion_csnte := r3.tipo_identificacion;
        v_idntfccion_csnte     := r3.identificacion;
      
      end loop;
    
      begin
        select d.id_unidad
          into v_unidad
          from fi_tercero d
         where d.id = r2.id_tercero and d.estado=1;
      exception
        when others then
          v_unidad := null;
      end;
    
        if r2.id_sustituto=1 then
      v_cdna := v_cdna || '02';
      else
       v_cdna := v_cdna || '01';
      end if;  
      
         --jhr pwra ajustar el valor y poder aplicar la tarifa del 4
      -- r2.tarifa_salud='0.10000' then
         v_tarifa_salud:= r2.tarifa_salud;
       -- else 
        --  v_tarifa_salud:='0.04000';
      -- end if;  
       
        -- if r2.tarifa_salud='0.1000' then
        -- v_total_salud:=redondeo_mil_superior((r2.base_eps/10)/0.04);c
        --else 
          v_total_salud:=redondeo_mil_superior(r2.base_eps);
       --end if;
       v_cdna:= '';
       begin
        select substr(p.parte1,1,109),substr(parte2,1,149) into v_parte1, v_parte2 from encabezado_parafiscal p
         where ltrim(rtrim(documento)) = r2.numero_identificacion;
        exception
        when no_data_found then
          null;   
       end;
      
      --v_cdna := rpad(v_parte1,109,' '); -- 01-- 01
      v_cdna := '02'; -- 01
      v_cdna := v_cdna || lpad(v_rgstro, 7, 0); -- 02 secuencia
      v_cdna := v_cdna || rpad(nvl(r2.primer_nombre, ' '), 20, ' '); -- 03 primer apellido
      v_cdna := v_cdna || rpad(nvl(r2.segundo_nombre, ' '), 30, ' '); -- 04 segundo apellido
      v_cdna := v_cdna || rpad(nvl(r2.primer_apellido, ' '), 20, ' '); -- 05 primer nombre
      v_cdna := v_cdna || rpad(nvl(r2.segundo_apellido, ' '), 30, ' '); -- 06 segundo nombre      
      v_cdna := v_cdna || r2.tipo_identificacion; -- 07 tipo documento
      v_cdna := v_cdna || rpad(r2.numero_identificacion, 16, ' '); 
      v_cdna := v_cdna || rpad(v_parte2,149,' ');
      -- 08 numero de identificacion
      -- jhr si es sustituto
       --v_cdna := v_cdna || v_parte2;
       -- 09 tipo de pension
     v_cdna := v_cdna || r2.tipo_cotizante || r2.pensionado; -- 10 pension compartida S/N
      --v_cdna := v_cdna || rpad(nvl(v_prmer_aplldo_csnte, ' '), 20, ' '); -- 11 primer apellido causante
      --v_cdna := v_cdna || rpad(nvl(v_sgndo_aplldo_csnte, ' '), 30, ' '); -- 12 segundo apellido causante
      --v_cdna := v_cdna || rpad(nvl(v_prmer_nmbre_csnte, ' '), 20, ' '); -- 13 primer nombre causante
      v_cdna := v_cdna || rpad(nvl(v_sgndo_nmbre_csnte, ' '), 30, ' '); -- 14 segundo nombre causante
      v_cdna := v_cdna || nvl(v_tpo_idntfccion_csnte, '  '); -- 15 tipo identificacion causante
      v_cdna := v_cdna || rpad(nvl(v_idntfccion_csnte, ' '), 16, ' '); -- 16 numero de identificacion causante
      v_cdna := v_cdna || '5'; -- 17 tipo de pensionado
      v_cdna := v_cdna || ' '; -- 18 pensionado en el exterior
      v_cdna := v_cdna || r2.divipol; -- 19/20 divipol
      v_cdna := v_cdna || 'N'; -- 21 pensionado pago en el exterior
      v_cdna := v_cdna || nvl(r2.Indicador_Ing, ' '); -- 22 :INGRESO
      v_cdna := v_cdna || nvl(r2.indicador_ret, ' '); -- 23 :RETIRO
      v_cdna := v_cdna || nvl(r2.indicador_tde, ' '); -- 24 :TDE traslado desde otra eps
      v_cdna := v_cdna || nvl(r2.indicador_tae, ' '); -- 25: TAE traslado a otra eps
      v_cdna := v_cdna || nvl(r2.indicador_tdp, ' '); -- 26: TDP Traslado desde otra administadora de pensiones
      v_cdna := v_cdna || nvl(r2.indicador_tap, ' '); -- 27: TAP Traslado a otra administadora de pensiones
      v_cdna := v_cdna || nvl(r2.indicador_vsp, ' '); -- 28: VSP variacion permanente de la mesada pensional
      v_cdna := v_cdna || ' '; -- 29: SUS suspension
      v_cdna := v_cdna || rpad(' ', 6, ' '); --30 Codigo de la administradora de pensiones
      v_cdna := v_cdna || rpad(nvl(r2.pension_traslado, ' '), 6, ' '); --31 Codigo de la administradora de pensiones a la que se traslada
      
      if r2.total_pension=0 then
        v_tarifa_pension:='0.00000';
      else
        v_tarifa_pension:= '0.04000';
      end if;  
      v_cdna := v_cdna || rpad(nvl(r2.eps_actual, ' '), 6, ' '); -- 32: eps actual
      v_cdna := v_cdna || rpad(nvl(r2.eps_traslado, ' '), 6, ' '); --33 Codigo eps traslado
      v_cdna := v_cdna || rpad(' ', 6, ' '); --34 Codigo ccf
      v_cdna := v_cdna || lpad(nvl(r2.dias_pension, 0), 2, 0); -- 35: dias pension
      v_cdna := v_cdna || lpad(nvl(0, 0), 2, 0); -- 36: dias fondo solidaridad
      v_cdna := v_cdna || lpad(nvl(r2.dias_eps, 0), 2, 0); -- 37: dias salud
      v_cdna := v_cdna || lpad(nvl(r2.dias_caja, 0), 2, 0); -- 38: dias caja compensacion
      v_cdna := v_cdna || lpad(nvl(r2.base_eps, 0), 9, 0); -- 39: ingreso base cotizacion
      v_cdna := v_cdna || r2.tarifa_pension; -- 40: tarifa aporte pension
      v_cdna := v_cdna || lpad(r2.total_pension, 9, 0); -- 41: cotizacion pension
      v_cdna := v_cdna || lpad('0', 9, 0); -- 42: pension voluntaria afiliado
      v_cdna := v_cdna || lpad(r2.total_pension , 9, 0); -- 43: total cotizacion pension
      v_cdna := v_cdna || lpad('0', 9, 0); -- 44: valor no retenido aportes voluntarios
      v_cdna := v_cdna || lpad('0', 10, 0); -- 45 Aporte a fondo de solidaridad subcuenta de solidaridad
      v_cdna := v_cdna || lpad('0', 10, 0); -- 46 Aporte a fondo de solidaridad subcuenta de subsistencia
      v_cdna := v_cdna || lpad(r2.solidaridad, 7, 0); -- 47 fondo solidaridad    
  
      v_cdna := v_cdna || v_tarifa_salud; -- 48 tarifa eps
      v_cdna := v_cdna || lpad(r2.total_salud, 9, 0); -- 49 cotizacion salud
      v_cdna := v_cdna || lpad(r2.valor_upc, 9, 0); -- 50 valor upc
      v_cdna := v_cdna || r2.tarifa_caja; -- 51 tarifa ccf
      v_cdna := v_cdna || lpad(r2.total_caja, 9, 0); -- 52 aporte caja
      v_cdna := v_cdna || '  '; -- 53 tipo documento cotizante principal
      v_cdna := v_cdna || lpad(nvl(r2.cotizante_principal, ' '), 16, ' '); -- 54 documento cotizante principal
      v_cdna := v_cdna || nvl(r2.fecha_ingreso, '          '); -- 55 fecha de ingreso
      v_cdna := v_cdna || nvl(r2.fecha_retiro, '          '); -- 56 fecha de retiro
      v_cdna := v_cdna || '          '; -- 57 fecha de inicio vsp  
      v_cdna := v_cdna || lpad(v_total_salud, 9, 0); -- 58 total mesada
      v_cdna := v_cdna || lpad(' ',31, ' '); -- 59
      v_cdna := v_cdna || lpad(v_total_salud, 9, 0); -- 60 total mesada    
      sitpr002(substr(v_cdna,1,519), p_nombre_archivo);    
      v_rgstro := v_rgstro + 1;    
    end loop;
  
  end;
  /*procedure prc_retencion_publicos(p_fcha_prcso        in date,     -- fecha de operacion)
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
                                   ) is
  
  v_error          boolean;
  v_mnsje          varchar2(200);
  
  v_vlor_uvt       om_definiciones_periodo.vlor%type;
  v_vlor_rtncion   number;
  
  v_pgos_intres_vvnda number;
  v_ddcnes_dpndnte    number;
  v_pgos_slud_prpgda  number;
  
  v_sbttal_1       number;
  v_sbttal_2       number;
  v_sbttal_3       number;
  v_sbttal_4       number;
  
  v_rntas_exnta    number;
  
  begin
    v_error        := false;
    v_mnsje        := 'OK';
  
    v_vlor_uvt     := 0;
    v_vlor_rtncion := 0;
  
    v_sbttal_1     := 0;
    v_sbttal_2     := 0;
    v_sbttal_3     := 0;
    v_sbttal_4     := 0;
  
    if nvl(p_ingrso_mnsual, 0) < 0 or nvl(p_pgos_aprte_pnsion, 0) < 0 or
       nvl(p_pgos_aprte_slud, 0) < 0 or nvl(p_pgos_intres_vvnda, 0) < 0 or
       nvl(p_ddcnes_dpndnte, 0) < 0 or nvl(p_pgos_slud_prpgda, 0) < 0 or
       nvl(p_aprtes_vlntrio_fp, 0) < 0 or nvl(p_aprtes_cntas_afc, 0) < 0 then
  
      v_error := true;
      v_mnsje := 'Valor(es) base(s) ingresado(s) errado(s)';
  
      return;
    end if;
  
    -- Validacion fecha de proceso
    if p_fcha_prcso is null then
  
      v_error := true;
      v_mnsje := 'Fecha de proceso es nula';
    else
  
      begin
        select d.vlor
          into v_vlor_uvt
          from om_definiciones_periodo d
         where d.cdgo_dfncion = 'UVT'
           and p_fcha_prcso between d.fcha_dsde and d.fcha_hsta;
      exception
        when no_data_found then
          v_error := true;
          v_mnsje := 'No se ha definido valor para UVT en fecha: ' ||
                     p_fcha_prcso;
        when too_many_rows then
          v_error := true;
          v_mnsje := 'Existe mas de un valor definido para UVT en fecha: ' ||
                     p_fcha_prcso;
        when others then
          v_error := true;
          v_mnsje := 'Calculo UVT en fecha: ' || p_fcha_prcso ||'. Error: ' || sqlcode
                                              || '-' || substr(sqlerrm, 1, 100);
      end;
  
      if not v_error then
  
        if nvl(v_vlor_uvt, 0) <= 0 then
  
          v_error := true;
          v_mnsje := 'Valor UVT en fecha: ' || p_fcha_prcso ||
                     ', es errado (cero (0) o negativo)';
          return;
        else
  
          v_sbttal_1     := p_ingrso_mnsual - (p_pgos_aprte_pnsion + p_pgos_aprte_slud);
  
          v_pgos_intres_vvnda := p_pgos_intres_vvnda; -- limitar
          v_ddcnes_dpndnte    := p_ddcnes_dpndnte;    -- limitar
          v_pgos_slud_prpgda  := p_pgos_slud_prpgda;  -- limitar
  
          v_sbttal_2     := v_sbttal_1 - (v_pgos_intres_vvnda + v_ddcnes_dpndnte + v_pgos_slud_prpgda);
  
          v_sbttal_3     := v_sbttal_2 - (p_aprtes_vlntrio_fp + p_aprtes_cntas_afc);
  
          v_rntas_exnta  := round(v_sbttal_3 * 0.25, -3);
  
          v_sbttal_4     := v_sbttal_3  - v_rntas_exnta;
        end if;
      end if;
    end if;
  
    p_vlor_rtncion := v_vlor_rtncion;
    p_error        := v_error;
    p_mnsje        := v_mnsje;
  
  end prc_retencion_publicos;*/

end pkg_OM_nomina;
