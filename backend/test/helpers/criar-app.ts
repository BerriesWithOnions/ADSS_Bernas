import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../../src/app.module';
import { SupabaseService } from '../../src/supabase/supabase.service';
import { criarSupabaseEmMemoria } from './supabase-memoria';

type Dados = Parameters<typeof criarSupabaseEmMemoria>[0];
type Opcoes = Parameters<typeof criarSupabaseEmMemoria>[1];

/** Inicializa o AppModule real, substituindo apenas o Supabase por um banco em memória. */
export async function criarApp(dados: Dados = {}, opcoes: Opcoes = {}) {
  const banco = criarSupabaseEmMemoria(dados, opcoes);
  const modulo = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(SupabaseService)
    .useValue(banco.service)
    .compile();
  const app: INestApplication = modulo.createNestApplication();
  await app.init();
  return { app, banco };
}
