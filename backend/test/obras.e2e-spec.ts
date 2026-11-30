import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { criarApp } from './helpers/criar-app';
import { OBRA_A, OBRA_B, OBRA_C, OBRA_EXCLUIDA, OBRA_INEXISTENTE, USUARIOS, obrasSeed, usuariosSeed } from './dados';

// AT-75: rotas, guards e services reais; somente o banco é simulado.
async function subir(extra: Record<string, any[]> = {}, opcoes = {}) {
  return criarApp({ usuario: usuariosSeed, obra: obrasSeed(), arquivo_obra: [], evento_auditoria: [], ...extra }, opcoes);
}

describe('GET /health/db', () => {
  let app: INestApplication;
  afterEach(async () => app?.close());
  it('200 quando o banco responde', async () => {
    ({ app } = await subir());
    const resposta = await request(app.getHttpServer()).get('/health/db').expect(200);
    expect(resposta.body).toEqual({ status: 'ok', database: 'connected' });
  });
  it('503 quando o banco falha', async () => {
    ({ app } = await subir({}, { falharEm: ['usuario'] }));
    const resposta = await request(app.getHttpServer()).get('/health/db').expect(503);
    expect(resposta.body.message).toBe('Falha na consulta ao banco');
  });
});

describe('GET /obras (AT-55)', () => {
  let app: INestApplication;
  beforeEach(async () => ({ app } = await subir()));
  afterEach(async () => app.close());
  const get = (query = '') => request(app.getHttpServer()).get(`/obras${query}`);
  it('lista somente obras não excluídas, da mais recente para a mais antiga', async () => {
    const resposta = await get().expect(200);
    expect(resposta.body.map((obra: any) => obra.id)).toEqual([OBRA_C, OBRA_B, OBRA_A]);
    expect(resposta.body.map((obra: any) => obra.id)).not.toContain(OBRA_EXCLUIDA);
  });
  it('filtra por artistaId', async () => {
    const resposta = await get(`?artistaId=${USUARIOS.rafael}`).expect(200);
    expect(resposta.body.map((obra: any) => obra.id)).toEqual([OBRA_B]);
  });
  it('filtra por título parcial sem diferenciar maiúsculas', async () => {
    const resposta = await get('?titulo=aurora').expect(200);
    expect(resposta.body.map((obra: any) => obra.id)).toEqual([OBRA_C, OBRA_A]);
  });
  it('filtra por status', async () => {
    const resposta = await get('?status=PENDENTE').expect(200);
    expect(resposta.body.map((obra: any) => obra.id)).toEqual([OBRA_A]);
  });
  it('combina filtros', async () => {
    const resposta = await get(`?artistaId=${USUARIOS.marina}&status=CONFIRMADO`).expect(200);
    expect(resposta.body.map((obra: any) => obra.id)).toEqual([OBRA_C]);
  });
  it('retorna lista vazia quando nada corresponde', async () => {
    const resposta = await get('?titulo=inexistente').expect(200);
    expect(resposta.body).toEqual([]);
  });
  it('400 para artistaId inválido', async () => { await get('?artistaId=abc').expect(400); });
  it('400 para status inválido', async () => {
    const resposta = await get('?status=QUALQUER').expect(400);
    expect(resposta.body.message).toBe('Status inválido.');
  });
  it('não exige X-User-Id (consulta pública)', async () => { await get().expect(200); });
});

describe('GET /obras (falha de banco)', () => {
  it('500 quando a consulta falha', async () => {
    const { app } = await subir({}, { falharEm: ['obra'] });
    await request(app.getHttpServer()).get('/obras').expect(500);
    await app.close();
  });
});

describe('GET /obras/:id (AT-56)', () => {
  let app: INestApplication;
  beforeEach(async () => ({ app } = await subir({
    arquivo_obra: [
      { id: 'f1', obra_id: OBRA_A, categoria: 'imagem', nome_original: 'foto.png', hash_arquivo: 'a'.repeat(64) },
      { id: 'f2', obra_id: OBRA_A, categoria: 'comprovante_titularidade', nome_original: 'prova.pdf', hash_arquivo: 'b'.repeat(64) },
      { id: 'f3', obra_id: OBRA_B, categoria: 'imagem', nome_original: 'outra.png', hash_arquivo: 'c'.repeat(64) },
    ],
    evento_auditoria: [{ id: 'e1', obra_id: OBRA_A, acao: 'REGISTRAR' }],
  })));
  afterEach(async () => app.close());
  const get = (id: string) => request(app.getHttpServer()).get(`/obras/${id}`);
  it('200 devolve obra, arquivos e eventos', async () => {
    const resposta = await get(OBRA_A).expect(200);
    expect(resposta.body.id).toBe(OBRA_A);
    expect(resposta.body.titulo).toBe('Aurora Boreal');
    expect(resposta.body.arquivos).toHaveLength(2);
    expect(resposta.body.eventos).toHaveLength(1);
  });
  it('não mistura arquivos de outras obras', async () => {
    const resposta = await get(OBRA_B).expect(200);
    expect(resposta.body.arquivos.map((arquivo: any) => arquivo.id)).toEqual(['f3']);
    expect(resposta.body.eventos).toEqual([]);
  });
  it('404 para obra inexistente', async () => {
    const resposta = await get(OBRA_INEXISTENTE).expect(404);
    expect(resposta.body.message).toBe('Obra não encontrada.');
  });
  it('404 para obra excluída logicamente', async () => { await get(OBRA_EXCLUIDA).expect(404); });
  it('400 para id inválido', async () => { await get('123').expect(400); });
});

describe('DELETE /obras/:id (AT-58 + AT-49)', () => {
  let app: INestApplication;
  let tabelas: Record<string, any[]>;
  beforeEach(async () => { const criado = await subir(); app = criado.app; tabelas = criado.banco.tabelas; });
  afterEach(async () => app.close());
  const del = (id: string, usuario?: string) => {
    const req = request(app.getHttpServer()).delete(`/obras/${id}`);
    return usuario === undefined ? req : req.set('X-User-Id', usuario);
  };
  it('403 sem X-User-Id', async () => {
    const resposta = await del(OBRA_A).expect(403);
    expect(resposta.body.message).toBe('Cabeçalho X-User-Id ausente.');
  });
  it('403 para X-User-Id inválido', async () => {
    const resposta = await del(OBRA_A, 'abc').expect(403);
    expect(resposta.body.message).toBe('X-User-Id inválido.');
  });
  it('403 para usuário inexistente', async () => {
    const resposta = await del(OBRA_A, OBRA_INEXISTENTE).expect(403);
    expect(resposta.body.message).toBe('Usuário não encontrado.');
  });
  it.each([['COLECIONADOR', USUARIOS.colecionador], ['CERTIFICADOR', USUARIOS.certificador], ['ADMINISTRADOR', USUARIOS.admin]])(
    '403 para perfil %s', async (_perfil, id) => {
      await del(OBRA_A, id).expect(403);
      expect(tabelas.obra.find((obra) => obra.id === OBRA_A)!.excluida_em).toBeNull();
    },
  );
  it('204 para ARTISTA e exclusão lógica', async () => {
    await del(OBRA_A, USUARIOS.marina).expect(204);
    const linha = tabelas.obra.find((obra) => obra.id === OBRA_A)!;
    expect(linha).toBeDefined();
    expect(linha.excluida_em).not.toBeNull();
  });
  it('204 para GALERIA', async () => { await del(OBRA_B, USUARIOS.galeria).expect(204); });
  it('obra excluída some do detalhe e da lista', async () => {
    await del(OBRA_A, USUARIOS.marina).expect(204);
    await request(app.getHttpServer()).get(`/obras/${OBRA_A}`).expect(404);
    const lista = await request(app.getHttpServer()).get('/obras').expect(200);
    expect(lista.body.map((obra: any) => obra.id)).not.toContain(OBRA_A);
  });
  it('404 ao excluir obra inexistente', async () => { await del(OBRA_INEXISTENTE, USUARIOS.marina).expect(404); });
  it('404 ao excluir duas vezes', async () => {
    await del(OBRA_A, USUARIOS.marina).expect(204);
    await del(OBRA_A, USUARIOS.marina).expect(404);
  });
  it('400 para id inválido com usuário autorizado', async () => { await del('123', USUARIOS.marina).expect(400); });
  it('403 do guard tem prioridade sobre 400 do id', async () => { await del('123').expect(403); });
});
