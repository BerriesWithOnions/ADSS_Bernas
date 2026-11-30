# Estado da implementação — UC-03

Este documento complementa os requisitos existentes, que descrevem o comportamento esperado, sem modificá-los.

| Funcionalidade | Estado observado no código |
|---|---|
| Listar e consultar | Rotas GET em ObrasController; excluídas não aparecem. |
| Registrar | Formulário e serviços de apoio presentes; POST ausente dos controllers. |
| Editar | PATCH em ObrasEdicaoController; guard de perfil e verificação do registrador; recálculo do hash e auditoria. |
| Excluir | DELETE em ObrasController; guard de perfil e exclusão lógica. Não chama auditoria nem verifica o registrador. |
| Arquivos | ArquivosService prepara hashes e envia ao Storage; integração com registro pendente. |
| Titularidade e semelhança | Serviços presentes; não integrados à rota de registro. |
| Auditoria | Serviço de inserção de eventos PENDENTE; edição chama o serviço. |
| Autenticação | Seletor de ator de demonstração; não é login real. |
| Testes | Testes unitários e de integração presentes; execução não verificada nesta revisão. |

## Pontos de revisão antes da entrega

- Confirmar se a branch dev contém o POST e as integrações ausentes na versão main analisada.
- Revisar a configuração de ValidationPipe no bootstrap e os providers do AppModule.
- Conferir as regras de autorização e auditoria da exclusão com os requisitos.
- Conferir o build, testes e execução com Supabase configurado.

Os diagramas em `diagramas/uc03.md` distinguem fluxos existentes do fluxo previsto de registro.
