# Arquitetura

```mermaid
flowchart LR
  T[Totem React] --> API[API REST Express]
  P[Painel React] --> API
  A[Área do atendente React] --> API
  API --> DB[(MySQL 8)]
  API --> AUD[Auditoria]
```

O backend centraliza validação e regras de negócio. O MySQL é a fonte de verdade para filas, sequência e auditoria. O frontend não decide prioridades: solicita a próxima senha à API.
