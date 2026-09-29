procedure PRC_CALCULO_NOMINA_PUBLICO(P_ID_TRCRO       IN NUMBER,
                                                       P_ID_PRDO        IN NUMBER,
                                                       p_cdgo_priodo    in varchar2,
                                                       p_crsor_creditos out sys_refcursor,
                                                       p_crsor_general  out sys_refcursor,
                                                       P_crsor_base     out sys_refcursor,
                                                       p_crsor_embargo  out sys_refcursor,
                                                       p_crsor_incapacidades out sys_refcursor,
                                                       p_crsor_beneficios    out sys_refcursor
                                                       ) is

  CURSOR C1(R_ID_TRCRO NUMBER) IS
    select A.id as id_trcro,
           A.IDENTIFICACION,
           fnc_diferencia_dias('N',A.fecha_ingreso,sysdate)fecha_ingreso,
           A.SALARIO_BASICO,
           A.SEXO,
           A.ID_CARGO,
           DECODE(A.TIENE_PERSONAS_CARGO, 'S', 1, 0) PERSONAS_CARGO,
           C.NMBRE CARGO,
           A.ID_UNIDAD,
           J.NMBRE UNIDAD,
           A.ID_DEPEDENCIA,
           D.NOMBRE DEPEDENCIA,
           Grado.Dias_Trbjo,
           (Grado.Dias_Trbjo * A.SALARIO_BASICO) salario,
           A.SINDICATO
      from FI_TERCERO          A,
           DF_CARGO            C,
           DF_UNIDAD_EJECUTORA J,
           DF_DEPENDENCIAS     D,
           DF_GRADO            Grado
     where A.ID_CARGO = C.ID
       and A.ID_CONVENCION = 0
       and A.ESTADO = 1
       and A.ID_UNIDAD = J.ID
       and A.ID_DEPEDENCIA = D.ID
       and A.ID_GRADO_NIVEL = Grado.Id
       and A.ID = R_ID_TRCRO;




  V_ARCHVO VARCHAR2(200) := 'PRC_CALCULO_NOMINA_PUBLICO_' ||
                            TO_CHAR(SYSDATE, 'YYYYMMDD') || '.TXT';

  v_prsnas_crgo       number := 0;
  v_salario           number(16, 2) := 0;
  v_bonificacionSer   number(16, 2) := 0;
  v_salud             number(16, 2) := 0;
  v_pension           number(16, 2) := 0;
  v_salarioDia        number(16, 2) := 0;
  v_SalarioDev        number(16, 2) := 0;
  v_devengo           number(16, 2) := 0;
  v_cdgo_priodo       number := 0;
  v_diasQuincena      number := 0;
 -- v_crsor_base        sys_refcursor;
  v_crsor_creditos    sys_refcursor;
  v_crsor_embargo     sys_refcursor;
  v_dias              number;
  v_vacacion          varchar2(1);

  v_dias_incapacidad  number(16, 2) := 0;
  v_vlor_incapacidad  number(16, 2) := 0;
  v_solidaridad       number(16, 2) := 0;
  v_retencion         number(16, 2) := 0;
  v_talSindicato      number(16, 2) := 0;
  v_tipo              varchar2(1);
  v_dscrpcion         varchar2(60);
  v_cdgo              varchar2(6);
  v_aplca_bnfccion_serv varchar2(1) :='N';
  v_prma_servicio     Number(16,2)    := 0;
  v_bno_rcrcion12     Number(16,2)    := 0;
  v_bno_rcrcion35     Number(16,2)    := 0;
  v_bno_rcrcion       Number(16,2)    := 0;
  v_bse_lqdcion       Number(16,2)    := 0;
  v_prma_vccnes       Number(16,2)    := 0;
  v_ttal_rcncdo       Number(16,2)    := 0;
  v_vlor_vccnes       Number(16,2)    := 0;
  v_dias_vccnes       Number(16,2)    := 0;
  v_valor_bene        Number(16,2)    := 0;
  v_anhio_fnal number;

begin
  open p_crsor_creditos
        for select 999 as idConcepto, 'todos' as descricion, 0   as vlor_cuota, 999 id_entidad_credito
                         from dual;
  open p_crsor_embargo
        for select 9999 as idConcepto, 'todos' as descricion, 0   as vlor
                         from dual;
  open p_crsor_beneficios
        for select 9999 as idConcepto, 'todos' as descricion, 0   as vlor
                         from dual;
  open p_crsor_incapacidades
        for select 99999 as idConcepto, 'todos' as descricion, 0   as DIAS, 0 VALOR_INCAPACIDAD
                         from dual;

  SITPR001('Entrando a calculo de vacaciones para: ' || P_ID_TRCRO,V_ARCHVO);

  FOR R1 IN C1(P_ID_TRCRO) LOOP
    SITPR001('Empleado: ' || r1.id_trcro || '-' || r1.salario_basico || '-' ||r1.salario,V_ARCHVO);

    v_cdgo_priodo      := SUBSTR(p_cdgo_priodo, 7, 2);
    v_prsnas_crgo      := r1.PERSONAS_CARGO;
    v_salario          := r1.salario;
    v_SalarioDia   := r1.salario / 30;

       v_dias_incapacidad := FNC_005(P_ID_TRCRO,P_ID_PRDO, v_tipo, v_cdgo, v_dscrpcion);
      /* if P_ID_TRCRO = 1013 then
        v_dias_incapacidad := 5;
       end if;*/

       v_vlor_incapacidad:=  fnc_calcular_val_incapacidad(v_dias_incapacidad, v_tipo, v_SalarioDia);

     ---Dias vacacion si esta en S, si no so los dias ordinarios dependiendo del dia que entro en la empresa o salio
    -- if p_id_trcro <> 4 then
    select max(to_number(to_char(vd.fnal, 'YYYY'))) anhio_fnal into v_anhio_fnal  from fi_tercero_vacaciones tv
            join  fi_vacaciones_detalle vd on tv.id = vd.id_vcaciones
    where tv.id_trcro = r1.id_trcro;

    if v_anhio_fnal = 2024 then
            PRC_DIAS_VACACION(p_id_trcro, p_id_prdo, 2024, v_dias, v_vacacion);
    else
            PRC_DIAS_VACACION(p_id_trcro, p_id_prdo, 2023, v_dias, v_vacacion);
    end if;




    -- end if;

      /* if P_ID_TRCRO = 1013 then
        v_dias_incapacidad := 3;
        v_vlor_incapacidad :=286971;
       end if;    */

       if v_vacacion = 'S' then



         v_diasQuincena := v_dias;
         v_SalarioDia   := r1.salario / 30;--372

        /* if p_id_trcro = 37 then
         v_dias  := 16;
         v_diasQuincena := 16;
         end if;


         if p_id_trcro = 36 then
         v_dias  := 19;
         v_diasQuincena := 19;
         end if;*/

        /* if p_id_trcro = 30 then
         v_dias  := 14;
         v_diasQuincena := 14;
         end if;*/

         v_SalarioDev   := round(v_SalarioDia * v_diasQuincena);

         v_dias_vccnes  := 30 - v_dias;


         ----CALCULO DE VACACIONES
         v_prma_servicio     := round((r1.salario/2)/12, 0);
         v_bno_rcrcion12     := round((r1.salario  * 0.35)/12, 0);
         v_bno_rcrcion       := round((r1.salario * 0.35), 0);

         v_bse_lqdcion :=  r1.salario + v_prma_servicio + v_bno_rcrcion12;

         v_prma_vccnes   := round(v_bse_lqdcion/ 2);
         v_bno_rcrcion35 :=round((r1.salario/30)*2, 0);

         v_ttal_rcncdo     := v_prma_vccnes + v_bno_rcrcion35;
         v_vlor_vccnes     :=round((v_bse_lqdcion/30) * v_dias_vccnes, 0);
       else
         v_diasQuincena := FNC_DIAS_PRDO_PGO(P_ID_TRCRO,P_ID_PRDO) - v_dias_incapacidad;
         v_SalarioDia   := r1.salario / 30;--372
         v_SalarioDev   := round(v_SalarioDia * v_diasQuincena);



       end if;

          --Beneficios
       PRC_BENEFICIOS_new(P_id_trcro,P_ID_PRDO, p_cdgo_priodo,v_diasQuincena, v_SalarioDia, p_crsor_beneficios, v_valor_bene);

         -- Cursor de creditos
        prc_creditos(p_id_trcro,
                   p_cdgo_priodo,1,
                   v_crsor_creditos);
        p_crsor_creditos  := v_crsor_creditos;




         --Embargos
       PRC_EMBARGO(P_id_trcro, v_cdgo_priodo,v_crsor_embargo);
       p_crsor_embargo := v_crsor_embargo;

       v_aplca_bnfccion_serv:=fnc_aplica_bonificacion_servicios(R1.id_trcro,P_ID_PRDO);


      IF v_aplca_bnfccion_serv='S' THEN
            v_bonificacionSer := round (v_salario * 0.35);
      end if;

     /* if P_id_trcro = 1382 then
       v_bonificacionSer := 1023305 ;
       end if;*/

      if v_vlor_incapacidad > 0 then
     ----salud y pension
       v_salud   := round((v_SalarioDev + v_vlor_incapacidad + v_bonificacionSer + v_vlor_vccnes + v_valor_bene /*+ v_prma_vccnes*/) * 0.04,-2);
       v_pension := round((v_SalarioDev + v_vlor_incapacidad + v_bonificacionSer +  v_vlor_vccnes + v_valor_bene /*+ v_prma_vccnes*/) * 0.04,-2);
       v_devengo := v_SalarioDev  + v_vlor_incapacidad + v_valor_bene;
      else
       v_salud   := round((v_SalarioDev + v_bonificacionSer + v_vlor_vccnes + v_valor_bene /*+ v_prma_vccnes*/) * 0.04,-2);
       v_pension := round((v_SalarioDev + v_bonificacionSer + v_vlor_vccnes + v_valor_bene /*+ v_prma_vccnes*/) * 0.04,-2);
       v_devengo := v_SalarioDev + v_valor_bene;

      end if;

      if P_ID_TRCRO = 20 then
        v_pension := 0;
      end if;

      if r1.SINDICATO ='N'   then
       v_talSindicato := 0;
       else
       v_talSindicato := round((r1.salario_basico * 1)/100);
    end if;

             --- fondo solidaridad
       PRC_CALCULO_FONDO(v_devengo + v_vlor_vccnes /*+ v_prma_vccnes + */ +v_bonificacionSer, v_solidaridad);

         PRC_RETENCION_publicos(r1.id_trcro,
                               sysdate, -- fecha de operacion)
                              -- v_fcha_incial,
                               v_devengo + v_bonificacionSer + v_vlor_vccnes ,-- + v_prma_vccnes,--v_bonificacionSer
                               v_devengo + v_bonificacionSer + v_vlor_vccnes ,-- + v_prma_vccnes, -- Ingreso laboral mensual base,v_bonificacionSer
                               v_pension + v_solidaridad, -- Pagos aportes pension
                               v_salud, -- Pagos aportes salud obligatoria
                               0, -- Pagos intereses de vivienda o costo
                               v_prsnas_crgo, -- Deducciones por dependientes
                               0, -- pagos por salud medicina prepagada
                               0, -- aportes voluntario fondo de penseiones
                               0, -- aportes a cuentas afc
                               v_retencion);

    open p_crsor_base for
      select 15 as id,
             'Fondo Solidaridad' as dscpcion,
             round(v_solidaridad,-2) as vlor
        from dual
     union
      select 16 as id,
             'Retecion383' as dscpcion,
             round(v_retencion, -2) as vlor
        from dual      ;

     open p_crsor_incapacidades
        for select v_cdgo as idConcepto, v_dscrpcion as descricion, v_dias_incapacidad   as DIAS, v_vlor_incapacidad VALOR_INCAPACIDAD
                         from dual;


     open p_crsor_general for
      select 1 as id, 'Sueldo' as dscpcion, round(v_SalarioDev) as vlor
        from dual
      union
      select 2 as id, 'Asignacion Basica' as dscpcion, v_salario as vlor
        from dual
      union
      select 5 as id, 'Total Devengo' as dscpcion, round(v_devengo + v_vlor_vccnes + v_prma_vccnes) as vlor
        from dual
      union
      select 13 as id, 'Salud Empleado' as dscpcion, v_salud as vlor
        from dual
      union
      select 11 as id, 'Bonificacion Servicio' as dscpcion, v_bonificacionSer as vlor
        from dual
      union
      select 273 as id,
             'Dias Asignados' as dscpcion,
             v_diasQuincena as vlor
        from dual
      union
      select 14 as id, 'Pension Empleado' as dscpcion, v_pension as vlor
        from dual

       union
      select 931 as id, 'APORTES SINTROEMON' as dscpcion, v_talSindicato as vlor
        from dual
        union
      select 32     as id
             , 'Vacaciones'   as dscpcion
             , v_vlor_vccnes  as vlor
          from dual
       /* union
        select 247                      as id
             , 'Prima de vacaciones'  as dscpcion
             , v_prma_vccnes          as vlor
          from dual
        union
        select 190                             as id
             , 'Bonificacion por recreacion' as dscpcion
             , v_bno_rcrcion                 as vlor
          from dual*/


        union
        select 256                             as id
             , 'Dias vacaciones'                   as dscpcion
             , v_dias_vccnes                     as vlor
          from dual

        ;


  end loop;
  SITPR001('Saliendo de calculo de nomina publico para: ' || P_ID_TRCRO,
           V_ARCHVO);

end;
