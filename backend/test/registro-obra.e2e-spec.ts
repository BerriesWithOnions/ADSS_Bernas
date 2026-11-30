import { jest } from '@jest/globals';
import request from 'supertest';
import { criarApp } from './helpers/criar-app';
import { USUARIOS, usuariosSeed } from './dados';
describe('POST /obras multipart', () => {
  let contexto: Awaited<ReturnType<typeof criarApp>>;

  type ErroSupabase = {
    message: string;
    code?: string;
    details?: string;
    hint?: string;
  };

  type RetornoStorage = {
    data?: unknown;
    error: ErroSupabase | null;
  };

  type RetornoRpc =
    | { data: string; error: null }
    | { data: null; error: ErroSupabase };

  type ParametrosRpc = {
    p_obra: {
      registrado_por: string;
      [chave: string]: unknown;
    };
    p_arquivos: Record<string, unknown>[];
  };

  const upload = jest
    .fn<() => Promise<RetornoStorage>>()
    .mockResolvedValue({ error: null });

  const remove = jest
    .fn<(caminhos: string[]) => Promise<RetornoStorage>>()
    .mockResolvedValue({ error: null });

  const rpc = jest.fn<
    (nome: string, params: ParametrosRpc) => Promise<RetornoRpc>
  >();
  const imagem = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
  const prova = Buffer.from('%PDF-prova');

  beforeEach(async () => {
    jest.resetAllMocks();

    upload.mockResolvedValue({ error: null });
    remove.mockResolvedValue({ error: null });

    contexto = await criarApp({
      usuario: usuariosSeed,
      obra: [],
    });

    Object.assign(contexto.banco.service.client, {
      storage: { from: () => ({ upload, remove }) },
      rpc,
    });

    rpc.mockResolvedValue({
      error: null,
      data: 'REG-2026-000001',
    });
  });

  afterEach(() => contexto.app.close());

  function enviar(ator = USUARIOS.marina) {
    return request(contexto.app.getHttpServer())
      .post('/obras')
      .set('X-User-Id', ator)
      .field('artistaId', USUARIOS.marina)
      .field('titularId', USUARIOS.marina)
      .field('titulo', 'Mar')
      .field('tecnica', 'Oleo')
      .field('dataCriacao', '2026-11-01')
      .field('alturaCm', '10')
      .field('larguraCm', '20')
      .field('profundidadeCm', '2');
  }

  it('201 com protocolo, hash e duas referências de arquivo', async () => {
    const { body } = await enviar()
      .attach('imagens', imagem, 'mar.jpg')
      .attach('provaTitularidade', prova, 'prova.pdf')
      .expect(201);

    expect(body.hashRegistro).toMatch(/^[a-f0-9]{64}$/);
    expect(body.protocolo).toBe('REG-2026-000001');
    expect(rpc.mock.calls[0][1].p_arquivos).toHaveLength(2);
    expect(rpc.mock.calls[0][1].p_obra.registrado_por)
      .toBe(USUARIOS.marina);
  });

  it('403 para colecionador', () =>
    enviar(USUARIOS.colecionador).expect(403));

  it('400 sem imagem', () => enviar().expect(400));

  it('422 sem prova', () =>
    enviar().attach('imagens', imagem, 'mar.jpg').expect(422));

  it('409 limpa uploads da tentativa duplicada', async () => {
    rpc.mockResolvedValue({
      error: { code: '23505', message: 'hash_conteudo' },
      data: null,
    });

    await enviar()
      .attach('imagens', imagem, 'mar.jpg')
      .attach('provaTitularidade', prova, 'prova.pdf')
      .expect(409);

    expect(remove).toHaveBeenCalledTimes(1);
  });
    it('500 quando ocorre falha no Storage', async () => {
    upload.mockResolvedValueOnce({
      data: null,
      error: { message: 'Falha simulada no Storage' },
    });

    await enviar()
      .attach('imagens', imagem, 'mar.jpg')
      .attach('provaTitularidade', prova, 'prova.pdf')
      .expect(500);

    expect(rpc).not.toHaveBeenCalled();
  });

    it('500 quando ocorre falha na persistência', async () => {
    rpc.mockResolvedValueOnce({
      data: null,
      error: {
        code: 'XX000',
        message: 'Falha simulada na persistência',
      },
    });

    await enviar()
      .attach('imagens', imagem, 'mar.jpg')
      .attach('provaTitularidade', prova, 'prova.pdf')
      .expect(500);

    expect(remove).toHaveBeenCalled();
  });

    it('400 quando o formato da imagem é inválido', async () => {
    const arquivoInvalido = Buffer.from('Arquivo de texto');

    await enviar()
      .attach('imagens', arquivoInvalido, {
        filename: 'obra.txt',
        contentType: 'text/plain',
      })
      .attach('provaTitularidade', prova, 'prova.pdf')
      .expect(400);

    expect(rpc).not.toHaveBeenCalled();
  });

    it('400 quando o conteúdo não corresponde ao MIME', async () => {
    const imagemInvalida = Buffer.from('Isto não é uma imagem');

    await enviar()
      .attach('imagens', imagemInvalida, {
        filename: 'obra.jpg',
        contentType: 'image/jpeg',
      })
      .attach('provaTitularidade', prova, 'prova.pdf')
      .expect(400);

    expect(rpc).not.toHaveBeenCalled();
  });

});