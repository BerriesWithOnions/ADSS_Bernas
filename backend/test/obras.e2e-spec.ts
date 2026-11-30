import { INestApplication } from '@nestjs/common';
import request from 'supertest';

import { criarApp } from './helpers/criar-app';
import {
  OBRA_A,
  OBRA_B,
  OBRA_C,
  OBRA_EXCLUIDA,
  OBRA_INEXISTENTE,
  USUARIOS,
  obrasSeed,
  usuariosSeed,
} from './dados';

// AT-75 - Testes de integracao dos endpoints de obras.
// Aplicacao real (rotas + guard + pipes + services); so o banco e simulado.

async function subir(extra: Record<string, any[]> = {}, opcoes = {}) {
  return criarApp(
    {
      usuario: usuariosSeed,
      obra: obrasSeed(),
      arquivo_obra: [],
      evento_auditoria: [],
      ...extra,
    },
    opcoes,
  );
}

describe('GET /health/db', () => {
  let app: INestApplication;
  afterEach(async () => app?.close());

  it('200 quando o banco responde', async () => {
    ({ app } = await subir());
    const res = await request(app.getHttpServer()).get('/health/db').expect(200);
    expect(res.body).toEqual({ status: 'ok', database: 'connected' });
  });

  it('503 quando o banco falha', async () => {
    ({ app } = await subir({}, { falharEm: ['usuario'] }));
    const res = await request(app.getHttpServer()).get('/health/db').expect(503);
    expect(res.body.message).toBe('Falha na consulta ao banco');
  });
});

describe('GET /obras (AT-55)', () => {
  let app: INestApplication;
  beforeEach(async () => ({ app } = await subir()));
  afterEach(async () => app.close());

  const get = (query = '') => request(app.getHttpServer()).get(`/obras${query}`);

  it('200 lista so obras nao excluidas, da mais recente para a mais antiga', async () => {
    const res = await get().expect(200);
    expect(res.body.map((o: any) => o.id)).toEqual([OBRA_C, OBRA_B, OBRA_A]);
    expect(res.body.map((o: any) => o.id)).not.toContain(OBRA_EXCLUIDA);
  });

  it('filtra por artistaId', async () => {
    const res = await get(`?artistaId=${USUARIOS.rafael}`).expect(200);
    expect(res.body.map((o: any) => o.id)).toEqual([OBRA_B]);
  });

  it('filtra por titulo (parcial e sem diferenciar maiusculas)', async () => {
    const res = await get('?titulo=aurora').expect(200);
    expect(res.body.map((o: any) => o.id)).toEqual([OBRA_C, OBRA_A]);
  });

  it('filtra por status', async () => {
    const res = await get('?status=PENDENTE').expect(200);
    expect(res.body.map((o: any) => o.id)).toEqual([OBRA_A]);
  });

  it('combina filtros', async () => {
    const res = await get(`?artistaId=${USUARIOS.marina}&status=CONFIRMADO`).expect(200);
    expect(res.body.map((o: any) => o.id)).toEqual([OBRA_C]);
  });

  it('200 com lista vazia quando nada corresponde', async () => {
    const res = await get('?titulo=inexistente').expect(200);
    expect(res.body).toEqual([]);
  });

  it('400 para artistaId que nao e UUID', async () => {
    await get('?artistaId=abc').expect(400);
  });

  it('400 para status invalido', async () => {
    const res = await get('?status=QUALQUER').expect(400);
    expect(res.body.message).toBe('Status inválido.');
  });

  it('nao exige X-User-Id (consulta publica)', async () => {
    await get().expect(200);
  });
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

  beforeEach(async () => {
    ({ app } = await subir({
      arquivo_obra: [
        { id: 'f1', obra_id: OBRA_A, categoria: 'imagem', nome_original: 'foto.png', hash_arquivo: 'a'.repeat(64) },
        { id: 'f2', obra_id: OBRA_A, categoria: 'comprovante_titularidade', nome_original: 'prova.pdf', hash_arquivo: 'b'.repeat(64) },
        { id: 'f3', obra_id: OBRA_B, categoria: 'imagem', nome_original: 'outra.png', hash_arquivo: 'c'.repeat(64) },
      ],
      evento_auditoria: [
        { id: 'e1', obra_id: OBRA_A, acao: 'REGISTRAR' },
      ],
    }));
  });
  afterEach(async () => app.close());

  const get = (id: string) => request(app.getHttpServer()).get(`/obras/${id}`);

  it('200 devolve a obra com seus arquivos e eventos', async () => {
    const res = await get(OBRA_A).expect(200);
    expect(res.body.id).toBe(OBRA_A);
    expect(res.body.titulo).toBe('Aurora Boreal');
    expect(res.body.arquivos).toHaveLength(2);
    expect(res.body.eventos).toHaveLength(1);
  });

  it('nao mistura arquivos de outras obras', async () => {
    const res = await get(OBRA_B).expect(200);
    expect(res.body.arquivos.map((a: any) => a.id)).toEqual(['f3']);
    expect(res.body.eventos).toEqual([]);
  });

  it('404 para obra inexistente', async () => {
    const res = await get(OBRA_INEXISTENTE).expect(404);
    expect(res.body.message).toBe('Obra não encontrada.');
  });

  it('404 para obra excluida logicamente', async () => {
    await get(OBRA_EXCLUIDA).expect(404);
  });

  it('400 para id que nao e UUID', async () => {
    await get('123').expect(400);
  });
});

describe('DELETE /obras/:id (AT-58 + AT-49)', () => {
  let app: INestApplication;
  let tabelas: Record<string, any[]>;

  beforeEach(async () => {
    const criado = await subir();
    app = criado.app;
    tabelas = criado.banco.tabelas;
  });
  afterEach(async () => app.close());

  const del = (id: string, usuario?: string) => {
    const req = request(app.getHttpServer()).delete(`/obras/${id}`);
    return usuario === undefined ? req : req.set('X-User-Id', usuario);
  };

  describe('permissao (403)', () => {
    it('sem o cabecalho X-User-Id', async () => {
      const res = await del(OBRA_A).expect(403);
      expect(res.body.message).toBe('Cabeçalho X-User-Id ausente.');
    });

    it('X-User-Id que nao e UUID', async () => {
      const res = await del(OBRA_A, 'abc').expect(403);
      expect(res.body.message).toBe('X-User-Id inválido.');
    });

    it('usuario inexistente', async () => {
      const res = await del(OBRA_A, OBRA_INEXISTENTE).expect(403);
      expect(res.body.message).toBe('Usuário não encontrado.');
    });

    it.each([
      ['COLECIONADOR', USUARIOS.colecionador],
      ['CERTIFICADOR', USUARIOS.certificador],
      ['ADMINISTRADOR', USUARIOS.admin],
    ])('perfil %s nao pode excluir', async (_perfil, id) => {
      await del(OBRA_A, id).expect(403);
      expect(tabelas.obra.find((o) => o.id === OBRA_A)!.excluida_em).toBeNull();
    });
  });

  it('204 para ARTISTA, e a exclusao e logica (a linha continua no banco)', async () => {
    await del(OBRA_A, USUARIOS.marina).expect(204);

    const linha = tabelas.obra.find((o) => o.id === OBRA_A)!;
    expect(linha).toBeDefined();
    expect(linha.excluida_em).not.toBeNull();
  });

  it('204 para GALERIA', async () => {
    await del(OBRA_B, USUARIOS.galeria).expect(204);
  });

  it('depois de excluida, a obra some do GET por id e da listagem', async () => {
    await del(OBRA_A, USUARIOS.marina).expect(204);

    await request(app.getHttpServer()).get(`/obras/${OBRA_A}`).expect(404);
    const lista = await request(app.getHttpServer()).get('/obras').expect(200);
    expect(lista.body.map((o: any) => o.id)).not.toContain(OBRA_A);
  });

  it('404 ao excluir obra inexistente', async () => {
    await del(OBRA_INEXISTENTE, USUARIOS.marina).expect(404);
  });

  it('404 ao excluir a mesma obra duas vezes', async () => {
    await del(OBRA_A, USUARIOS.marina).expect(204);
    await del(OBRA_A, USUARIOS.marina).expect(404);
  });

  it('400 para id invalido (com usuario autorizado)', async () => {
    await del('123', USUARIOS.marina).expect(400);
  });

  it('403 tem prioridade sobre 400: o guard roda antes da validacao do id', async () => {
    await del('123').expect(403);
  });
});


describe('GET /obras/:id/imagem', () => {
  let app: INestApplication;
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  let caminhos: string[];

  beforeEach(async () => {
    const contexto = await subir({
      arquivo_obra: [
        { id: 'f1', obra_id: OBRA_A, categoria: 'comprovante_titularidade', mime_type: 'image/png', bucket: 'obras', caminho_storage: 'prova.png', criado_em: '2026-01-01' },
        { id: 'f2', obra_id: OBRA_A, categoria: 'imagem', mime_type: 'image/png', bucket: 'obras', caminho_storage: 'foto.png', criado_em: '2026-01-02' },
        { id: 'f3', obra_id: OBRA_B, categoria: 'comprovante_titularidade', mime_type: 'image/png', bucket: 'obras', caminho_storage: 'outra-prova.png', criado_em: '2026-01-01' },
      ],
    });
    app = contexto.app;
    caminhos = [];
    contexto.banco.service.client.storage = {
      from: () => ({
        download: async (caminho: string) => {
          caminhos.push(caminho);
          return { data: new Blob([Uint8Array.from(png)]), error: null };
        },
      }),
    };
  });
  afterEach(async () => app.close());

  it('retorna a imagem e nunca o comprovante', async () => {
    const res = await request(app.getHttpServer()).get(`/obras/${OBRA_A}/imagem`)
      .expect(200).expect('Content-Type', 'image/png');
    expect(res.body).toEqual(png);
    expect(caminhos).toEqual(['foto.png']);
  });

  it('404 quando ha somente comprovante', async () => {
    await request(app.getHttpServer()).get(`/obras/${OBRA_B}/imagem`).expect(404);
    expect(caminhos).toEqual([]);
  });

  it('404 quando a obra foi excluida', async () => {
    await request(app.getHttpServer()).get(`/obras/${OBRA_EXCLUIDA}/imagem`).expect(404);
    expect(caminhos).toEqual([]);
  });
});
