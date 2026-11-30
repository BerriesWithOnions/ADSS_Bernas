import { Link, Route, Routes } from 'react-router-dom';
import ListaObras from './pages/ListaObras.jsx';
import RegistrarObra from './pages/RegistrarObra.jsx';
import EditarObra from './pages/EditarObra.jsx';

export default function App() {
  return (
    <>
      <nav style={{ display: 'flex', gap: '1rem', padding: '1rem' }}>
        <Link to="/obras">Obras</Link>
        <Link to="/obras/nova">Registrar obra</Link>
      </nav>

      <Routes>
        <Route path="/" element={<ListaObras />} />
        <Route path="/obras" element={<ListaObras />} />
        <Route path="/obras/nova" element={<RegistrarObra />} />
        <Route path="/obras/:id/editar" element={<EditarObra />} />
        {/* TODO: /obras/:id -> DetalheObra (AT-69, do GB) */}
        <Route path="*" element={<h1>Página não encontrada</h1>} />
      </Routes>
    </>
  );
}