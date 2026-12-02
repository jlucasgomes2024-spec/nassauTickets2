CREATE DATABASE IF NOT EXISTS nassau_tickets
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE nassau_tickets;

CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('ATENDENTE','GESTOR') NOT NULL DEFAULT 'ATENDENTE',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS counters (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(40) NOT NULL UNIQUE,
  active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS daily_sequences (
  sequence_date DATE NOT NULL,
  ticket_type ENUM('SP','SE','SG') NOT NULL,
  last_number INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (sequence_date, ticket_type)
);

CREATE TABLE IF NOT EXISTS tickets (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(20) NOT NULL UNIQUE,
  ticket_type ENUM('SP','SE','SG') NOT NULL,
  sequence_number INT UNSIGNED NOT NULL,
  status ENUM('EMITIDA','AGUARDANDO','CHAMADA','CHAMADA_NOVAMENTE','EM_ATENDIMENTO','ATENDIDA','NAO_COMPARECEU','DESCARTADA') NOT NULL,
  call_count TINYINT UNSIGNED NOT NULL DEFAULT 0,
  issued_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  first_called_at DATETIME NULL,
  second_called_at DATETIME NULL,
  service_started_at DATETIME NULL,
  service_finished_at DATETIME NULL,
  counter_id BIGINT UNSIGNED NULL,
  attendant_id BIGINT UNSIGNED NULL,
  INDEX idx_queue (status, ticket_type, issued_at),
  INDEX idx_issued (issued_at),
  CONSTRAINT fk_ticket_counter FOREIGN KEY (counter_id) REFERENCES counters(id),
  CONSTRAINT fk_ticket_attendant FOREIGN KEY (attendant_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  ticket_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NULL,
  counter_id BIGINT UNSIGNED NULL,
  event VARCHAR(50) NOT NULL,
  details JSON NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_audit_ticket (ticket_id),
  CONSTRAINT fk_audit_ticket FOREIGN KEY (ticket_id) REFERENCES tickets(id),
  CONSTRAINT fk_audit_user FOREIGN KEY (user_id) REFERENCES users(id),
  CONSTRAINT fk_audit_counter FOREIGN KEY (counter_id) REFERENCES counters(id)
);

INSERT IGNORE INTO counters (name) VALUES ('Guichê 1'), ('Guichê 2'), ('Guichê 3');

CREATE TABLE IF NOT EXISTS queue_control (
  id TINYINT UNSIGNED PRIMARY KEY,
  next_slot ENUM('SP','OTHER') NOT NULL DEFAULT 'SP'
);
INSERT IGNORE INTO queue_control (id, next_slot) VALUES (1, 'SP');
