const ESTILOS = {
  erro: { background: '#fdecea', border: '1px solid #f5c2c0', color: '#7a1c17' },
  alerta: { background: '#fff8e1', border: '1px solid #ffe08a', color: '#6b4e00' },
};

const TITULOS = {
  400: 'Dados inválidos',
  403: 'Sem permissão',
  409: 'Obra já registrada',
  422: 'Titularidade não comprovada',
};

const TEXTOS_PADRAO = {
  403: 'Seu perfil não pode registrar obras.',
  409: 'Esta obra já foi registrada.',
};

// erro: um ApiError (com .status e .message)
// alertas: lista de alertas do backend, ex.: [{ tipo: 'SEMELHANCA', obrasSemelhantes: [...] }]
export default function MensagemErro({
  erro,
  alertas = [],
  preferirMensagemDoServidor = false,
}) {
  if (!erro && alertas.length === 0) {
    return null;
  }

  const titulo = erro ? (TITULOS[erro.status] ?? 'Erro') : null;
  const texto = erro
    ? erro.status === 0
      ? erro.message
       : preferirMensagemDoServidor
        ? erro.message
        : (TEXTOS_PADRAO[erro.status] ?? erro.message)
    : null;

  return (
    <div style={{ display: 'grid', gap: '0.5rem', margin: '0.75rem 0' }}>
      {erro && (
        <div role="alert" style={{ ...ESTILOS.erro, padding: '0.75rem' }}>
          <strong>{titulo}</strong>
          <p style={{ margin: '0.25rem 0 0' }}>{texto}</p>
        </div>
      )}

      {alertas.map((alerta, indice) => (
        <div
          key={indice}
          role="status"
          style={{ ...ESTILOS.alerta, padding: '0.75rem' }}
        >
          {alerta.tipo === 'SEMELHANCA' ? (
            <>
              <strong>Obra semelhante encontrada</strong>
              <p style={{ margin: '0.25rem 0 0' }}>
                Este artista já tem obra com título parecido:
              </p>
              <ul>
                {(alerta.obrasSemelhantes ?? []).map((obra) => (
                  <li key={obra.id}>
                    {obra.titulo}
                    {obra.protocolo ? ` (${obra.protocolo})` : ''}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <strong>{alerta.mensagem ?? 'Atenção'}</strong>
          )}
        </div>
      ))}
    </div>
  );
}