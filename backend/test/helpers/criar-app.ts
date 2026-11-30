import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';

import { AppModule } from '../../src/app.module';
import { SupabaseService } from '../../src/supabase/supabase.service';
import { criarSupabaseEmMemoria } from './supabase-memoria';

type Dados = Parameters<typeof criarSupabaseEmMemoria>[0];
type Opcoes = Parameters<typeof criarSupabaseEmMemoria>[1];

/**
 * Sobe a aplicacao NestJS completa (AppModule: rotas, guards, pipes e services
 * reais) trocando apenas o SupabaseService pelo banco em memoria.
 * Assim os testes exercitam o caminho HTTP inteiro sem tocar no banco real.
 */
export async function criarApp(dados: Dados = {}, opcoes: Opcoes = {}) {
  const banco = criarSupabaseEmMemoria(dados, opcoes);

  const modulo = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(SupabaseService)
    .useValue(banco.service)
    .compile();

  const app: INestApplication = modulo.createNestApplication();
  // Mesma configuracao do src/main.ts. Se ela mudar la, mude aqui tambem,
  // senao os testes deixam de refletir a aplicacao real.
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();

  return { app, banco };
}
