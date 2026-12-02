import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import { pool } from '../config/db.js';
dotenv.config();

try {
  const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_NAME || !ADMIN_EMAIL || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 12) {
    throw new Error('Defina ADMIN_NAME, ADMIN_EMAIL e ADMIN_PASSWORD (mínimo 12 caracteres) no .env.');
  }
  const hash = await bcrypt.hash(ADMIN_PASSWORD, 12);
  await pool.execute(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES (?, ?, ?, 'GESTOR')
     ON DUPLICATE KEY UPDATE name=VALUES(name), password_hash=VALUES(password_hash), role='GESTOR'`,
    [ADMIN_NAME, ADMIN_EMAIL, hash]
  );
  console.log(`Gestor criado/atualizado: ${ADMIN_EMAIL}`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally { await pool.end(); }
