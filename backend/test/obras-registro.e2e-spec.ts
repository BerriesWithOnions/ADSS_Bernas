import { INestApplication } from '@nestjs/common';
import request from 'supertest';

import { criarApp } from './helpers/criar-app';

import {
  USUARIOS,
  usuariosSeed,
  OBRA_INEXISTENTE,
} from './dados';

describe('POST /obras (AT-75)', () => {
  let app: INestApplication;
  let banco: Awaited<ReturnType<typeof criarApp>>['banco'];

  const imagem = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aJ1sAAAAASUVORK5CYII=',
    'base64',
  );

  const comprovante = Buffer.from(
    '%PDF-1.4\nComprovante de titularidade\n%%EOF',
  );

  const dadosValidos = {
    titulo: 'Paisagem ao Entardecer',
    artistaId: USUARIOS.marina,
    titularId: USUARIOS.marina,
    tecnica: 'Óleo sobre tela',
    alturaCm: '50',
    larguraCm: '70',
    profundidadeCm: '2',
    dataCriacao: '2026-01-10',
  };

  beforeEach(async () => {
    const criado = await criarApp({
      usuario: usuariosSeed,
      obra: [],
      arquivo_obra: [],
      evento_auditoria: [],
    });

    app = criado.app;
    banco = criado.banco;
  });

  afterEach(async () => {
    await app?.close();
  });

  function post(
    usuario: string | null = USUARIOS.marina,
    alteracoes: Record<string, string> = {},
    enviarImagem = true,
    enviarProva = true,
  ) {
    const req = request(app.getHttpServer())
      .post('/obras');

    if (usuario !== null) {
      req.set('X-User-Id', usuario);
    }

    const dados = {
      ...dadosValidos,
      ...alteracoes,
    };

    for (const [campo, valor] of Object.entries(dados)) {
      req.field(campo, valor);
    }

    if (enviarImagem) {
      req.attach('imagens', imagem, {
        filename: 'obra.png',
        contentType: 'image/png',
      });
    }

    if (enviarProva) {
      req.attach('provaTitularidade', comprovante, {
        filename: 'comprovante.pdf',
        contentType: 'application/pdf',
      });
    }

    return req;
  }

  describe('Cadastro válido (201)', () => {
    it('registra uma obra por um ARTISTA', async () => {
      const res = await post().expect(201);

      expect(res.body.id).toBeDefined();
      expect(res.body.protocolo).toBeTruthy();

      expect(res.body.hashRegistro)
        .toMatch(/^[a-f0-9]{64}$/);

      expect(res.body.status).toBe('PENDENTE');
      expect(res.body.alertas).toEqual([]);

      expect(banco.tabelas.obra).toHaveLength(1);
    });

    it('registra uma obra por uma GALERIA', async () => {
      await post(USUARIOS.galeria).expect(201);

      expect(
        banco.tabelas.obra[0].registrado_por,
      ).toBe(USUARIOS.galeria);
    });

    it('persiste os dados da obra corretamente', async () => {
      const res = await post().expect(201);

      expect(banco.tabelas.obra[0]).toMatchObject({
        id: res.body.id,
        titulo: dadosValidos.titulo,
        artista_id: USUARIOS.marina,
        titular_id: USUARIOS.marina,
        registrado_por: USUARIOS.marina,
        hash_conteudo: res.body.hashRegistro,
        altura_cm: 50,
        largura_cm: 70,
        profundidade_cm: 2,
        status: 'PENDENTE',
      });
    });

    it('registra os arquivos enviados', async () => {
      const res = await post().expect(201);

      expect(banco.tabelas.arquivo_obra)
        .toHaveLength(2);

      expect(banco.arquivosStorage.size).toBe(2);

      for (const arquivo of banco.tabelas.arquivo_obra) {
        expect(arquivo.obra_id).toBe(res.body.id);

        expect(arquivo.hash_arquivo)
          .toMatch(/^[a-f0-9]{64}$/);
      }
    });

    it('registra o evento de auditoria', async () => {
      const res = await post().expect(201);

      expect(banco.tabelas.evento_auditoria)
        .toHaveLength(1);

      expect(
        banco.tabelas.evento_auditoria[0],
      ).toMatchObject({
        obra_id: res.body.id,
        usuario_id: USUARIOS.marina,
        acao: 'REGISTRAR',
      });
    });

    it('permite consultar a obra após o cadastro', async () => {
      const res = await post().expect(201);

      const detalhe = await request(app.getHttpServer())
        .get(`/obras/${res.body.id}`)
        .expect(200);

      expect(detalhe.body.id).toBe(res.body.id);
      expect(detalhe.body.titulo).toBe(dadosValidos.titulo);
    });
  });

  describe('Dados inválidos (400)', () => {
    it.each([
      ['titulo', ''],
      ['tecnica', ''],
      ['alturaCm', '-10'],
      ['larguraCm', '0'],
      ['profundidadeCm', 'abc'],
      ['dataCriacao', 'data-invalida'],
      ['artistaId', 'abc'],
    ])('rejeita o campo inválido %s', async (campo, valor) => {
      await post(USUARIOS.marina, {
        [campo]: valor,
      }).expect(400);

      expect(banco.tabelas.obra).toHaveLength(0);
    });

    it('rejeita cadastro sem imagem', async () => {
      await post(
        USUARIOS.marina,
        {},
        false,
        true,
      ).expect(400);

      expect(banco.tabelas.obra).toHaveLength(0);
    });
  });

  describe('Permissões (403)', () => {
    it('rejeita cadastro sem X-User-Id', async () => {
      await post(null).expect(403);
    });

    it('rejeita X-User-Id inválido', async () => {
      await post('abc').expect(403);
    });

    it('rejeita usuário inexistente', async () => {
      await post(OBRA_INEXISTENTE).expect(403);
    });

    it.each([
      ['COLECIONADOR', USUARIOS.colecionador],
      ['CERTIFICADOR', USUARIOS.certificador],
      ['ADMINISTRADOR', USUARIOS.admin],
    ])('rejeita cadastro pelo perfil %s', async (_, id) => {
      await post(id).expect(403);

      expect(banco.tabelas.obra).toHaveLength(0);
    });
  });

  describe('Duplicidade (409)', () => {
    it('rejeita uma obra com o mesmo hash', async () => {
      await post().expect(201);
      await post().expect(409);

      expect(banco.tabelas.obra).toHaveLength(1);
      expect(banco.tabelas.arquivo_obra).toHaveLength(2);
      expect(banco.tabelas.evento_auditoria).toHaveLength(1);

      // Os arquivos do segundo cadastro devem ser removidos.
      expect(banco.arquivosStorage.size).toBe(2);
    });
  });

  describe('Titularidade (422)', () => {
    it('rejeita cadastro sem comprovante', async () => {
      await post(
        USUARIOS.marina,
        {},
        true,
        false,
      ).expect(422);
    });

    it('rejeita artista inexistente', async () => {
      await post(USUARIOS.galeria, {
        artistaId: OBRA_INEXISTENTE,
      }).expect(422);
    });

    it('rejeita titular inexistente', async () => {
      await post(USUARIOS.marina, {
        titularId: OBRA_INEXISTENTE,
      }).expect(422);
    });

    it('impede artista de registrar obra de outro artista', async () => {
      await post(USUARIOS.marina, {
        artistaId: USUARIOS.rafael,
      }).expect(422);
    });
  });

  describe('Semelhança entre obras', () => {
    it('permite obra semelhante com hash diferente', async () => {
      const primeira = await post().expect(201);

      const segunda = await post(USUARIOS.marina, {
        tecnica: 'Aquarela',
      }).expect(201);

      expect(segunda.body.hashRegistro)
        .not.toBe(primeira.body.hashRegistro);

      expect(segunda.body.alertas).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            tipo: 'SEMELHANCA',
          }),
        ]),
      );

      expect(banco.tabelas.obra).toHaveLength(2);
    });
  });
});