# Máquina de estados da senha

```mermaid
stateDiagram-v2
  [*] --> EMITIDA
  EMITIDA --> AGUARDANDO
  AGUARDANDO --> CHAMADA
  CHAMADA --> CHAMADA_NOVAMENTE: segunda chamada
  CHAMADA --> EM_ATENDIMENTO: cliente compareceu
  CHAMADA_NOVAMENTE --> EM_ATENDIMENTO: cliente compareceu
  CHAMADA_NOVAMENTE --> NAO_COMPARECEU: não compareceu
  EM_ATENDIMENTO --> ATENDIDA
  AGUARDANDO --> DESCARTADA: encerramento às 17h
  [*] --> [*]
```
