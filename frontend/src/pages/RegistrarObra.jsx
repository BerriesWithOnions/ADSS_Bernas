import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api.js';
import MensagemErro from '../components/MensagemErro.jsx';

const CAMPOS_INICIAIS = {
  titulo: '',
  artistaId: '',
  titularId: '',
  tecnica: '',
  alturaCm: '',
  larguraCm: '',
  profundidadeCm: '',
  dataCriacao: '',
};

export default function RegistrarObra() {
  const [campos, setCampos] = useState(CAMPOS_INICIAIS);
  const [imagens, setImagens] = useState([]);
  const [provaTitularidade, setProvaTitularidade] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState(null);
  const [alertas, setAlertas] = useState([]);
  const navegar = useNavigate();

  function atualizar(evento) {
    const { name, value } = evento.target;
    setCampos((anteriores) => ({ ...anteriores, [name]: value }));
  }

    async function enviar(evento) {
    evento.preventDefault();
    setErro(null);
    setAlertas([]);

    if (imagens.length === 0) {
      setErro({ status: 400, message: 'Envie pelo menos uma imagem da obra.' });
      return;
    }
    if (!provaTitularidade) {
      setErro({ status: 400, message: 'Envie a prova de titularidade.' });
      return;
    }

    const formData = new FormData();
    Object.entries(campos).forEach(([nome, valor]) => {
      formData.append(nome, valor);
    });
    imagens.forEach((arquivo) => formData.append('imagens', arquivo));
    formData.append('provaTitularidade', provaTitularidade);

    setEnviando(true);
    try {
      const resposta = await api.registrarObra(formData);
      if (resposta?.alertas?.length > 0) {
        setAlertas(resposta.alertas);
        return;
      }
      navegar('/obras');
    } catch (e) {
      setErro(e);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="page-container form-page">
      <div className="page-heading"><div><span className="eyebrow">ACERVO / REGISTRO</span><h1>Registrar obra</h1><p>Adicione os dados da obra e os documentos de titularidade.</p></div></div>
      <MensagemErro erro={erro} alertas={alertas} />

      <form
        onSubmit={enviar}
        className="art-form"
      >
        <label>
          Título
          <input name="titulo" value={campos.titulo} onChange={atualizar} />
        </label>

        <label>
          ID do artista (UUID)
          <input
            name="artistaId"
            value={campos.artistaId}
            onChange={atualizar}
          />
        </label>

        <label>
          ID do titular (UUID)
          <input
            name="titularId"
            value={campos.titularId}
            onChange={atualizar}
          />
        </label>

        <label>
          Técnica
          <input name="tecnica" value={campos.tecnica} onChange={atualizar} />
        </label>

        <label>
          Altura (cm)
          <input
            name="alturaCm"
            type="number"
            step="any"
            value={campos.alturaCm}
            onChange={atualizar}
          />
        </label>

        <label>
          Largura (cm)
          <input
            name="larguraCm"
            type="number"
            step="any"
            value={campos.larguraCm}
            onChange={atualizar}
          />
        </label>

        <label>
          Profundidade (cm)
          <input
            name="profundidadeCm"
            type="number"
            step="any"
            value={campos.profundidadeCm}
            onChange={atualizar}
          />
        </label>

        <label>
          Data de criação
          <input
            name="dataCriacao"
            type="date"
            value={campos.dataCriacao}
            onChange={atualizar}
          />
        </label>

                <label>
          Imagens da obra (uma ou mais)
          <input
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => setImagens(Array.from(e.target.files))}
          />
        </label>

        {imagens.length > 0 && (
          <ul>
            {imagens.map((arquivo) => (
              <li key={arquivo.name}>{arquivo.name}</li>
            ))}
          </ul>
        )}

        <label>
          Prova de titularidade
          <input
            type="file"
            accept="image/*,application/pdf"
            onChange={(e) => setProvaTitularidade(e.target.files[0] ?? null)}
          />
        </label>

        {provaTitularidade && <p>Arquivo: {provaTitularidade.name}</p>}

        <button type="submit" disabled={enviando}>
          {enviando ? 'Enviando...' : 'Registrar'}
        </button>
      </form>
    </main>
  );
}