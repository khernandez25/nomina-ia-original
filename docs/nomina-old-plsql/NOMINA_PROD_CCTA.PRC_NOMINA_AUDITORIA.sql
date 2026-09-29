procedure PRC_NOMINA_auditoria(p_id_prdo       in number, -- Periodo Auditoria
                                                 p_tpo_adtria    in number, -- 1: General, 2: Solo Error
                                                 p_id_trcro      in number, -- Id tercero (No obligatorio)
                                                 p_crsor_slda    out sys_refcursor) is

v_archvo      varchar2(100);

begin
  v_archvo := 'PRC_NOMINA_auditoria_'||to_char(sysdate, 'yyyymmdd')||'.txt';

  sitpr001('Iniciando PRC_NOMINA_auditoria', v_archvo);

  sitpr001('Periodo: '||p_id_prdo||', tipo: '||p_tpo_adtria||',  tercero: '||p_id_trcro, v_archvo);




  if p_tpo_adtria = 1 then
    -- Todos
    sitpr001('Calculando auditoria general ', v_archvo);

    open p_crsor_slda
      for
        select a.*,
               t.Primer_Apellido||' '||t.Segundo_Apellido||' '||t.Primer_Nombre||' '||t.Segundo_Nombre nombre,
               (case
                  when a.vlor_dvngos <> a.clclo_dvngos then
                    'Diferencia en devengos'
                  else
                    null
                end) obsrvcion_dvngo,
                (case
                  when a.vlor_dscntos <> a.clclo_dscntos then
                    'Diferencia en descuentos'
                  else
                    null
                end) obsrvcion_dscnto
          from (
                select s.id_trcro, s.idntfcacion, s.salario,
                       nvl(s.vlor_dvngos,0) vlor_dvngos,
                       nvl(s.vlor_dscntos,0) vlor_dscntos,
                       s.vlor_nto_pgado,
                      -- Devengos
                      (select nvl(sum(d.valor_concepto),0) vlor_ttal
                         from fi_novedades d
                              join df_conceptos j on d.id_concepto = j.id and j.clse_cncpto = 1 --1: devengos, 2: deducido
                        where d.id_periodo = s.id_priodo and d.id_trcro = s.id_trcro) clclo_dvngos,
                      -- Descuentos
                      (select nvl(sum(d.valor_concepto),0) vlor_ttal
                         from fi_novedades d
                              join df_conceptos j on d.id_concepto = j.id and j.clse_cncpto = 2 --1: devengos, 2: deducido
                        where d.id_periodo = s.id_priodo and d.id_trcro = s.id_trcro) clclo_dscntos
                  from fi_liquidacion_nomina s
                 where s.id_priodo = p_id_prdo
                   and (s.id_trcro = p_id_trcro or nvl(p_id_trcro,0) = 0)
               ) a join fi_tercero t on a.id_trcro = t.id;

  elsif p_tpo_adtria = 2 then
    -- Todos
    sitpr001('Calculando auditoria con errroes', v_archvo);

    open p_crsor_slda
      for
        select a.*,
               t.Primer_Apellido||' '||t.Segundo_Apellido||' '||t.Primer_Nombre||' '||t.Segundo_Nombre nombre,
               (case
                  when a.vlor_dvngos <> a.clclo_dvngos then
                    'Diferencia en devengos'
                  else
                    null
                end) obsrvcion_dvngo,
                (case
                  when a.vlor_dscntos <> a.clclo_dscntos then
                    'Diferencia en descuentos'
                  else
                    null
                end) obsrvcion_dscnto
          from (
                select s.id_trcro, s.idntfcacion, s.salario,
                       nvl(s.vlor_dvngos,0) vlor_dvngos,
                       nvl(s.vlor_dscntos,0) vlor_dscntos,
                       s.vlor_nto_pgado,
                      -- Devengos
                      (select nvl(sum(d.valor_concepto),0) vlor_ttal
                         from fi_novedades d
                              join df_conceptos j on d.id_concepto = j.id and j.clse_cncpto = 1 --1: devengos, 2: deducido
                        where d.id_periodo = s.id_priodo and d.id_trcro = s.id_trcro) clclo_dvngos,
                      -- Descuentos
                      (select nvl(sum(d.valor_concepto),0) vlor_ttal
                         from fi_novedades d
                              join df_conceptos j on d.id_concepto = j.id and j.clse_cncpto = 2 --1: devengos, 2: deducido
                        where d.id_periodo = s.id_priodo and d.id_trcro = s.id_trcro) clclo_dscntos
                  from fi_liquidacion_nomina s
                 where s.id_priodo = p_id_prdo
                   and (s.id_trcro = p_id_trcro or nvl(p_id_trcro,0) = 0)
               ) a join fi_tercero t on a.id_trcro = t.id
         where ((a.vlor_dvngos <> a.clclo_dvngos) or
                (a.vlor_dscntos <> a.clclo_dscntos));

  else
    -- no definida
    sitpr001('Tipo de auditoria no definida', v_archvo);

    p_crsor_slda := null;
  end if;

  sitpr001('Finalizando PRC_NOMINA_auditoria', v_archvo);
end PRC_NOMINA_auditoria;

