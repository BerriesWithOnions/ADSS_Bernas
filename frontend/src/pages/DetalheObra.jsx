import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../services/api.js';

function formatarData(valor) {
  if (!valor) return 'Não informado';
  const data = new Date(valor);
  return Number.isNaN(data.getTime()) ? String(valor) : data.toLocaleString('pt-BR');
}

function Campo({ titulo, valor, amplo = false }) {
  const exibicao = valor === null || valor === undefined || valor === ''
    ? 'Não informado'
    : String(valor);

  return (
    <div className={`detail-field ${amplo ? 'detail-field-wide' : ''}`}>
      <span>{titulo}</span>
      <strong>{exibicao}</strong>
    </div>
  );
}

export default function DetalheObra() {
  const { id } = useParams();
  const [obra, setObra] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  useEffect(() => {
    let ativo = true;
    setCarregando(true);
    setErro('');
    setObra(null);

    api.detalharObra(id)
      .then((dados) => { if (ativo) setObra(dados); })
      .catch((e) => { if (ativo) setErro(e.message || 'Não foi possível carregar a obra.'); })
      .finally(() => { if (ativo) setCarregando(false); });

    return () => { ativo = false; };
  }, [id]);

  return (
    <main className="page-container">
      <div className="page-heading">
        <div>
          <span className="eyebrow">CONSULTA DE REGISTRO</span>
          <h1>Detalhes da obra</h1>
          <p>Dados do registro, arquivos associados e histórico de auditoria.</p>
        </div>
        <Link className="secondary-link" to="/obras">Voltar à lista</Link>
      </div>

      {carregando && <p className="state-message">Carregando detalhes...</p>}
      {erro && <p className="error-message" role="alert">{erro}</p>}

      {obra && !carregando && (
        <div className="detail-card">
          <div className="detail-title-row">
            <div>
              <span className="eyebrow">{obra.protocolo || 'REGISTRO'}</span>
              <h2>{obra.titulo || 'Obra sem título'}</h2>
            </div>
            <span className={`status-label ${String(obra.status || '').toLowerCase()}`}>
              {obra.status || 'Status não informado'}
            </span>
          </div>

          <section className="detail-section">
            <h3>Informações do registro</h3>
            <div className="detail-grid">
              <Campo titulo="Artista" valor={obra.artista} />
              <Campo titulo="ID do artista" valor={obra.artista_id} />
              <Campo titulo="Técnica" valor={obra.tecnica} />
              <Campo titulo="Ano de criação" valor={obra.ano_criacao} />
              <Campo titulo="Titular (ID)" valor={obra.titular_id} />
              <Campo titulo="Registrado por (ID)" valor={obra.registrado_por} />
              <Campo titulo="Criado em" valor={formatarData(obra.criado_em)} />
              <Campo titulo="Atualizado em" valor={formatarData(obra.atualizado_em)} />
              <Campo titulo="Hash do registro" valor={obra.hash_conteudo} amplo />
              <Campo titulo="Descrição" valor={obra.descricao} amplo />
            </div>
          </section>

          <section className="detail-section">
            <h3>Arquivos vinculados ({obra.arquivos?.length ?? 0})</h3>
            {!obra.arquivos?.length ? (
              <p className="muted-text">Nenhum arquivo associado.</p>
            ) : (
              <div className="related-list">
                {obra.arquivos.map((arquivo) => (
                  <article className="related-item" key={arquivo.id}>
                    <div>
                      <strong>{arquivo.nome_original || 'Arquivo sem nome'}</strong>
                      <span>{arquivo.categoria || 'Categoria não informada'} · {arquivo.mime_type || 'Tipo não informado'}</span>
                    </div>
                    <div className="related-meta">
                      <span>{arquivo.tamanho_bytes ?? '—'} bytes</span>
                      <code>{arquivo.hash_arquivo || 'Hash não informado'}</code>
                    </div>
                  </article>
                ))}
              </div>
            )}
            <p className="muted-text file-note">
              Esta tela apresenta os metadados dos arquivos. O download não está disponível nesta atividade.
            </p>
          </section>

          <section className="detail-section">
            <h3>Histórico de auditoria ({obra.eventos?.length ?? 0})</h3>
            {!obra.eventos?.length ? (
              <p className="muted-text">Nenhum evento de auditoria encontrado.</p>
            ) : (
              <ol className="event-list">
                {[...obra.eventos]
                  .sort((a, b) => new Date(b.criado_em || 0) - new Date(a.criado_em || 0))
                  .map((evento) => (
                    <li key={evento.id}>
                      <div className="event-heading">
                        <strong>{evento.acao || 'Evento'}</strong>
                        <span>{formatarData(evento.criado_em)}</span>
                      </div>
                      <p>Ator: {evento.usuario_id || 'Não informado'}</p>
                      {evento.detalhes && (
                        <pre>{JSON.stringify(evento.detalhes, null, 2)}</pre>
                      )}
                    </li>
                  ))}
              </ol>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
