import { jest } from '@jest/globals';
import request from 'supertest';
import { criarApp } from './helpers/criar-app';
import { USUARIOS, usuariosSeed } from './dados';
describe('POST /obras multipart', () => {
  let contexto: Awaited<ReturnType<typeof criarApp>>;

type ParametrosRpc = {
  p_obra: { registrado_por: string };
  p_arquivos: unknown[];
};

type RespostaRpc =
  | { data: string; error: null }
  | {
      data: null;
      error: {
        code: string;
        message: string;
        details?: string;
        hint?: string;
      };
    };

const upload = jest.fn(async () => ({ error: null }));
const remove = jest.fn(async () => ({ error: null }));

const rpc = jest.fn<
  (nome: string, parametros: ParametrosRpc) => Promise<RespostaRpc>
>();
  const imagem = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
  const prova = Buffer.from('%PDF-prova');

  beforeEach(async () => {
    jest.clearAllMocks();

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
});