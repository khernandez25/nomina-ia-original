PROCEDURE PRC_LQDCINES(P_JSON        IN CLOB,
                                         P_TPO_LQDCION IN VARCHAR2, --(V)ACACIONES, (T)ODO, (C)ESANTIAS, (PS)PRIMA SERVICIO, (PN)PRIMA NAVIDAD, (R)ETROACTIVO, BD(BONIFICACION POR DIRECION), (BG)BONIFICACION POR GESTION
                                         O_EXTSOS      OUT VARCHAR2,
                                         O_FLLDOS      OUT VARCHAR2) IS

  CURSOR C0(R_JSON CLOB) IS
    SELECT JT.P_ID_TRCRO,
           JT.P_ID_PRDO,
           JT.P_CDGO_PRDO,
           JT.P_USRIO_RGSTO,
           JT.P_FCHA_NVDAD,
           JT.P_TIPO
      FROM JSON_TABLE(R_JSON,
                      '$'
                      COLUMNS(P_ID_PRDO NUMBER PATH '$.p_id_prdo',
                              P_CDGO_PRDO VARCHAR2(20) PATH '$.p_cdgo_prdo',
                              P_USRIO_RGSTO VARCHAR2(20) PATH
                              '$.p_usrio_rgsto',
                              P_FCHA_NVDAD VARCHAR2(20) PATH '$.p_fcha_nvdad',
                              P_TIPO VARCHAR2(20) PATH '$.p_tipo',
                              NESTED PATH '$.p_id_trcro[*]'
                              COLUMNS(P_ID_TRCRO NUMBER PATH '$'))) JT;

  V_ERROR BOOLEAN;

BEGIN

  BEGIN
    DELETE FROM TEMP_LIQUIDACIONES;
  END;

  --PRELIQUIDAR TODO
  IF P_TPO_LQDCION = 'T' THEN
    FOR R0 IN C0(P_JSON) LOOP
      PRC_REGISTRO_LIQUIDACION_NVDAD(P_ID_TRCRO    => R0.P_ID_TRCRO,
                                     P_ID_PRDO     => R0.P_ID_PRDO,
                                     P_CDGO_PRDO   => R0.P_CDGO_PRDO,
                                     P_USRIO_RGSTO => R0.P_USRIO_RGSTO,
                                     P_FCHA_NVDAD  => R0.P_FCHA_NVDAD,
                                     O_ERROR       => V_ERROR);
    
      IF V_ERROR THEN
        INSERT INTO TEMP_LIQUIDACIONES
          (ID_TRCRO, VLDO)
        VALUES
          (R0.P_ID_TRCRO, 'N');
      ELSE
        INSERT INTO TEMP_LIQUIDACIONES
          (ID_TRCRO, VLDO)
        VALUES
          (R0.P_ID_TRCRO, 'S');
      END IF;
    END LOOP;
  
    BEGIN
      SELECT JSON_ARRAYAGG(JSON_OBJECT('ID_TRCRO' VALUE T.ID_TRCRO,
                                       'NMBRE' VALUE F.PRIMER_NOMBRE || ' ' ||
                                       F.PRIMER_APELLIDO) RETURNING CLOB) DATA
        INTO O_FLLDOS
        FROM TEMP_LIQUIDACIONES T
        JOIN FI_TERCERO F
          ON T.ID_TRCRO = F.ID
       WHERE T.VLDO = 'N';
    
      SELECT JSON_ARRAYAGG(T.ID_TRCRO) DATA
        INTO O_EXTSOS
        FROM TEMP_LIQUIDACIONES T
       WHERE T.VLDO = 'S';
    END;
  
    --PRELIQUIDAR PRIMA SERVICIO (JUNIO)
  ELSIF P_TPO_LQDCION = 'PS' THEN
    FOR R0 IN C0(P_JSON) LOOP
      PRC_REGISTRO_LIQUIDACION_PRIMA(P_ID_TRCRO    => R0.P_ID_TRCRO,
                                     P_ID_PRDO     => R0.P_ID_PRDO,
                                     P_CDGO_PRDO   => R0.P_CDGO_PRDO,
                                     P_USRIO_RGSTO => R0.P_USRIO_RGSTO,
                                     P_FCHA_NVDAD  => R0.P_FCHA_NVDAD,
                                     O_ERROR       => V_ERROR);
    
      IF V_ERROR THEN
        INSERT INTO TEMP_LIQUIDACIONES
          (ID_TRCRO, VLDO)
        VALUES
          (R0.P_ID_TRCRO, 'N');
      ELSE
        INSERT INTO TEMP_LIQUIDACIONES
          (ID_TRCRO, VLDO)
        VALUES
          (R0.P_ID_TRCRO, 'S');
      END IF;
    END LOOP;
  
    BEGIN
      SELECT JSON_ARRAYAGG(JSON_OBJECT('ID_TRCRO' VALUE T.ID_TRCRO,
                                       'NMBRE' VALUE F.PRIMER_NOMBRE || ' ' ||
                                       F.PRIMER_APELLIDO) RETURNING CLOB) DATA
        INTO O_FLLDOS
        FROM TEMP_LIQUIDACIONES T
        JOIN FI_TERCERO F
          ON T.ID_TRCRO = F.ID
       WHERE T.VLDO = 'N';
    
      SELECT JSON_ARRAYAGG(T.ID_TRCRO) DATA
        INTO O_EXTSOS
        FROM TEMP_LIQUIDACIONES T
       WHERE T.VLDO = 'S';
    END;
  
  ELSIF P_TPO_LQDCION = 'X' THEN
    FOR R0 IN C0(P_JSON) LOOP
      PRC_REGISTRO_LIQUIDACION_NOM_SPET(P_ID_TRCRO    => R0.P_ID_TRCRO,
                                           P_ID_PRDO     => R0.P_ID_PRDO,
                                           P_COD_PRDO    => R0.P_CDGO_PRDO,
                                           P_USRIO_RGSTO => R0.P_USRIO_RGSTO,
                                           P_FCHA_NVDAD  => R0.P_FCHA_NVDAD);
    
      IF V_ERROR THEN
        INSERT INTO TEMP_LIQUIDACIONES
          (ID_TRCRO, VLDO)
        VALUES
          (R0.P_ID_TRCRO, 'N');
      ELSE
        INSERT INTO TEMP_LIQUIDACIONES
          (ID_TRCRO, VLDO)
        VALUES
          (R0.P_ID_TRCRO, 'S');
      END IF;
    END LOOP;
  
    BEGIN
      SELECT JSON_ARRAYAGG(JSON_OBJECT('ID_TRCRO' VALUE T.ID_TRCRO,
                                       'NMBRE' VALUE F.PRIMER_NOMBRE || ' ' ||
                                       F.PRIMER_APELLIDO) RETURNING CLOB) DATA
        INTO O_FLLDOS
        FROM TEMP_LIQUIDACIONES T
        JOIN FI_TERCERO F
          ON T.ID_TRCRO = F.ID
       WHERE T.VLDO = 'N';
    
      SELECT JSON_ARRAYAGG(T.ID_TRCRO) DATA
        INTO O_EXTSOS
        FROM TEMP_LIQUIDACIONES T
       WHERE T.VLDO = 'S';
    END;
  
    --PRELIQUIDAR RETROACTIVO SALARIAL
  ELSIF P_TPO_LQDCION = 'R' THEN
    FOR R0 IN C0(P_JSON) LOOP
      PRC_REGISTRO_LIQUIDACION_RETROACTIVO(P_ID_TRCRO    => R0.P_ID_TRCRO,
                                           P_ID_PRDO     => R0.P_ID_PRDO,
                                           P_COD_PRDO    => R0.P_CDGO_PRDO,
                                           P_USRIO_RGSTO => R0.P_USRIO_RGSTO,
                                           P_FCHA_NVDAD  => R0.P_FCHA_NVDAD);
    
      IF V_ERROR THEN
        INSERT INTO TEMP_LIQUIDACIONES
          (ID_TRCRO, VLDO)
        VALUES
          (R0.P_ID_TRCRO, 'N');
      ELSE
        INSERT INTO TEMP_LIQUIDACIONES
          (ID_TRCRO, VLDO)
        VALUES
          (R0.P_ID_TRCRO, 'S');
      END IF;
    END LOOP;
  
    BEGIN
      SELECT JSON_ARRAYAGG(JSON_OBJECT('ID_TRCRO' VALUE T.ID_TRCRO,
                                       'NMBRE' VALUE F.PRIMER_NOMBRE || ' ' ||
                                       F.PRIMER_APELLIDO) RETURNING CLOB) DATA
        INTO O_FLLDOS
        FROM TEMP_LIQUIDACIONES T
        JOIN FI_TERCERO F
          ON T.ID_TRCRO = F.ID
       WHERE T.VLDO = 'N';
    
      SELECT JSON_ARRAYAGG(T.ID_TRCRO) DATA
        INTO O_EXTSOS
        FROM TEMP_LIQUIDACIONES T
       WHERE T.VLDO = 'S';
    END;
  
    --PRELIQUIDAR BONIFICACION POR DIRECCION O POR GESTION (SOLO PARA EL ALCALDE)
  ELSIF P_TPO_LQDCION = 'BD' OR P_TPO_LQDCION = 'BG' THEN
    FOR R0 IN C0(P_JSON) LOOP
      PRC_BNFCCION_POR_DRCCION_Y_GSTION(P_ID_TRCRO     => R0.P_ID_TRCRO,
                                        P_ID_PRDO      => R0.P_ID_PRDO,
                                        P_CDGO_PRDO    => R0.P_CDGO_PRDO,
                                        P_USRIO_RGSTO  => R0.P_USRIO_RGSTO,
                                        P_TPO_BNFCCION => P_TPO_LQDCION,
                                        O_ERROR        => V_ERROR);
    
      IF V_ERROR THEN
        INSERT INTO TEMP_LIQUIDACIONES
          (ID_TRCRO, VLDO)
        VALUES
          (R0.P_ID_TRCRO, 'N');
      ELSE
        INSERT INTO TEMP_LIQUIDACIONES
          (ID_TRCRO, VLDO)
        VALUES
          (R0.P_ID_TRCRO, 'S');
      END IF;
    END LOOP;
  
    BEGIN
      SELECT JSON_ARRAYAGG(JSON_OBJECT('ID_TRCRO' VALUE T.ID_TRCRO,
                                       'NMBRE' VALUE F.PRIMER_NOMBRE || ' ' ||
                                       F.PRIMER_APELLIDO) RETURNING CLOB) DATA
        INTO O_FLLDOS
        FROM TEMP_LIQUIDACIONES T
        JOIN FI_TERCERO F
          ON T.ID_TRCRO = F.ID
       WHERE T.VLDO = 'N';
    
      SELECT JSON_ARRAYAGG(T.ID_TRCRO) DATA
        INTO O_EXTSOS
        FROM TEMP_LIQUIDACIONES T
       WHERE T.VLDO = 'S';
    END;
  
  END IF;

END PRC_LQDCINES;
