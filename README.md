# nassauTickets

Sistema web de controle de atendimento e gerenciamento de filas para um Laboratório de Análises Clínicas.

## Objetivo

Emitir senhas anonimamente pelo totem, organizar as filas prioritárias (SP, SE e SG), permitir o atendimento nos guichês e disponibilizar painel de chamadas, relatórios e auditoria.

## Tecnologias

- Frontend: React 19, Vite e JavaScript.
- Backend: Node.js 22 LTS, Express 5.
- Banco de dados: MySQL 8.0.
- Comunicação: API REST/JSON.
- Autenticação: JWT e bcrypt.

## Arquitetura

O frontend React consome a API REST do backend Express. O backend aplica as regras de negócio e persiste senhas, atendimentos e eventos de auditoria no MySQL. A seleção da próxima senha é feita em transação com bloqueio de linha (`FOR UPDATE`) para reduzir condições de corrida entre guichês.

## Estrutura

```text
nassauTickets/
├── backend/
├── docs/
│   ├── branding/
│   ├── mer/
│   ├── mockups/
│   ├── models/uml/
│   └── requirements/
├── frontend/
├── .gitignore
├── LICENSE
└── README.md
```

## Pré-requisitos

- Node.js 22 LTS ou superior compatível.
- npm.
- MySQL 8.0.
- Git.

## Configuração

### 1. Banco de dados

Crie o banco e as tabelas executando `backend/database/schema.sql` no MySQL.

### 2. Backend

```bash
cd backend
cp .env.example .env
npm install
npm run dev
```

Edite o `.env` com os dados locais do MySQL e uma chave JWT forte. A API inicia, por padrão, em `http://localhost:3000`.

Crie o primeiro usuário gestor com:

```bash
npm run seed:admin
```

O comando utiliza `ADMIN_NAME`, `ADMIN_EMAIL` e `ADMIN_PASSWORD` definidos no `.env`.

### 3. Frontend

Em outro terminal:

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Acesse o endereço exibido pelo Vite (normalmente `http://localhost:5173`).

## Funcionalidades do MVP

- Emissão anônima de senhas SP, SE e SG.
- Numeração diária no formato `YYMMDD-PPSQQ` (ex.: `261201-SP001`).
- Fila de prioridade: uma SP quando disponível; depois SE; depois SG, repetindo o ciclo. Se a fila de uma categoria estiver vazia, busca a próxima categoria disponível.
- Chamar, registrar a segunda chamada (com áudio “Última chamada”), iniciar e finalizar atendimento.
- Abandono após duas chamadas sem comparecimento.
- Painel com as cinco últimas chamadas.
- Login de atendente/gestor.
- Relatório resumido e relatório detalhado.
- Registro de auditoria das etapas do atendimento.

## Regras e observações importantes

- O horário operacional é das 07:00 às 17:00, usando o fuso horário local do servidor. Ajuste o fuso do servidor para `America/Recife`.
- Atendimentos já iniciados podem ser finalizados após as 17h; novas senhas e novas chamadas são bloqueadas após o expediente.
- A estimativa de 5% de senhas não atendidas deve ser tratada como indicador/objetivo de simulação e acompanhamento, não como descarte aleatório de clientes reais.
- A proteção de concorrência é implementada na seleção da senha com transação e bloqueio de linha. O ciclo alterna SP e (SE/SG), priorizando SE no slot não prioritário. Para múltiplas instâncias em produção, mantenha o MySQL como fonte única de coordenação.
- O áudio usa síntese de voz do navegador quando disponível. O navegador pode exigir interação inicial do usuário para liberar áudio.
- O MVP não substitui revisão de segurança, testes de carga, avaliação de acessibilidade ou validação jurídica da LGPD antes de uso real.

## Scripts

Backend: `npm run dev`, `npm start`, `npm run seed:admin`.

Frontend: `npm run dev`, `npm run build`, `npm run preview`.

## Git e branches

- `main`: versão estável para apresentação.
- `dev`: branch de integração do desenvolvimento.
- Cada integrante deve criar branches de funcionalidade a partir de `dev`, abrir PR ou fazer merge em `dev`, testar e só então integrar `dev` em `main`.
- Commits pequenos e objetivos, preferencialmente no padrão Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`).

Exemplo inicial:

```bash
git checkout -b dev
git add .
git commit -m "chore: cria estrutura inicial do projeto"
git push -u origin dev
```

## Membros

João Lucas de Souza Gomes q/ 01920838

## Licença

Este projeto está sob a licença MIT. Consulte o arquivo `LICENSE`.
