// Mesmos IDs do database/seed.sql
export const USUARIOS = {
  marina: '00000000-0000-4000-8000-000000000001', // ARTISTA
  rafael: '00000000-0000-4000-8000-000000000002', // ARTISTA
  galeria: '00000000-0000-4000-8000-000000000003', // GALERIA
  colecionador: '00000000-0000-4000-8000-000000000004', // COLECIONADOR
  certificador: '00000000-0000-4000-8000-000000000005', // CERTIFICADOR
  admin: '00000000-0000-4000-8000-000000000006', // ADMINISTRADOR
};

export const usuariosSeed = [
  { id: USUARIOS.marina, nome: 'Marina Alves', email: 'marina.alves@teste.com', perfil: 'ARTISTA' },
  { id: USUARIOS.rafael, nome: 'Rafael Duarte', email: 'rafael.duarte@teste.com', perfil: 'ARTISTA' },
  { id: USUARIOS.galeria, nome: 'Galeria Horizonte', email: 'contato@horizonte.teste.com', perfil: 'GALERIA' },
  { id: USUARIOS.colecionador, nome: 'Carlos Menezes', email: 'carlos.menezes@teste.com', perfil: 'COLECIONADOR' },
  { id: USUARIOS.certificador, nome: 'Helena Prado', email: 'helena.prado@teste.com', perfil: 'CERTIFICADOR' },
  { id: USUARIOS.admin, nome: 'Administrador Teste', email: 'admin@teste.com', perfil: 'ADMINISTRADOR' },
];

export const OBRA_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
export const OBRA_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
export const OBRA_C = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
export const OBRA_EXCLUIDA = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
export const OBRA_INEXISTENTE = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';

// Campos extras que o PATCH le: registrado_por, titular, dimensoes e hash.
const base = {
  tecnica: 'Oleo sobre tela',
  altura_cm: 50,
  largura_cm: 70,
  profundidade_cm: 2,
  data_criacao: '2026-05-01',
  ano_criacao: 2026,
  atualizado_em: '2026-11-20T10:00:00.000Z',
};

export const obrasSeed = () => [
  {
    ...base,
    id: OBRA_A,
    titulo: 'Aurora Boreal',
    artista_id: USUARIOS.marina,
    titular_id: USUARIOS.marina,
    registrado_por: USUARIOS.marina,
    hash_conteudo: '1'.repeat(64),
    status: 'PENDENTE',
    excluida_em: null,
    criado_em: '2026-11-20T10:00:00.000Z',
  },
  {
    ...base,
    id: OBRA_B,
    titulo: 'Noite Estrelada II',
    artista_id: USUARIOS.rafael,
    titular_id: USUARIOS.rafael,
    registrado_por: USUARIOS.rafael,
    hash_conteudo: '2'.repeat(64),
    status: 'CONFIRMADO',
    excluida_em: null,
    criado_em: '2026-11-21T10:00:00.000Z',
  },
  {
    ...base,
    id: OBRA_C,
    titulo: 'Aurora do Sertao',
    artista_id: USUARIOS.marina,
    titular_id: USUARIOS.marina,
    registrado_por: USUARIOS.galeria, // registrada pela galeria
    hash_conteudo: '3'.repeat(64),
    status: 'CONFIRMADO',
    excluida_em: null,
    criado_em: '2026-11-22T10:00:00.000Z',
  },
  {
    ...base,
    id: OBRA_EXCLUIDA,
    titulo: 'Obra Apagada',
    artista_id: USUARIOS.marina,
    titular_id: USUARIOS.marina,
    registrado_por: USUARIOS.marina,
    hash_conteudo: '4'.repeat(64),
    status: 'PENDENTE',
    excluida_em: '2026-11-22T12:00:00.000Z',
    criado_em: '2026-11-19T10:00:00.000Z',
  },
];
