import { useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes } from 'react-router-dom';
import ListaObras from './pages/ListaObras.jsx';
import RegistrarObra from './pages/RegistrarObra.jsx';
import EditarObra from './pages/EditarObra.jsx';
import DetalheObra from './pages/DetalheObra.jsx';
import { getUserId, setUserId } from './services/api.js';
import './App.css';

// IDs iguais aos usuários cadastrados em database/seed.sql.
const ATORES = [
  { id: '00000000-0000-4000-8000-000000000001', nome: 'Marina Alves', perfil: 'ARTISTA' },
  { id: '00000000-0000-4000-8000-000000000002', nome: 'Rafael Duarte', perfil: 'ARTISTA' },
  { id: '00000000-0000-4000-8000-000000000003', nome: 'Galeria Horizonte', perfil: 'GALERIA' },
  { id: '00000000-0000-4000-8000-000000000004', nome: 'Carlos Menezes', perfil: 'COLECIONADOR' },
  { id: '00000000-0000-4000-8000-000000000005', nome: 'Helena Prado', perfil: 'CERTIFICADOR' },
  { id: '00000000-0000-4000-8000-000000000006', nome: 'Administrador Teste', perfil: 'ADMINISTRADOR' },
];

function obterAtorInicial() {
  const salvo = getUserId();
  if (salvo && ATORES.some((ator) => ator.id === salvo)) return salvo;
  const inicial = ATORES[0].id;
  setUserId(inicial);
  return inicial;
}

export default function App() {
  const [atorId, setAtorId] = useState(obterAtorInicial);
  const ator = ATORES.find((item) => item.id === atorId) ?? ATORES[0];

  function trocarAtor(evento) {
    const novoId = evento.target.value;
    // Atualiza o localStorage imediatamente: o serviço da API lê esse valor
    // e envia o cabeçalho X-User-Id nas próximas requisições.
    setUserId(novoId);
    setAtorId(novoId);
  }

  return (
    <div className="app-layout">
      <header className="app-header">
        <Link className="brand" to="/obras">
          <span className="brand-mark" aria-hidden="true">A<span>G</span></span>
          <span>
            <strong>Autentificador de Galeria</strong>
            <small>Gerenciamento de obras de arte</small>
          </span>
        </Link>

        <nav className="main-nav" aria-label="Navegação principal">
          <NavLink to="/obras" end>Obras</NavLink>
          <NavLink to="/obras/nova">+ Registrar obra</NavLink>
        </nav>

        <label className="actor-picker">
          <span>Ator de demonstração</span>
          <select value={atorId} onChange={trocarAtor}>
            {ATORES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.nome} — {item.perfil}
              </option>
            ))}
          </select>
        </label>
      </header>

      <div className="actor-note">
        <strong>{ator.nome}</strong>
        <span>Perfil: {ator.perfil}</span>
        <details className="actor-id"><summary>ID do ator</summary><code>{ator.id}</code></details>
        <span className="actor-warning">
          Seletor para demonstração. Não substitui autenticação real.
        </span>
      </div>

      <Routes>
        <Route path="/" element={<Navigate replace to="/obras" />} />
        <Route path="/obras" element={<ListaObras />} />
        <Route path="/obras/nova" element={<RegistrarObra />} />
        <Route path="/obras/:id" element={<DetalheObra />} />
        <Route path="/obras/:id/editar" element={<EditarObra />} />
        <Route path="*" element={<h1 className="page-container">Página não encontrada</h1>} />
      </Routes>

      <footer className="app-footer">UC-03 · Ambiente acadêmico de demonstração</footer>
    </div>
  );
}
