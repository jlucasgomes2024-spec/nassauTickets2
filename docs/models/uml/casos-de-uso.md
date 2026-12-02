# Casos de uso

```mermaid
flowchart TD
  Cliente([Cliente]) --> Emitir[Emitir senha no totem]
  Cliente --> Acompanhar[Acompanhar painel]
  Atendente([Atendente]) --> Chamar[Chamar próxima senha]
  Atendente --> Repetir[Chamar novamente]
  Atendente --> Iniciar[Iniciar atendimento]
  Atendente --> Finalizar[Finalizar atendimento]
  Gestor([Gestor]) --> Login[Autenticar]
  Gestor --> Relatorios[Consultar relatórios]
  Gestor --> Auditoria[Consultar auditoria]
```
