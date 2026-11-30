const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

// Onde o seletor de ator (AT-65, do GB) guarda o usuário escolhido.
const CHAVE_USER_ID = 'userId';

export function getUserId() {
  try {
    return localStorage.getItem(CHAVE_USER_ID);
  } catch {
    return null;
  }
}

export function setUserId(id) {
  try {
    localStorage.setItem(CHAVE_USER_ID, id);
  } catch {
    // sem localStorage: ignora
  }
}

// Erro com o status HTTP, para as telas mostrarem 400/403/404/409/422.
export class ApiError extends Error {
  constructor(status, message, body) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

async function request(caminho, { method = 'GET', body, headers = {} } = {}) {
  const cabecalhos = { ...headers };

  const userId = getUserId();
  if (userId) {
    cabecalhos['X-User-Id'] = userId;
  }

  // FormData (upload) já define o Content-Type sozinho; JSON precisa ser explícito.
  const ehFormData = body instanceof FormData;
  if (body && !ehFormData) {
    cabecalhos['Content-Type'] = 'application/json';
  }

  let resposta;
  try {
    resposta = await fetch(`${API_URL}${caminho}`, {
      method,
      headers: cabecalhos,
      body: body && !ehFormData ? JSON.stringify(body) : body,
    });
  } catch {
    throw new ApiError(0, 'Não foi possível conectar ao servidor.', null);
  }

  if (resposta.status === 204) {
    return null;
  }

  let dados = null;
  try {
    dados = await resposta.json();
  } catch {
    // resposta sem corpo JSON
  }

  if (!resposta.ok) {
    const mensagem = Array.isArray(dados?.message)
      ? dados.message.join(' ')
      : (dados?.message ?? 'Erro inesperado.');
    throw new ApiError(resposta.status, mensagem, dados);
  }

  return dados;
}

export const api = {
  listarObras: (filtros = {}) => {
    const params = new URLSearchParams(
      Object.entries(filtros).filter(([, v]) => v),
    );
    const consulta = params.toString();
    return request(`/obras${consulta ? `?${consulta}` : ''}`);
  },
  imagemObra: (id) => `${API_URL}/obras/${encodeURIComponent(id)}/imagem`,
  detalharObra: (id) => request(`/obras/${id}`),
  registrarObra: (formData) =>
    request('/obras', { method: 'POST', body: formData }),
  editarObra: (id, dados) =>
    request(`/obras/${id}`, { method: 'PATCH', body: dados }),
  excluirObra: (id) => request(`/obras/${id}`, { method: 'DELETE' }),
};