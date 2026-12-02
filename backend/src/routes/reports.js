import { Router } from 'express';
import { pool } from '../config/db.js';
import { authenticate, requireManager } from '../middleware/auth.js';

const router = Router();
router.use(authenticate, requireManager);

router.get('/summary', async (req, res, next) => {
  try {
    const period = req.query.period === 'month' ? 'month' : 'day';
    const condition = period === 'month' ? 'YEAR(issued_at)=YEAR(CURDATE()) AND MONTH(issued_at)=MONTH(CURDATE())' : 'DATE(issued_at)=CURDATE()';
    const [rows] = await pool.query(
      `SELECT COUNT(*) AS issued,
       SUM(status='ATENDIDA') AS attended,
       SUM(status='NAO_COMPARECEU') AS noShow,
       SUM(ticket_type='SP') AS issuedSP, SUM(ticket_type='SE') AS issuedSE, SUM(ticket_type='SG') AS issuedSG,
       SUM(ticket_type='SP' AND status='ATENDIDA') AS attendedSP,
       SUM(ticket_type='SE' AND status='ATENDIDA') AS attendedSE,
       SUM(ticket_type='SG' AND status='ATENDIDA') AS attendedSG,
       AVG(CASE WHEN service_started_at IS NOT NULL AND service_finished_at IS NOT NULL
         THEN TIMESTAMPDIFF(SECOND, service_started_at, service_finished_at) END) AS averageSeconds
       FROM tickets WHERE ${condition}`
    );
    res.json({ period, ...rows[0] });
  } catch (error) { next(error); }
});

router.get('/details', async (_req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT t.code, t.ticket_type AS type, t.issued_at AS issuedAt,
       t.service_started_at AS serviceStartedAt, t.service_finished_at AS serviceFinishedAt,
       c.name AS counter, u.name AS attendant, t.status
       FROM tickets t LEFT JOIN counters c ON c.id=t.counter_id
       LEFT JOIN users u ON u.id=t.attendant_id
       WHERE DATE(t.issued_at)=CURDATE() ORDER BY t.issued_at DESC`
    );
    res.json(rows);
  } catch (error) { next(error); }
});

router.get('/audit', async (_req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT a.event, a.created_at AS occurredAt, a.details, t.code,
       u.name AS attendant, c.name AS counter
       FROM audit_logs a JOIN tickets t ON t.id=a.ticket_id
       LEFT JOIN users u ON u.id=a.user_id LEFT JOIN counters c ON c.id=a.counter_id
       WHERE DATE(a.created_at)=CURDATE() ORDER BY a.created_at DESC`
    );
    res.json(rows);
  } catch (error) { next(error); }
});
export default router;
