BEGIN;

CREATE OR REPLACE FUNCTION public.registrar_obra_uc03(
    p_obra jsonb,
    p_arquivos jsonb
)
RETURNS text
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
    o public.obra;
    protocolo_criado text;
BEGIN
    o := jsonb_populate_record(NULL::public.obra, p_obra);

    INSERT INTO public.obra (
        id, titulo, artista, artista_id, titular_id, registrado_por,
        tecnica, altura_cm, largura_cm, profundidade_cm,
        data_criacao, ano_criacao, hash_conteudo, status
    )
    VALUES (
        o.id, o.titulo, o.artista, o.artista_id, o.titular_id,
        o.registrado_por, o.tecnica, o.altura_cm, o.largura_cm,
        o.profundidade_cm, o.data_criacao,
        extract(year FROM o.data_criacao), o.hash_conteudo, 'PENDENTE'
    )
    RETURNING protocolo INTO STRICT protocolo_criado;

    INSERT INTO public.arquivo_obra (
        obra_id, categoria, bucket, caminho_storage, nome_original,
        mime_type, tamanho_bytes, hash_arquivo
    )
    SELECT
        o.id, a.categoria, a.bucket, a.caminho_storage, a.nome_original,
        a.mime_type, a.tamanho_bytes, a.hash_arquivo
    FROM jsonb_populate_recordset(NULL::public.arquivo_obra, p_arquivos) AS a;

    INSERT INTO public.evento_auditoria (
        obra_id, usuario_id, acao, status, hash_referencia, detalhes
    )
    VALUES (
        o.id, o.registrado_por, 'REGISTRAR', 'PENDENTE',
        o.hash_conteudo, jsonb_build_object('protocolo', protocolo_criado)
    );

    RETURN protocolo_criado;
END;
$$;

REVOKE ALL ON FUNCTION public.registrar_obra_uc03(jsonb, jsonb)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.registrar_obra_uc03(jsonb, jsonb)
TO service_role;

COMMIT;