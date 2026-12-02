# Modelo relacional inicial

Entidades principais:

- **users** (id, name, email, password_hash, role, active)
- **counters** (id, name, active)
- **daily_sequences** (sequence_date, ticket_type, last_number)
- **tickets** (id, code, ticket_type, sequence_number, status, call_count, issued_at, first_called_at, second_called_at, service_started_at, service_finished_at, counter_id, attendant_id)
- **audit_logs** (id, ticket_id, user_id, counter_id, event, details, created_at)

Relacionamentos:
- Um atendente pode estar associado a muitas senhas.
- Um guichê pode atender muitas senhas.
- Uma senha pode possuir muitos eventos de auditoria.
- A sequência diária possui uma linha por data e tipo de senha.

O script SQL executável está em `backend/database/schema.sql`.
