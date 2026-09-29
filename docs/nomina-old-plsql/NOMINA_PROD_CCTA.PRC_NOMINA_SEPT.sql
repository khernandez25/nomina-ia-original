procedure PRC_NOMINA_SEPT(P_CEDULA            IN VARCHAR2,
                                                   p_crsor_generar     out sys_refcursor,
                                                   p_descuentos_varios out sys_refcursor) is

  CURSOR C0(R_CEDULA NUMBER) IS
         SELECT * FROM NOMINA_SEPT N WHERE N.CEDULA = R_CEDULA;
         
   V_SALUD_PATRONO NUMBER := 0;
   V_PENSION_PATRONO NUMBER := 0;
   V_CAJA            NUMBER := 0;
   V_RIESGO          NUMBER := 0;
   V_SENA            NUMBER := 0;
   V_ESAP            NUMBER := 0;
   V_MEN             NUMBER := 0;
   V_ICBF            NUMBER := 0;

BEGIN
  

  FOR R0 IN C0(P_CEDULA) LOOP
      V_SALUD_PATRONO   := round((R0.SALARIOAPAGAR * 0.125) - R0.SALUDEMPLEADO);
      
      IF R0.PENSIONEMPLEADO > 0 THEN
         V_PENSION_PATRONO := round(R0.SALARIOAPAGAR * 0.16 - R0.PENSIONEMPLEADO);
      END IF;
      
      V_CAJA            := round(R0.SALARIOAPAGAR * 0.04);--21
      V_SENA            := round(R0.SALARIOAPAGAR * 0.005);--23
      V_ESAP            := round(R0.SALARIOAPAGAR * 0.005);--24
      V_MEN             := round(R0.SALARIOAPAGAR * 0.01);--31926
      V_ICBF            := round(R0.SALARIOAPAGAR * 0.03);--22
      V_RIESGO          := round(R0.SALARIOAPAGAR * 0.00522);--29
      
    --DEVENGADOS
    open p_crsor_generar for
    select 609 as id,
             'IBC ARL' as dscpcion,
             R0.SALARIOAPAGAR as vlor
        from dual
      union
    select 574 as id,
             'IBC EPS' as dscpcion,
             R0.SALARIOAPAGAR as vlor
        from dual
      union
    select 598 as id,
             'IBC CAJA' as dscpcion,
             R0.SALARIOAPAGAR as vlor
        from dual
      union
    select 29 as id,
             'RIESGO' as dscpcion,
             V_RIESGO as vlor
        from dual
      union
     select 22 as id,
             'ICBF' as dscpcion,
             V_ICBF as vlor
        from dual
      union
    select 31926 as id,
             'MEN' as dscpcion,
             V_MEN as vlor
        from dual
      union
    select 24 as id,
             'ESAP' as dscpcion,
             V_ESAP as vlor
        from dual
      union
    select 23 as id,
             'SENA' as dscpcion,
             V_SENA as vlor
        from dual
      union
    select 21 as id,
             'CAJA' as dscpcion,
             V_CAJA as vlor
        from dual
      union
     select 26 as id,
             'SALUD PATRONO' as dscpcion,
             V_SALUD_PATRONO as vlor
        from dual
      union
      select 27 as id,
             'PENSION PATRONO' as dscpcion,
             V_PENSION_PATRONO as vlor
        from dual
      union
      select 4 as id,
             'DIAS LABORADOS' as dscpcion,
             R0.DIASLABORADOS as vlor
        from dual
      union
      select 158 as id,
             'DIAS INCAPACIDAD' as dscpcion,
             R0.DIASINCAPACIDAD as vlor
        from dual
      union
       select 1 as id,
             'SALARIO' as dscpcion,
             R0.SALARIOAPAGAR as vlor
        from dual
      union
      select 9 as id,
             'AUX_TRANSPORTE' as dscpcion,
             R0.AUXILIODETRANSPORTE as vlor
        from dual
      union
      select 32041 as id,
             'SUBSIDIO_ALIMENTACION' as dscpcion,
             R0.SUBSIDIOALIMENTACION as vlor
        from dual
      union
      select 11 as id,
             'BONIFICACION_SERVICIOS' as dscpcion,
             R0.BONSERVINCAPC as vlor
        from dual
      union
      select 102 as id,
             'INCAPACIDAD POR ACCIDENTE LABORAL' as dscpcion,
             R0."INCAPACIDAD LABORAL" as vlor
        from dual
      union
      select 39 as id,
             'INCAPACIDAD GENERAL' as dscpcion,
             R0."INCAPACIDAD GENERAL" as vlor
        from dual
      union
      select 103 as id,
             'LICENCIA MATERNIDAD ' as dscpcion,
             R0."LICENCIA MATERNIDAD" as vlor
        from dual
        union
        select 32 as id,
             'SALARIO VAC' as dscpcion,
             R0.VACACINDEM as vlor
        from dual
       union
       select 247 as id,
             'PRIMA VAC' as dscpcion,
             R0.PRIMAVAC as vlor
        from dual
       union
      select 190 as id,
             'BONIF_RECREACION' as dscpcion,
             R0.BONRECR as vlor
        from dual
      union
      select 47 as id,
             'HORAS EXTRA' as dscpcion,
             R0.HORASEXTRAS as vlor
        from dual
      ;
        
    
    --DEDUCIDOS
    open p_descuentos_varios for
      select 13 as id,
             'SALUD' as dscpcion,
             R0.SALUDEMPLEADO as vlor
        from dual
      union
      select 14 as id,
             'PENSION' as dscpcion,
             R0.PENSIONEMPLEADO as vlor
        from dual
      union
      select 946 as id,
             'PENSIONESPORVENIR' as dscpcion,
             R0.PENSIONESPORVENIR as vlor
        from dual
      union
      select 15 as id,
             'FONDO DE SOLIDARIDAD' as dscpcion,
             R0.FONDODESOLIDARIDAD as vlor
        from dual
       union
      select 59 as id,
             'PLATAYA CUCUTA LTDA' as dscpcion,
             R0.PLATAYACUCUTALTDA as vlor
        from dual
        union
        select 63 as id,
             'BANCO AV VILLAS' as dscpcion,
             R0.BANCOAVVILLAS as vlor
        from dual
      union
      select 65 as id,
             'COOINTERSEG' as dscpcion,
             R0.COOINTERSEGLIBRANZA as vlor
        from dual
      union
      select 69 as id,
             'LIBRANZA COMFAORIENTE' as dscpcion,
             R0.COMFAORIENTE as vlor
        from dual
      union
      select 73 as id,
             'COOPSERP APORTES' as dscpcion,
             R0.COOPSERPAPORTES as vlor
        from dual
      union
      select 32051 as id,
             'COOPSERP CREDITOS' as dscpcion,
             R0.COOPSERPCREDITOS as vlor
        from dual
      union
      select 89 as id,
             'BANCO DAVIVIENDA' as dscpcion,
             R0.BANCODAVIVIENDA as vlor
        from dual
      union
      select 174 as id,
             'IFINORTE' as dscpcion,
             R0.IFINORTE as vlor
        from dual
      union
      select 259 as id,
             'BANCO AGRARIO' as dscpcion,
             R0.BANCOAGRARIO as vlor
        from dual
      union
      select 913 as id,
             'FOMANORT CREDITOS' as dscpcion,
             R0.FOMANORTCREDITOS as vlor
        from dual
      union
      select 307 as id,
             'FOMANORT APORTES' as dscpcion,
             R0.FOMANORTAPORTES as vlor
        from dual
      union
       select 366 as id,
             'SEGUROS BOLIVAR' as dscpcion,
             R0.SEGUROSBOLIVAR as vlor
        from dual
      union
       select 926 as id,
             'BANCO BOGOTA' as dscpcion,
             R0.BANCOBOGOTA as vlor
        from dual
      union
       select 931 as id,
             'LIBRANZA COOPERCAM' as dscpcion,
             R0.LIBRANZACOOPERCAM as vlor
        from dual
      union
       select 941 as id,
             'COOPTELECUC CREDITOS' as dscpcion,
             R0.COOPTELECUCCREDITOS as vlor
        from dual
      union
       select 32131 as id,
             'COOPTELECUC APORTES' as dscpcion,
             R0.COOPTELECUCAPORTES as vlor
        from dual
      union
      
       select 31850 as id,
             'BANCO PICHINCHA S.A.' as dscpcion,
             R0.BANCOPICHINCHASA as vlor
        from dual
      union
       select 32055 as id,
             'AGENCIA INTERMEDIARIA EN SEGUROS DE VIDA' as dscpcion,
             R0.AGENCIAINTERMEDIARIAENSEGUROSDEVIDA as vlor
        from dual
      union
        select 32068 as id,
             'FUNERARIA LOS OLIVOS' as dscpcion,
             R0.FUNERARIALOSOLIVOS as vlor
        from dual
      union
        select 32088 as id,
             'COOPFUTURO' as dscpcion,
             R0.COOPFUTURO as vlor
        from dual
      union
       select 32091 as id,
             'BANCO OCCIDENTE' as dscpcion,
             R0.BANCOOCCIDENTE as vlor
        from dual
      union
        select 32092 as id,
             'BANCO GNB SUDAMERIS SA' as dscpcion,
             R0.BANCOGNBSUDAMERISSA as vlor
        from dual
      union
       select 32093 as id,
             'FINANCIS S.A.S' as dscpcion,
             R0.FINANCISSAS as vlor
        from dual
      union
         select 32094 as id,
             'BANCO POPULAR' as dscpcion,
             R0.BANCOPOPULAR as vlor
        from dual
      union
      select 32095 as id,
             'BBVA SEGUROS DE VIDA' as dscpcion,
             R0.BBVASEGUROSDEVIDA as vlor
        from dual
      union
      select 32098 as id,
             'LA ASCENCION' as dscpcion,
             R0.LAASCENCION as vlor
        from dual
      union
      select 32099 as id,
             'SIDEM' as dscpcion,
             R0.SIDEM as vlor
        from dual
      union
      select 32100 as id,
             'SERPUCUCUTA' as dscpcion,
             R0.SERPUCUCUTA as vlor
        from dual
      union
      select 32101 as id,
             'SEMPULCUT' as dscpcion,
             R0.SEMPULCUT as vlor
        from dual
      union
      select 32102 as id,
             'SISEPAC' as dscpcion,
             R0.SISEPAC as vlor
        from dual
      union
      select 32103 as id,
             'UNIMERITO' as dscpcion,
             R0.UNIMERITO as vlor
        from dual
      union
      select 32105 as id,
             'COOBOLARQUI' as dscpcion,
             R0.COOBOLARQUI as vlor
        from dual
      union
      select 32108 as id,
             'LICOSER S.A.S' as dscpcion,
             R0.LICOSERSAS as vlor
        from dual
      union
      select 32109 as id,
             'LOPEZ SUAREZ' as dscpcion,
             R0.LOPEZSUAREZMARTIZAAHORROAFC as vlor
        from dual
      union
       select 32110 as id,
             'MIRYAM ZULAY' as dscpcion,
             R0.MIRYAMZULAYCARRILLOGARCIA as vlor
        from dual
      union
      select 32106 as id,
             'ELIANA PARADA' as dscpcion,
             R0.ELIANAPARADADAMARISEMBARGO as vlor
        from dual
      union
      select 32132 as id,
             'LUCY ESMIR CACERES PALLARES' as dscpcion,
             R0.LUCYESMIRCACERESPALLARESDCTOAUTORIZADO as vlor
        from dual
      union
      select 32111 as id,
             'SAMI' as dscpcion,
             R0.SAMI as vlor
        from dual
      union
      select 32107 as id,
             'EMBARGO ORDINARIO' as dscpcion,
             R0.EMBARGOORDINARIO as vlor
        from dual
      union
      select 258 as id,
             'RETENCION EN LA FUENTE 383' as dscpcion,
             R0.RETENCIONENLAFUENTE383 as vlor
        from dual;

  END LOOP;

EXCEPTION
  WHEN OTHERS THEN
    p_crsor_generar     := NULL;
    p_descuentos_varios := NULL;
END;
