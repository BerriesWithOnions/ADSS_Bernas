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
        if (ativo) {
          setObras(dados ?? []);
        }
      } catch (e) {
        if (ativo) {
          setErro(e.message);
        }
      } finally {
        if (ativo) {
          setCarregando(false);
        }
      }
    }

    carregar();

    return () => {
      ativo = false;
    };
  }, []);

  return (
    <main style={{ padding: '1rem' }}>
      <h1>Lista de obras</h1>

      {carregando && <p>Carregando...</p>}

      {erro && <p role="alert">Erro: {erro}</p>}

      {!carregando && !erro && obras.length === 0 && (
        <p>Nenhuma obra registrada.</p>
      )}

      {!carregando && !erro && obras.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Protocolo</th>
              <th>Título</th>
              <th>Artista</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {obras.map((obra) => (
              <tr key={obra.id}>
                <td>{obra.protocolo ?? '-'}</td>
                <td>{obra.titulo}</td>
                <td>{obra.artista}</td>
                <td>
                  <Link to={`/obras/${obra.id}/editar`}>Editar</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}