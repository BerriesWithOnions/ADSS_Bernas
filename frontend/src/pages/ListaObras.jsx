import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';

function CapaObra({ obra }) {
  const [indisponivel, setIndisponivel] = useState(false);

  return (
    <Link to={`/obras/${obra.id}`} className="obra-capa" aria-label={`Detalhes de ${obra.titulo}`}>
      {indisponivel ? (
        <span className="obra-sem-imagem">Imagem indisponível</span>
      ) : (
        <img src={api.imagemObra(obra.id)} alt={`Imagem de ${obra.titulo}`}
          loading="lazy" onError={() => setIndisponivel(true)} />
      )}
    </Link>
  );
}

export default function ListaObras() {
  const [obras, setObras] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(null);

  useEffect(() => {
    let ativo = true;

    async function carregar() {
      try {
        const dados = await api.listarObras();
        if (ativo) setObras(dados ?? []);
      } catch (e) {
        if (ativo) setErro(e.message);
      } finally {
        if (ativo) setCarregando(false);
      }
    }

    carregar();
    return () => { ativo = false; };
  }, []);

  return (
    <main className="page-container">
      <div className="page-heading">
        <div>
          <span className="eyebrow">CONSULTA</span>
          <h1>Obras registradas</h1>
          <p>Consulte os registros e acesse os detalhes de cada obra.</p>
        </div>
        <Link className="primary-link" to="/obras/nova">Registrar obra</Link>
      </div>

      {carregando && <p className="state-message">Carregando obras...</p>}
      {erro && <p className="error-message" role="alert">Erro: {erro}</p>}
      {!carregando && !erro && obras.length === 0 && (
        <div className="empty-state"><div className="empty-icon" aria-hidden="true">◇</div><h2>Seu acervo começa aqui</h2><p>Nenhuma obra registrada.</p><Link className="primary-link" to="/obras/nova">+ Registrar primeira obra</Link></div>
      )}

      {!carregando && !erro && obras.length > 0 && (
        <div className="obras-galeria">
          {obras.map((obra) => (
            <article key={obra.id} className="obra-card">
              <CapaObra obra={obra} />
              <div className="obra-card-info">
                <div className="obra-card-meta">
                  <span className="eyebrow">{obra.protocolo ?? 'REGISTRO'}</span>
                  <span className="status-label">{obra.status ?? '-'}</span>
                </div>
                <h2>{obra.titulo}</h2>
                <p>{obra.artista ?? 'Artista não informado'}</p>
                <div className="obra-card-acoes">
                  <Link to={`/obras/${obra.id}`}>Detalhes</Link>
                  <Link to={`/obras/${obra.id}/editar`}>Editar</Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
