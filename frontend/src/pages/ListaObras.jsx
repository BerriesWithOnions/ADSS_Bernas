import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';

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
        <div className="table-wrapper">
          <table className="works-table">
            <thead>
              <tr>
                <th>Protocolo</th>
                <th>Título</th>
                <th>Artista</th>
                <th>Status</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {obras.map((obra) => (
                <tr key={obra.id}>
                  <td>{obra.protocolo ?? '-'}</td>
                  <td>{obra.titulo}</td>
                  <td>{obra.artista ?? '-'}</td>
                  <td><span className="status-label">{obra.status ?? '-'}</span></td>
                  <td className="table-actions">
                    <Link to={`/obras/${obra.id}`}>Detalhes</Link>
                    <Link to={`/obras/${obra.id}/editar`}>Editar</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
