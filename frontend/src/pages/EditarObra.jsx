import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import MensagemErro from '../components/MensagemErro.jsx';
import { api, getUserId } from '../services/api.js';

const ROTULOS = {
  titulo: 'Título',
  tecnica: 'Técnica',
  alturaCm: 'Altura (cm)',
  larguraCm: 'Largura (cm)',
  profundidadeCm: 'Profundidade (cm)',
  dataCriacao: 'Data de criação',
};

const NUMERICOS = ['alturaCm', 'larguraCm', 'profundidadeCm'];

// O GET devolve snake_case (altura_cm); o PATCH espera camelCase (alturaCm).
function camposDaObra(obra) {
  const texto = (valor) => (valor == null ? '' : String(valor));

  return {
    titulo: texto(obra.titulo),
    tecnica: texto(obra.tecnica),
    alturaCm: texto(obra.altura_cm),
    larguraCm: texto(obra.largura_cm),
    profundidadeCm: texto(obra.profundidade_cm),
    dataCriacao: texto(obra.data_criacao).slice(0, 10),
  };
}

function mesmoValor(campo, antes, depois) {
  const a = String(antes).trim();
  const b = String(depois).trim();

  if (NUMERICOS.includes(campo) && a !== '' && b !== '') {
    return Number(a) === Number(b);
  }
  return a === b;
}

// Só envia o que o usuário realmente mudou.
function montarAlteracoes(originais, atuais) {
  const alteracoes = {};

  Object.keys(ROTULOS).forEach((campo) => {
    if (mesmoValor(campo, originais[campo], atuais[campo])) {
      return;
    }

    const valor = String(atuais[campo]).trim();
    alteracoes[campo] =
      NUMERICOS.includes(campo) && valor !== '' ? Number(valor) : valor;
  });

  return alteracoes;
}

export default function EditarObra() {
  const { id } = useParams();
  const navegar = useNavigate();

  const [obra, setObra] = useState(null);
  const [originais, setOriginais] = useState(null);
  const [campos, setCampos] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erroCarga, setErroCarga] = useState(null);
  const [erro, setErro] = useState(null);
  const [sucesso, setSucesso] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const [excluindo, setExcluindo] = useState(false);

  useEffect(() => {
    let ativo = true;

    async function carregar() {
      try {
        const dados = await api.detalharObra(id);
        if (ativo) {
          const iniciais = camposDaObra(dados);
          setObra(dados);
          setOriginais(iniciais);
          setCampos(iniciais);
        }
      } catch (e) {
        if (ativo) {
          setErroCarga(e);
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
  }, [id]);

  function atualizar(evento) {
    const { name, value } = evento.target;
    setCampos((anteriores) => ({ ...anteriores, [name]: value }));
    setSucesso(null);
  }

  async function salvar(evento) {
    evento.preventDefault();
    setErro(null);
    setSucesso(null);

    const alteracoes = montarAlteracoes(originais, campos);
    if (Object.keys(alteracoes).length === 0) {
      setSucesso('Nenhuma alteração para salvar.');
      return;
    }

    setSalvando(true);
    try {
      const resultado = await api.editarObra(id, alteracoes);

      // O texto salvo no banco vai sem espaços nas pontas; a tela acompanha.
      const salvos = {
        ...campos,
        titulo: campos.titulo.trim(),
        tecnica: campos.tecnica.trim(),
      };
      setCampos(salvos);
      setOriginais(salvos);
      setObra((anterior) => ({
        ...anterior,
        hash_conteudo: resultado.hashRegistro,
        status: resultado.status,
      }));

      const alterados = (resultado.camposAlterados ?? []).map(
        (campo) => ROTULOS[campo] ?? campo,
      );
      setSucesso(
        alterados.length > 0
          ? `Obra atualizada. Campos alterados: ${alterados.join(', ')}. O novo registro aguarda confirmação (${resultado.status}).`
          : 'Nenhuma alteração para salvar.',
      );
    } catch (e) {
      setErro(e);
    } finally {
      setSalvando(false);
    }
  }

  async function excluir() {
    const confirmou = window.confirm(
      'Excluir esta obra? Ela deixará de aparecer na lista.',
    );
    if (!confirmou) {
      return;
    }

    setErro(null);
    setSucesso(null);
    setExcluindo(true);
    try {
      await api.excluirObra(id);
      navegar('/obras');
    } catch (e) {
      setErro(e);
      setExcluindo(false);
    }
  }

  if (carregando) {
    return (
      <main style={{ padding: '1rem' }}>
        <p>Carregando...</p>
      </main>
    );
  }

  if (erroCarga) {
    return (
      <main className="page-container form-page">
        <div className="page-heading"><div><span className="eyebrow">ACERVO / REGISTRO</span><h1>Editar obra</h1><p>Atualize as informações do registro existente.</p></div></div>
        <MensagemErro erro={erroCarga} preferirMensagemDoServidor />
        <Link to="/obras">Voltar para a lista</Link>
      </main>
    );
  }

  // Só quem registrou a obra pode editá-la (o backend também confere: 403).
  const usuarioAtual = getUserId();
  const podeEditar = Boolean(usuarioAtual) && obra.registrado_por === usuarioAtual;

  let aviso = null;
  if (!usuarioAtual) {
    aviso = 'Nenhum usuário selecionado: escolha um ator para editar ou excluir.';
  } else if (!podeEditar) {
    aviso = 'Somente quem registrou a obra pode editá-la.';
  }

  return (
    <main className="page-container form-page">
      <div className="page-heading"><div><span className="eyebrow">ACERVO / REGISTRO</span><h1>Editar obra</h1><p>Atualize as informações do registro existente.</p></div></div>

      <dl style={{ display: 'grid', gap: '0.25rem' }}>
        <div>
          <dt>Protocolo</dt>
          <dd>{obra.protocolo ?? '-'}</dd>
        </div>
        <div>
          <dt>Artista</dt>
          <dd>{obra.artista}</dd>
        </div>
        <div>
          <dt>Status</dt>
          <dd>{obra.status}</dd>
        </div>
        <div>
          <dt>Hash do registro</dt>
          <dd style={{ wordBreak: 'break-all' }}>
            <code>{obra.hash_conteudo}</code>
          </dd>
        </div>
      </dl>

      {aviso && <p role="status">{aviso}</p>}
      <MensagemErro erro={erro} preferirMensagemDoServidor />
      {sucesso && <p role="status">{sucesso}</p>}

      <form onSubmit={salvar} className="art-form">
        <label>
          Título
          <input name="titulo" value={campos.titulo} onChange={atualizar} />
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

        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <button type="submit" disabled={salvando || excluindo || !podeEditar}>
            {salvando ? 'Salvando...' : 'Salvar'}
          </button>
          <Link to="/obras">Cancelar</Link>
          <button
            type="button"
            onClick={excluir}
            disabled={salvando || excluindo}
            style={{ marginLeft: 'auto' }}
          >
            {excluindo ? 'Excluindo...' : 'Excluir obra'}
          </button>
        </div>
      </form>
    </main>
  );
}
