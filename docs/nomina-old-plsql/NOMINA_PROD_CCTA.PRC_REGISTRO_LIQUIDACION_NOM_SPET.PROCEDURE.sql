procedure PRC_REGISTRO_LIQUIDACION_NOM_SPET(p_id_trcro    in number,
                                                                 p_id_prdo     in number,
                                                                 p_cod_prdo    in number, --insertado temporalmente
                                                                 p_usrio_rgsto in varchar2,
                                                                 p_fcha_nvdad  in date) is

  CURSOR C1(R_ID_TRCRO number, r_fcha_incio date) IS
    SELECT a.ID as id_trcro,
           a.Emprsa,
           a.identificacion,
           a.id_centro_costo,
           a.ID_DEPEDENCIA,
           --a.id_nivel,
           a.ID_GRADO_NIVEL,
           a.SALARIO_BASICO,
           a.id_cuenta_banco,
           a.cuenta_numero,
           a.FECHA_INGRESO,
           a.fecha_retiro,
           a.id_tipo_empleado,
           a.id_fondo_pension,
           a.id_eps,
           a.id_arl,
           a.id_fondo_cesantias,
           a.primer_apellido || ' ' || a.segundo_apellido || ' ' ||
           a.primer_nombre || ' ' || a.segundo_nombre as nmbre_cmplto,
           a.id_grupogestion,
           a.id_sede,
           a.ID_CARGO,
           a.ID_UNIDAD as id_ejctra,
           a.id_convencion
      FROM FI_TERCERO a
     WHERE a.ID = R_ID_TRCRO;
  -- and a.estado = 1;
  --and (a.fecha_retiro) <= r_fcha_incio;

  cursor c2(r_id_trcro number, r_id_prdo number) is
    SELECT c.clse_cncpto, sum(n.valor_concepto) vlor_ttal
    --n.id_concepto, n.valor_concepto, c.clse_cncpto -- 1: devengos, 2: descuentos
      FROM FI_NOVEDADES N
      left join df_conceptos c
        on c.id = N.ID_CONCEPTO
     WHERE N.ID_TRCRO = r_id_trcro
       AND N.ID_PERIODO = r_id_prdo
       and c.clse_cncpto IN (1, 2)
     group by c.clse_cncpto;

  cursor c3 is
    select c.id from df_conceptos c where c.id IN (13, 14);

  v_id_cncpto       number;
  v_dscrpcion       varchar2(100);
  v_vlor            number(16, 2);
  v_archvo          varchar2(100);
  v_rtro_actvo_tble varchar2(100);
  v_vlor_slrio      number(16, 2);
  v_vlor_dvngo      number(16, 2);
  v_vlor_dscnto     number(16, 2);
  v_vlor_pgdo       number(16, 2);

  v_dias_asgndos  number;
  v_dias_trbjdos  number;
  v_dias_incpcdad number;
  v_ttal_incpcdad number;

  v_crsor_crdtos           sys_refcursor;
  v_crsor_gnral            sys_refcursor;
  v_crsor_bse              sys_refcursor;
  v_crsor_embrgo           sys_refcursor;
  v_crsor_incpcddes        sys_refcursor;
  v_crsor_bnfcios_tra      sys_refcursor;
  v_crsor_bnfcios          sys_refcursor;
  v_crsor_xtras            sys_refcursor;
  v_crsor_bnfcios_v        sys_refcursor;
  v_crsor_antgdad          sys_refcursor;
  v_crsor_descuentos       sys_refcursor;
  v_crsor_descuentosVarios sys_refcursor;

  v_id_entdad_crdto number;

  v_vlor_slud_pnsion number(16, 2);

  v_fcha_incio_prdo date;
  v_prcso           boolean;
  v_error           boolean;
  v_mnsje_error     au_liquidaciones_novedad.obsrvcnes%type;
  v_estdo           au_liquidaciones_novedad.estdo%type;

begin

  v_archvo := 'PRC_REGISTRO_LIQUIDACION_NOM_SPET' ||
              to_char(sysdate, 'yyyymmdd') || '.txt';

  sitpr001('Entrando PRC_REGISTRO_LIQUIDACION_NOM_SPET. Id: ' ||
           p_id_trcro || ', periodo: ' || p_id_prdo,
           v_archvo);

  /* Borrado de registro de tablas por reproce */
  begin
    delete from fi_novedades f
     where f.id_trcro = p_id_trcro
       and f.id_periodo = p_id_prdo
       and f.cnfrmdo = 'N';
  end;

  begin
    delete from fi_liquidacion_nomina f
     where f.id_priodo = p_id_prdo
       and f.id_trcro = p_id_trcro;
  end;

  commit;

  sitpr001('Borrado de tabla de liquidaci?n para tercero: ' || p_id_trcro ||
           ', periodo: ' || p_id_prdo,
           v_archvo);

  v_prcso       := false;
  v_error       := false;
  v_mnsje_error := null;

  v_estdo := 'E';

  begin
    select p.fcha_incial,
           'RETROACTIVO_' ||
           TO_CHAR(p.fcha_incial, 'FMMONTH', 'NLS_DATE_LANGUAGE = SPANISH') table_name
      into v_fcha_incio_prdo, v_rtro_actvo_tble
      from df_periodos p
     where p.id = p_id_prdo;
  exception
    when no_data_found then
      sitpr001('Error, periodo: ' || p_id_prdo ||
               ' no esta definidio. No se procesa para ' || p_id_trcro,
               v_archvo);
      v_error       := true;
      v_mnsje_error := 'Error periodo (df_periodos) no definido';
    when others then
      sitpr001('Error, periodo: ' || p_id_prdo || '-' || p_id_trcro || ', ' ||
               sqlcode || '-' || sqlerrm,
               v_archvo);
      v_error       := true;
      v_mnsje_error := substr('Error periodo (df_periodos): ' || sqlcode || '-' ||
                              sqlerrm,
                              1,
                              200);
  end;

  if not v_error then

    for r1 in c1(p_id_trcro, v_fcha_incio_prdo) loop
      sitpr001('Procesando tercero: ' || r1.id_trcro || '-' ||
               r1.nmbre_cmplto || '-' || r1.id_convencion,
               v_archvo);

      v_crsor_crdtos      := null;
      v_crsor_gnral       := null;
      v_crsor_bse         := null;
      v_crsor_embrgo      := null;
      v_crsor_incpcddes   := null;
      v_crsor_bnfcios_tra := null;
      v_crsor_bnfcios     := null;
      v_crsor_xtras       := null;
      v_crsor_bnfcios_v   := null;
      v_crsor_antgdad     := null;
      v_crsor_descuentos  := null;

      v_dias_asgndos  := 0;
      v_dias_incpcdad := 0;
      v_dias_trbjdos  := 0;
      v_vlor_slrio    := 0;
      v_vlor_dvngo    := 0;
      v_vlor_dscnto   := 0;
      v_vlor_pgdo     := 0;

      v_ttal_incpcdad := 0;

      v_vlor_slud_pnsion := 0;

      -- Oficial

      /* PRC_LIQUIDACION_RETIRO(P_ID_TRCRO =>      r1.id_trcro,
      P_ID_PRDO  =>    p_id_prdo,
      p_cdgo_priodo =>  p_cod_prdo,
      p_crsor_generar => v_crsor_descuentos);*/

      PRC_NOMINA_SEPT(P_CEDULA            => r1.identificacion, --r1.id_trcro
                             p_crsor_generar     => v_crsor_gnral,
                             p_descuentos_varios => v_crsor_descuentos);

      -- CURSOR GENERAL
      if v_crsor_gnral is not null then

        LOOP
          FETCH v_crsor_gnral
            INTO v_id_cncpto, v_dscrpcion, v_vlor;
          EXIT WHEN v_crsor_gnral%NOTFOUND;

          sitpr001('Procesando general novedad: ' || v_id_cncpto || '-' ||
                   v_dscrpcion || '-' || v_vlor,
                   v_archvo);

          if v_vlor > 0 then

            if v_id_cncpto = 1 then
              v_vlor_slrio := v_vlor; -- Asignacion Basica
            elsif v_id_cncpto = 273 then
              v_dias_asgndos := v_vlor; -- Dias Asignados
            end if;

            begin
              insert into FI_NOVEDADES
                (id_periodo,
                 id_trcro,
                 id_concepto,
                 id_credito,
                 id_embargo,
                 valor_concepto,
                 fcha_novedad,
                 indfinanciable,
                 id_grado,
                 usrio_rgstro,
                 cdgo_emprsa,
                 cnfrmdo,
                 id_periodo_causado)
              values
                (p_id_prdo,
                 r1.id_trcro,
                 v_id_cncpto,
                 0,
                 0,
                 v_vlor,
                 sysdate,
                 0,
                 r1.id_grado_nivel,
                 p_usrio_rgsto,
                 r1.emprsa,
                 'N',
                 p_id_prdo);
            exception
              when others then
                sitpr001('Error registo FI_NOVEDADES_pr (GENERAL): ' ||
                         sqlcode || '-' || sqlerrm,
                         v_archvo);

                v_error       := true;
                v_mnsje_error := substr('Error registo FI_NOVEDADES_pr (GENERAL): ' ||
                                        sqlcode || '-' || sqlerrm,
                                        1,
                                        200);
                exit;
            end;
          end if;
        END LOOP;
        --Cerramos el cursor
        CLOSE v_crsor_gnral;
      end if;

      if not v_error then
        -- CUROSR DESCUENTOS VARIOS
        if v_crsor_descuentos is not null then

          LOOP
            FETCH v_crsor_descuentos
              INTO v_id_cncpto, v_dscrpcion, v_vlor;
            EXIT WHEN v_crsor_descuentos%NOTFOUND;

            sitpr001('Procesando antiguedad novedad: ' || v_id_cncpto || '-' ||
                     v_dscrpcion || '-' || v_vlor,
                     v_archvo);

            if v_vlor > 0 then

              begin
                insert into FI_NOVEDADES
                  (id_periodo,
                   id_trcro,
                   id_concepto,
                   id_credito,
                   id_embargo,
                   valor_concepto,
                   fcha_novedad,
                   indfinanciable,
                   id_grado,
                   usrio_rgstro,
                   cdgo_emprsa,
                   cnfrmdo,
                   id_periodo_causado)
                values
                  (p_id_prdo,
                   r1.id_trcro,
                   v_id_cncpto,
                   0,
                   0,
                   v_vlor,
                   sysdate,
                   0,
                   r1.id_grado_nivel,
                   p_usrio_rgsto,
                   r1.emprsa,
                   'N',
                   p_id_prdo);
              exception
                when others then
                  sitpr001('Error registo FI_NOVEDADES_pr (ANTIGUEDAD): ' ||
                           sqlcode || '-' || sqlerrm,
                           v_archvo);

                  v_error       := true;
                  v_mnsje_error := substr('Error registo FI_NOVEDADES_pr (ANTIGUEDAD): ' ||
                                          sqlcode || '-' || sqlerrm,
                                          1,
                                          200);
                  exit;
              end;
            end if;
          END LOOP;
          --Cerramos el cursor
          CLOSE v_crsor_descuentos;
        end if;

        /***********************************************************************************************/

        if not v_error then

          /*   if r1.id_convencion  in (0, 1) then

            -- CALCULANDO SALUD
            v_vlor_slud_pnsion := fnc_calcular_slud_pnsion_prdo(p_id_trcro    => r1.id_trcro,            --in number,
                                                                p_id_emprsa   => r1.emprsa,              --in number,
                                                                p_id_prdo     => p_id_prdo,              --in number,
                                                                p_cdgo_prdo   => substr(p_cdgo_prdo,1,6),--in varchar2,
                                                                p_id_cnvncion => r1.id_convencion);       --in number)

            sitpr001('Base salud y pensi?n: '||v_vlor_slud_pnsion, v_archvo);

            for r3 in c3 loop

              if v_vlor_slud_pnsion > 0 then

                begin
                  insert into FI_NOVEDADES
                        (id_periodo, id_trcro, id_concepto, id_credito, id_embargo, valor_concepto,
                         fcha_novedad, indfinanciable, id_grado, usrio_rgstro, cdgo_emprsa, cnfrmdo)
                  values(p_id_prdo, r1.id_trcro, r3.id, 0, 0, round(v_vlor_slud_pnsion),
                         p_fcha_nvdad, 0, r1.id_grado_nivel, p_usrio_rgsto, r1.emprsa, 'N');
                exception
                  when others then
                    sitpr001('Error registo FI_NOVEDADES_pr (SALUD '||r3.id||'): '||sqlcode||'-'||sqlerrm, v_archvo);

                    v_error       := true;
                    v_mnsje_error := substr('Error registo FI_NOVEDADES_pr (SALUD '||r3.id||'): '||sqlcode||'-'||sqlerrm, 1, 200);
                    exit;
                end;
              end if;

              if v_error then
                -- Sale de cursor de conceptos de salu y pension
                exit;
              end if;
            end loop;
          end if;*/

          if not v_error then

            v_dias_trbjdos := v_dias_asgndos - v_ttal_incpcdad;

            for r2 in c2(r1.id_trcro, p_id_prdo) loop

              sitpr001('Clase: ' || r2.clse_cncpto || ', ' || r2.vlor_ttal,
                       v_archvo);

              if r2.clse_cncpto = 1 then
                v_vlor_dvngo := r2.vlor_ttal; -- Devengos
              elsif r2.clse_cncpto = 2 then
                v_vlor_dscnto := r2.vlor_ttal; -- Descuentos
              end if;
            end loop;

            v_vlor_pgdo := v_vlor_dvngo - v_vlor_dscnto;

            sitpr001('Registro en FI_LIQUIDACION_NOMINA', v_archvo);

            begin
              insert into FI_LIQUIDACION_NOMINA
                (id_priodo,
                 id_trcro,
                 cdgo_emprsa,
                 idntfcacion,
                 id_cntro_costo,
                 id_dependencia,
                 nivel,
                 grado,
                 salario,
                 vlor_dvngos,
                 vlor_dscntos,
                 vlor_nto_pgado,
                 id_bancaria,
                 nmro_cuenta,
                 fcha_ingreso,
                 fcha_retiro,
                 id_tipo_empleado,
                 id_fondo_pension,
                 id_fondo_salud,
                 id_fondo_riesgos,
                 id_fondo_cesantias,
                 nombrecompleto,
                 id_grupo_gestion,
                 id_establecimiento,
                 id_sede,
                 dias_trabajados,
                 id_centroeconomico,
                 usrio_rgstro,
                 id_ejecutora)
              values
                (p_id_prdo,
                 r1.id_trcro,
                 r1.Emprsa,
                 r1.identificacion,
                 r1.id_centro_costo,
                 r1.ID_DEPEDENCIA,
                 0,
                 r1.ID_GRADO_NIVEL,
                 v_vlor_slrio,
                 v_vlor_dvngo,
                 v_vlor_dscnto,
                 v_vlor_pgdo,
                 r1.id_cuenta_banco,
                 r1.cuenta_numero,
                 r1.FECHA_INGRESO,
                 r1.fecha_retiro,
                 r1.id_tipo_empleado,
                 r1.id_fondo_pension,
                 r1.id_eps,
                 r1.id_arl,
                 r1.id_fondo_cesantias,
                 r1.nmbre_cmplto,
                 r1.id_grupogestion,
                 0,
                 r1.id_sede,
                 v_dias_trbjdos,
                 0,
                 p_usrio_rgsto,
                 r1.id_ejctra);
            exception
              when others then
                sitpr001('Error registo FI_LIQUIDACION_NOMINA: ' ||
                         sqlcode || '-' || sqlerrm,
                         v_archvo);

                v_error       := true;
                v_mnsje_error := substr('Error registo FI_LIQUIDACION_NOMINA: ' ||
                                        sqlcode || '-' || sqlerrm,
                                        1,
                                        200);
                exit;
            end;

            if not v_error then

              sitpr001('Registro completo', v_archvo);
              v_mnsje_error := 'Procesado';
              v_prcso       := true;
            end if;
          end if;
        end if;
      end if;
    end loop;

    if not v_prcso then
      -- Hay error
      sitpr001('Error, no hubo procesamiento de novedades para tercero: ' ||
               p_id_trcro,
               v_archvo);

      if v_error then

        v_estdo := 'N';
        rollback;
      else

        v_mnsje_error := 'Tercero no cumple con parametros de procesamiento, no fue seleccionado';
      end if;
    else

      v_estdo := 'S';
      commit;
    end if;
  end if;

  -- Registrando auditoria
  begin
    insert into au_liquidaciones_novedad
      (id_trcro, id_prdo, fcha_prcso, estdo, obsrvcnes)
    values
      (p_id_trcro, p_id_prdo, sysdate, v_estdo, v_mnsje_error);
  exception
    when others then
      sitpr001('Error registo AU_LIQUIDACION_NOVEDAD: ' || sqlcode || '-' ||
               sqlerrm,
               v_archvo);
  end;

  commit;

  sitpr001('Saliendo de PRC_REGISTRO_LIQUIDACION_FINAL', v_archvo);
end;
