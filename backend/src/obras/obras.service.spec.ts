import {
  BadRequestException,
  ConflictException,
  InternalServerErrorException,
} from '@nestjs/common';
import { ObrasService } from './obras.service';
import { SupabaseService } from '../supabase/supabase.service';
import { HashService } from '../hash/hash.service';
import { jest } from '@jest/globals';

describe('ObrasService', () => {
  it('deve retornar conflito quando o hash já existe', async () => {
    const single = jest.fn(async () => ({
      data: null,
      error: {
        code: '23505',
        message:
          'duplicate key value violates unique constraint "obra_hash_conteudo_key"',
        details: 'Key (hash_conteudo) already exists.',
      },
    }));

    const insert = jest.fn(() => ({
      select: () => ({
        single,
      }),
    }));

    const supabaseMock = {
      client: {
        from: jest.fn(() => ({ insert })),
      },
    };

    const hashMock = {
      gerarHashJson: jest.fn(() => 'hash-existente'),
    };

    const service = new ObrasService(
      supabaseMock as unknown as SupabaseService,
      hashMock as unknown as HashService,
    );

    await expect(
      service.registrarObra({ titulo: 'Obra duplicada' }),
    ).rejects.toThrow(ConflictException);

    expect(insert).toHaveBeenCalledWith({
      titulo: 'Obra duplicada',
      hash_conteudo: 'hash-existente',
    });
  });
  
  it('deve retornar a obra registrada quando a inserção tem sucesso', async () => {
    const obraSalva = { id: 'obra-1', titulo: 'Obra de teste' };

    const single = jest.fn(async () => ({
      data: obraSalva,
      error: null,
    }));
    const insert = jest.fn(() => ({
      select: () => ({ single }),
    }));
    const supabaseMock = {
      client: { from: jest.fn(() => ({ insert })) },
    };
    const hashMock = {
      gerarHashJson: jest.fn(() => 'hash-calculado'),
    };

    const service = new ObrasService(
      supabaseMock as unknown as SupabaseService,
      hashMock as unknown as HashService,
    );

    const resultado = await service.registrarObra({
      titulo: 'Obra de teste',
      hash_conteudo: 'hash-enviado',
    });

    expect(hashMock.gerarHashJson).toHaveBeenCalledWith({
      titulo: 'Obra de teste',
    });
    expect(insert).toHaveBeenCalledWith({
      titulo: 'Obra de teste',
      hash_conteudo: 'hash-calculado',
    });
    expect(resultado).toEqual(obraSalva);
  });

  it('interrompe o registro quando os dados não geram JSON canônico', async () => {
    const from = jest.fn();
    const service = new ObrasService(
      { client: { from } } as unknown as SupabaseService,
      new HashService(),
    );

    await expect(service.registrarObra({ ano: NaN }))
      .rejects.toThrow(BadRequestException);

    expect(from).not.toHaveBeenCalled();
  });

  it('retorna erro interno quando o banco falha na inserção', async () => {
    const single = async () => ({
      data: null,
      error: { code: 'XX000' },
    });
    const insert = () => ({
      select: () => ({ single }),
    });
    const service = new ObrasService(
      { client: { from: () => ({ insert }) } } as unknown as SupabaseService,
      new HashService(),
    );

    await expect(service.registrarObra({ titulo: 'Obra A' }))
      .rejects.toThrow(InternalServerErrorException);
  });
});