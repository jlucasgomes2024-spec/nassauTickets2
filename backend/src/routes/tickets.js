import { Router } from 'express';
import { pool } from '../config/db.js';
import { authenticate } from '../middleware/auth.js';
import { dateKey, isBusinessHours } from '../utils/business.js';

const router = Router();
const validTypes = ['SP', 'SE', 'SG'];

async function audit(conn, ticketId, userId, counterId, event, details = {}) {
  await conn.execute(
    'INSERT INTO audit_logs (ticket_id, user_id, counter_id, event, details) VALUES (?, ?, ?, ?, ?)',
    [ticketId, userId || null, counterId || null, event, JSON.stringify(details)]
  );
}

router.post('/issue', async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const { type } = req.body || {};
    if (!validTypes.includes(type)) return res.status(400).json({ error: 'Tipo de senha inválido.' });
    if (!isBusinessHours()) return res.status(403).json({ error: 'Emissão permitida somente das 07h às 17h.' });

    await conn.beginTransaction();
    const now = new Date();
    const { y, m, d, sqlDate } = dateKey(now);
    await conn.execute(
      `INSERT INTO daily_sequences (sequence_date, ticket_type, last_number)
       VALUES (?, ?, 0) ON DUPLICATE KEY UPDATE last_number = last_number`,
      [sqlDate, type]
    );
    const [seqRows] = await conn.execute(
      'SELECT last_number FROM daily_sequences WHERE sequence_date = ? AND ticket_type = ? FOR UPDATE',
      [sqlDate, type]
    );
    const sequence = Number(seqRows[0].last_number) + 1;
    await conn.execute(
      'UPDATE daily_sequences SET last_number = ? WHERE sequence_date = ? AND ticket_type = ?',
      [sequence, sqlDate, type]
    );
    const code = `${y}${m}${d}-${type}${String(sequence).padStart(3, '0')}`;
    const [result] = await conn.execute(
      `INSERT INTO tickets (code, ticket_type, sequence_number, status)
       VALUES (?, ?, ?, 'AGUARDANDO')`,
      [code, type, sequence]
    );
    await audit(conn, result.insertId, null, null, 'EMITIDA', { code, type });
    await conn.commit();
    res.status(201).json({ id: result.insertId, code, type, status: 'AGUARDANDO' });
  } catch (error) {
    await conn.rollback();
    next(error);
  } finally { conn.release(); }
});

// Cada chamada segue SP -> SE -> SG; o ciclo reinicia após SG.
// Se uma fila estiver vazia, a próxima categoria disponível é escolhida.
router.post('/next', authenticate, async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const counterId = Number(req.body?.counterId);
    if (!counterId) return res.status(400).json({ error: 'Informe o guichê.' });
    if (!isBusinessHours()) return res.status(403).json({ error: 'Novas chamadas encerradas às 17h.' });

    await conn.beginTransaction();
    const [active] = await conn.execute('SELECT id FROM counters WHERE id = ? AND active = 1', [counterId]);
    if (!active.length) {
      await conn.rollback();
      return res.status(400).json({ error: 'Guichê inválido ou inativo.' });
    }

    const [inService] = await conn.execute(
      `SELECT id FROM tickets WHERE counter_id = ? AND status = 'EM_ATENDIMENTO' LIMIT 1 FOR UPDATE`,
      [counterId]
    );
    if (inService.length) {
      await conn.rollback();
      return res.status(409).json({ error: 'Finalize o atendimento atual antes de chamar outra senha.' });
    }

    const [rows] = await conn.execute(
      `SELECT id, code, ticket_type, call_count
       FROM tickets
       WHERE status = 'AGUARDANDO'
       ORDER BY issued_at ASC
       FOR UPDATE`
    );
    // Alterna SP e OTHER. No slot OTHER, SE tem preferência sobre SG.
    const [controlRows] = await conn.execute(
      "SELECT next_slot FROM queue_control WHERE id = 1 FOR UPDATE"
    );
    const nextSlot = controlRows[0]?.next_slot || 'SP';
    const byType = type => rows.find(row => row.ticket_type === type);
    let chosen = nextSlot === 'SP'
      ? (byType('SP') || byType('SE') || byType('SG'))
      : (byType('SE') || byType('SG') || byType('SP'));
    if (!chosen) {
      await conn.commit();
      return res.json({ ticket: null, message: 'Não há senhas aguardando.' });
    }
    const followingSlot = chosen.ticket_type === 'SP' ? 'OTHER' : 'SP';
    await conn.execute('UPDATE queue_control SET next_slot = ? WHERE id = 1', [followingSlot]);

    const callCount = Number(chosen.call_count) + 1;
    const status = callCount === 1 ? 'CHAMADA' : 'CHAMADA_NOVAMENTE';
    const timestampColumn = callCount === 1 ? 'first_called_at' : 'second_called_at';
    await conn.execute(
      `UPDATE tickets SET status = ?, call_count = ?, ${timestampColumn} = NOW(),
       counter_id = ?, attendant_id = ? WHERE id = ?`,
      [status, callCount, counterId, req.user.id, chosen.id]
    );
    await audit(conn, chosen.id, req.user.id, counterId, status, { callCount });
    await conn.commit();
    res.json({ ticket: { id: chosen.id, code: chosen.code, type: chosen.ticket_type, status, callCount }, counterId });
  } catch (error) {
    await conn.rollback();
    next(error);
  } finally { conn.release(); }
});

router.post('/:id/repeat', authenticate, async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.execute('SELECT * FROM tickets WHERE id = ? FOR UPDATE', [req.params.id]);
    const ticket = rows[0];
    if (!ticket || ticket.status !== 'CHAMADA' || Number(ticket.call_count) !== 1) {
      await conn.rollback();
      return res.status(400).json({ error: 'Somente uma senha chamada pela primeira vez pode receber a segunda chamada.' });
    }
    await conn.execute(
      "UPDATE tickets SET status = 'CHAMADA_NOVAMENTE', call_count = 2, second_called_at = NOW() WHERE id = ?",
      [ticket.id]
    );
    await audit(conn, ticket.id, req.user.id, ticket.counter_id, 'CHAMADA_NOVAMENTE', { callCount: 2 });
    await conn.commit();
    res.json({ message: 'Segunda chamada registrada. Se não houver comparecimento, registre a ausência.', callCount: 2 });
  } catch (error) { await conn.rollback(); next(error); }
  finally { conn.release(); }
});

router.post('/:id/no-show', authenticate, async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.execute('SELECT * FROM tickets WHERE id = ? FOR UPDATE', [req.params.id]);
    const ticket = rows[0];
    if (!ticket || !['CHAMADA', 'CHAMADA_NOVAMENTE'].includes(ticket.status)) {
      await conn.rollback();
      return res.status(400).json({ error: 'Senha não está em estado de chamada.' });
    }
    if (Number(ticket.call_count) < 2) {
      await conn.rollback();
      return res.status(409).json({ error: 'A senha precisa receber duas chamadas antes de ser marcada como não compareceu.' });
    }
    await conn.execute("UPDATE tickets SET status = 'NAO_COMPARECEU' WHERE id = ?", [ticket.id]);
    await audit(conn, ticket.id, req.user.id, ticket.counter_id, 'NAO_COMPARECEU');
    await conn.commit();
    res.json({ message: 'Senha registrada como não compareceu.' });
  } catch (error) { await conn.rollback(); next(error); }
  finally { conn.release(); }
});

router.post('/:id/start', authenticate, async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.execute('SELECT * FROM tickets WHERE id = ? FOR UPDATE', [req.params.id]);
    const ticket = rows[0];
    if (!ticket || !['CHAMADA', 'CHAMADA_NOVAMENTE'].includes(ticket.status)) {
      await conn.rollback();
      return res.status(400).json({ error: 'A senha precisa estar chamada para iniciar.' });
    }
    await conn.execute(
      "UPDATE tickets SET status = 'EM_ATENDIMENTO', service_started_at = NOW(), attendant_id = ? WHERE id = ?",
      [req.user.id, ticket.id]
    );
    await audit(conn, ticket.id, req.user.id, ticket.counter_id, 'EM_ATENDIMENTO');
    await conn.commit();
    res.json({ message: 'Atendimento iniciado.' });
  } catch (error) { await conn.rollback(); next(error); }
  finally { conn.release(); }
});

router.post('/:id/finish', authenticate, async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.execute('SELECT * FROM tickets WHERE id = ? FOR UPDATE', [req.params.id]);
    const ticket = rows[0];
    if (!ticket || ticket.status !== 'EM_ATENDIMENTO') {
      await conn.rollback();
      return res.status(400).json({ error: 'Não existe atendimento em andamento para essa senha.' });
    }
    await conn.execute(
      "UPDATE tickets SET status = 'ATENDIDA', service_finished_at = NOW() WHERE id = ?",
      [ticket.id]
    );
    await audit(conn, ticket.id, req.user.id, ticket.counter_id, 'ATENDIDA');
    await conn.commit();
    res.json({ message: 'Atendimento finalizado.' });
  } catch (error) { await conn.rollback(); next(error); }
  finally { conn.release(); }
});

router.get('/panel', async (_req, res, next) => {
  try {
    const [rows] = await pool.execute(
      `SELECT t.code, t.ticket_type AS type, c.name AS counter, t.first_called_at AS calledAt
       FROM tickets t LEFT JOIN counters c ON c.id = t.counter_id
       WHERE t.status IN ('CHAMADA','CHAMADA_NOVAMENTE','EM_ATENDIMENTO')
       ORDER BY COALESCE(t.second_called_at, t.first_called_at) DESC LIMIT 5`
    );
    res.json({ recentCalls: rows });
  } catch (error) { next(error); }
});

export default router;
