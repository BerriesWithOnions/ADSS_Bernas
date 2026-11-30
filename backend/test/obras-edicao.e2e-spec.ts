import { INestApplication } from '@nestjs/common';
import { createHash } from 'node:crypto';
import request from 'supertest';

import { HashService } from '../src/hash/hash.service';
import { montarPayloadHash } from '../src/obras/obra-hash';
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

// AT-75 (parte 2) - Testes de integracao do PATCH /obras/:id (AT-57).
// Aplicacao real (rotas + guard + ValidationPipe + services + auditoria);
// so o banco e simulado, com a restricao UNIQUE de obra.hash_conteudo.

const hashService = new HashService();

async function subir(extra: Record<string, any[]> = {}, opcoes = {}) {
  return criarApp(
    {
      usuario: usuariosSeed,
      obra: obrasSeed(),
      arquivo_obra: [],
      evento_auditoria: [],
      ...extra,
    },
    { unicos: { obra: ['hash_conteudo'] }, ...opcoes },
  );
}

const obraDoSeed = (id: string) => obrasSeed().find((o) => o.id === id)!;

// Hash que o backend deve calcular (RN-005), montado com a mesma funcao do POST.
function hashEsperado(
  obra: Record<string, any>,
  mudancas: Record<string, unknown> = {},
  arquivos: string[] = [],
) {
  const m = { ...obra, ...mudancas };
  return hashService.gerarHashJson(
    montarPayloadHash(
      {
        titulo: m.titulo,
        artistaId: m.artista_id,
        tecnica: m.tecnica,
        alturaCm: m.altura_cm,
        larguraCm: m.largura_cm,
        profundidadeCm: m.profundidade_cm,
        dataCriacao: m.data_criacao,
        titularId: m.titular_id,
      },
      arquivos,
    ),
  );
}

// Mensagens do ValidationPipe vem em lista; as das regras de negocio em texto.
const mensagens = (corpo: any): string[] => [].concat(corpo.message);

describe('PATCH /obras/:id (AT-57)', () => {
  let app: INestApplication;
  let tabelas: Record<string, any[]>;

  beforeEach(async () => {
    ({ app, banco: { tabelas } } = (await subir()) as any);
  });
  afterEach(async () => app.close());

  const patch = (id: string, corpo: object, usuario?: string) => {
    const req = request(app.getHttpServer()).patch(`/obras/${id}`).send(corpo);
    return usuario === undefined ? req : req.set('X-User-Id', usuario);
  };
  const obraNoBanco = (id: string) => tabelas.obra.find((o) => o.id === id)!;
  const eventos = () => tabelas.evento_auditoria;

  describe('permissao (403)', () => {
    it('sem o cabecalho X-User-Id', async () => {
      const res = await patch(OBRA_A, { titulo: 'Novo' }).expect(403);
      expect(res.body.message).toBe('Cabeçalho X-User-Id ausente.');
    });

    it('usuario inexistente', async () => {
      await patch(OBRA_A, { titulo: 'Novo' }, OBRA_INEXISTENTE).expect(403);
    });

    it.each([
      ['COLECIONADOR', USUARIOS.colecionador],
      ['CERTIFICADOR', USUARIOS.certificador],
      ['ADMINISTRADOR', USUARIOS.admin],
    ])('perfil %s nao pode editar', async (_perfil, id) => {
      await patch(OBRA_A, { titulo: 'Novo' }, id).expect(403);
      expect(obraNoBanco(OBRA_A).titulo).toBe('Aurora Boreal');
    });

    it('ARTISTA que nao registrou a obra nao pode editar (e nada muda)', async () => {
      const res = await patch(OBRA_A, { titulo: 'Invadida' }, USUARIOS.rafael).expect(403);

      expect(res.body.message).toBe('Somente quem registrou a obra pode editá-la.');
      expect(obraNoBanco(OBRA_A)).toEqual(obraDoSeed(OBRA_A));
      expect(eventos()).toHaveLength(0);
    });

    it('o guard roda antes da validacao: 403 tem prioridade sobre 400', async () => {
      await patch('123', {}).expect(403);
    });
  });

  describe('validacao (400)', () => {
    const editar = (corpo: object) => patch(OBRA_A, corpo, USUARIOS.marina);

    it('id que nao e UUID', async () => {
      await patch('123', { titulo: 'x' }, USUARIOS.marina).expect(400);
    });

    it('corpo sem nenhum campo', async () => {
      const res = await editar({}).expect(400);
      expect(res.body.message).toBe('Informe ao menos um campo para atualizar.');
    });

    it.each([
      ['titulo vazio', { titulo: '' }, 'O título da obra não pode ficar vazio.'],
      ['titulo so com espacos', { titulo: '   ' }, 'O título da obra não pode ficar vazio.'],
      ['tecnica vazia', { tecnica: ' ' }, 'A técnica da obra não pode ficar vazia.'],
      ['altura zero', { alturaCm: 0 }, 'alturaCm deve ser maior que zero.'],
      ['largura negativa', { larguraCm: -5 }, 'larguraCm deve ser maior que zero.'],
      ['profundidade texto', { profundidadeCm: 'abc' }, 'Informe um número válido para profundidadeCm.'],
      ['data em outro formato', { dataCriacao: '01/05/2026' }, 'Informe a data de criação no formato AAAA-MM-DD.'],
      ['data inexistente', { dataCriacao: '2026-02-31' }, 'Informe uma data de criação válida.'],
    ])('%s', async (_nome, corpo, mensagem) => {
      const res = await editar(corpo).expect(400);
      expect(mensagens(res.body)).toContain(mensagem);
      expect(obraNoBanco(OBRA_A)).toEqual(obraDoSeed(OBRA_A));
      expect(eventos()).toHaveLength(0);
    });

    it.each(['artistaId', 'titularId', 'status', 'hashConteudo'])(
      'campo nao editavel "%s" e recusado',
      async (campo) => {
        const res = await editar({ [campo]: USUARIOS.rafael }).expect(400);
        expect(mensagens(res.body)).toContain(`property ${campo} should not exist`);
        expect(obraNoBanco(OBRA_A)).toEqual(obraDoSeed(OBRA_A));
      },
    );
  });

  describe('404', () => {
    it('obra inexistente', async () => {
      const res = await patch(OBRA_INEXISTENTE, { titulo: 'x' }, USUARIOS.marina).expect(404);
      expect(res.body.message).toBe('Obra não encontrada.');
    });

    it('obra excluida logicamente', async () => {
      await patch(OBRA_EXCLUIDA, { titulo: 'x' }, USUARIOS.marina).expect(404);
    });
  });

  describe('edicao com sucesso (200)', () => {
    it('altera o titulo, recalcula o hash e deixa o registro PENDENTE', async () => {
      const res = await patch(OBRA_A, { titulo: 'Aurora Nova' }, USUARIOS.marina).expect(200);

      const esperado = hashEsperado(obraDoSeed(OBRA_A), { titulo: 'Aurora Nova' });
      expect(res.body).toMatchObject({
        id: OBRA_A,
        camposAlterados: ['titulo'],
        status: 'PENDENTE',
        hashRegistro: esperado,
      });
      expect(res.body.hashRegistro).not.toBe(obraDoSeed(OBRA_A).hash_conteudo);

      const linha = obraNoBanco(OBRA_A);
      expect(linha.titulo).toBe('Aurora Nova');
      expect(linha.hash_conteudo).toBe(esperado);
      expect(linha.status).toBe('PENDENTE');
      expect(linha.atualizado_em).not.toBe(obraDoSeed(OBRA_A).atualizado_em);
    });

    it('o hash e o SHA-256 do JSON canonico (conferido sem usar o HashService)', async () => {
      await patch(OBRA_A, { titulo: 'Aurora Nova' }, USUARIOS.marina).expect(200);

      const o = obraDoSeed(OBRA_A);
      // JSON canonico: chaves em ordem alfabetica, sem espacos
      const canonico = JSON.stringify({
        alturaCm: o.altura_cm,
        arquivos: [],
        artistaId: o.artista_id,
        dataCriacao: o.data_criacao,
        larguraCm: o.largura_cm,
        profundidadeCm: o.profundidade_cm,
        tecnica: o.tecnica,
        titularId: o.titular_id,
        titulo: 'Aurora Nova',
      });
      const manual = createHash('sha256').update(canonico, 'utf8').digest('hex');

      expect(obraNoBanco(OBRA_A).hash_conteudo).toBe(manual);
    });

    it('salva o texto sem espacos nas pontas', async () => {
      await patch(OBRA_A, { titulo: '  Aurora Nova  ' }, USUARIOS.marina).expect(200);
      expect(obraNoBanco(OBRA_A).titulo).toBe('Aurora Nova');
    });

    it('aceita varios campos; numero em texto vira numero; data atualiza o ano', async () => {
      const res = await patch(
        OBRA_A,
        { alturaCm: '55.5', larguraCm: 80, dataCriacao: '2025-03-10' },
        USUARIOS.marina,
      ).expect(200);

      expect(res.body.camposAlterados.sort()).toEqual(['alturaCm', 'dataCriacao', 'larguraCm']);

      const linha = obraNoBanco(OBRA_A);
      expect(linha.altura_cm).toBe(55.5);
      expect(linha.largura_cm).toBe(80);
      expect(linha.data_criacao).toBe('2025-03-10');
      expect(linha.ano_criacao).toBe(2025);
    });

    it('so conta como alterado o que realmente mudou', async () => {
      const res = await patch(
        OBRA_A,
        { titulo: 'Aurora Boreal', tecnica: 'Aquarela' },
        USUARIOS.marina,
      ).expect(200);

      expect(res.body.camposAlterados).toEqual(['tecnica']);
    });

    it('enviar os mesmos valores nao muda nada: sem novo hash, sem evento', async () => {
      const res = await patch(
        OBRA_A,
        { titulo: 'Aurora Boreal', alturaCm: 50 },
        USUARIOS.marina,
      ).expect(200);

      expect(res.body.camposAlterados).toEqual([]);
      expect(res.body.hashRegistro).toBe(obraDoSeed(OBRA_A).hash_conteudo);
      expect(obraNoBanco(OBRA_A)).toEqual(obraDoSeed(OBRA_A));
      expect(eventos()).toHaveLength(0);
    });

    it('quem registrou pode editar mesmo sendo GALERIA (obra do artista, registrada pela galeria)', async () => {
      await patch(OBRA_C, { titulo: 'Aurora Revisada' }, USUARIOS.galeria).expect(200);
      expect(obraNoBanco(OBRA_C).titulo).toBe('Aurora Revisada');
    });

    it('o artista da obra, se nao foi quem registrou, nao edita (403)', async () => {
      // OBRA_C: artista = Marina, registrada pela galeria
      await patch(OBRA_C, { titulo: 'x' }, USUARIOS.marina).expect(403);
    });

    it('o hash e deterministico: voltar ao mesmo conteudo da o mesmo hash', async () => {
      const h1 = (await patch(OBRA_A, { titulo: 'Outro' }, USUARIOS.marina).expect(200)).body.hashRegistro;
      await patch(OBRA_A, { titulo: 'Aurora Boreal' }, USUARIOS.marina).expect(200);
      const h3 = (await patch(OBRA_A, { titulo: 'Outro' }, USUARIOS.marina).expect(200)).body.hashRegistro;

      expect(h3).toBe(h1);
    });

    it('nao altera as outras obras', async () => {
      await patch(OBRA_A, { titulo: 'Aurora Nova' }, USUARIOS.marina).expect(200);
      expect(obraNoBanco(OBRA_B)).toEqual(obraDoSeed(OBRA_B));
      expect(obraNoBanco(OBRA_C)).toEqual(obraDoSeed(OBRA_C));
    });
  });

  describe('evento de auditoria (AT-63)', () => {
    it('grava um evento EDITAR PENDENTE com o hash novo e o antes/depois', async () => {
      const res = await patch(OBRA_A, { titulo: 'Aurora Nova' }, USUARIOS.marina).expect(200);

      expect(eventos()).toHaveLength(1);
      expect(eventos()[0]).toMatchObject({
        obra_id: OBRA_A,
        usuario_id: USUARIOS.marina,
        acao: 'EDITAR',
        status: 'PENDENTE',
        hash_referencia: res.body.hashRegistro,
        detalhes: {
          camposAlterados: ['titulo'],
          antes: { titulo: 'Aurora Boreal' },
          depois: { titulo: 'Aurora Nova' },
          hashAnterior: obraDoSeed(OBRA_A).hash_conteudo,
        },
      });
    });

    it('cada edicao real gera um novo evento (a trilha so cresce)', async () => {
      await patch(OBRA_A, { titulo: 'Um' }, USUARIOS.marina).expect(200);
      await patch(OBRA_A, { titulo: 'Dois' }, USUARIOS.marina).expect(200);

      expect(eventos().map((e) => e.acao)).toEqual(['EDITAR', 'EDITAR']);
    });

    it('o evento aparece no detalhe da obra (GET /obras/:id)', async () => {
      await patch(OBRA_A, { titulo: 'Aurora Nova' }, USUARIOS.marina).expect(200);

      const res = await request(app.getHttpServer()).get(`/obras/${OBRA_A}`).expect(200);
      expect(res.body.titulo).toBe('Aurora Nova');
      expect(res.body.eventos).toHaveLength(1);
      expect(res.body.eventos[0].acao).toBe('EDITAR');
    });
  });
});

describe('PATCH /obras/:id - hash com arquivos (RN-005)', () => {
  it('o hash inclui os hashes dos arquivos da obra, em ordem alfabetica', async () => {
    const hashes = ['f'.repeat(64), 'a'.repeat(64)]; // fora de ordem de proposito
    const { app, banco } = await subir({
      arquivo_obra: [
        { id: 'f1', obra_id: OBRA_A, hash_arquivo: hashes[0] },
        { id: 'f2', obra_id: OBRA_A, hash_arquivo: hashes[1] },
        { id: 'f3', obra_id: OBRA_B, hash_arquivo: 'c'.repeat(64) }, // de outra obra
      ],
    });

    await request(app.getHttpServer())
      .patch(`/obras/${OBRA_A}`)
      .set('X-User-Id', USUARIOS.marina)
      .send({ titulo: 'Aurora Nova' })
      .expect(200);

    const comArquivosDaObra = hashEsperado(obraDoSeed(OBRA_A), { titulo: 'Aurora Nova' }, hashes);
    const semArquivos = hashEsperado(obraDoSeed(OBRA_A), { titulo: 'Aurora Nova' }, []);
    const linha = banco.tabelas.obra.find((o: any) => o.id === OBRA_A)!;

    expect(linha.hash_conteudo).toBe(comArquivosDaObra);
    expect(linha.hash_conteudo).not.toBe(semArquivos);
    await app.close();
  });
});

describe('PATCH /obras/:id - hash duplicado (409, RN-005)', () => {
  it('409 quando o novo hash ja pertence a outra obra; nada e gravado', async () => {
    const duplicado = hashEsperado(obraDoSeed(OBRA_A), { titulo: 'Titulo Duplicado' });
    const obras = obrasSeed();
    obras.find((o) => o.id === OBRA_B)!.hash_conteudo = duplicado;

    const { app, banco } = await subir({ obra: obras });

    const res = await request(app.getHttpServer())
      .patch(`/obras/${OBRA_A}`)
      .set('X-User-Id', USUARIOS.marina)
      .send({ titulo: 'Titulo Duplicado' })
      .expect(409);

    expect(res.body.message).toBe(
      'Já existe uma obra registrada com estes mesmos dados (hash duplicado).',
    );
    expect(banco.tabelas.obra.find((o: any) => o.id === OBRA_A)).toEqual(obraDoSeed(OBRA_A));
    expect(banco.tabelas.evento_auditoria).toHaveLength(0);
    await app.close();
  });
});

describe('PATCH /obras/:id - falhas de infraestrutura (500)', () => {
  it('500 quando a consulta da obra falha', async () => {
    const { app } = await subir({}, { falharEm: ['obra'] });

    const res = await request(app.getHttpServer())
      .patch(`/obras/${OBRA_A}`)
      .set('X-User-Id', USUARIOS.marina)
      .send({ titulo: 'x' });

    // a consulta de usuario do guard nao falha; a da obra sim
    expect(res.status).toBe(500);
    expect(res.body.message).toBe('Falha ao consultar a obra.');
    await app.close();
  });

  it('se o evento de auditoria falhar, a edicao e desfeita e a resposta e 500', async () => {
    const { app, banco } = await subir({}, { falharEm: ['evento_auditoria'] });

    const res = await request(app.getHttpServer())
      .patch(`/obras/${OBRA_A}`)
      .set('X-User-Id', USUARIOS.marina)
      .send({ titulo: 'Nao Deve Persistir' })
      .expect(500);

    expect(res.body.message).toBe('Não foi possível registrar o evento de auditoria.');

    const linha = banco.tabelas.obra.find((o: any) => o.id === OBRA_A)!;
    const original = obraDoSeed(OBRA_A);
    expect(linha.titulo).toBe(original.titulo);
    expect(linha.hash_conteudo).toBe(original.hash_conteudo);
    expect(linha.status).toBe(original.status);
    expect(linha.atualizado_em).toBe(original.atualizado_em);
    await app.close();
  });
});
