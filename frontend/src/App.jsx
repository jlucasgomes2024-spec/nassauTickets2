import { useEffect, useState } from 'react';
import { api } from './api';

const types = [
  { code: 'SP', name: 'Prioritária', description: 'Atendimento prioritário' },
  { code: 'SE', name: 'Retirada de exames', description: 'Retirada de resultados' },
  { code: 'SG', name: 'Geral', description: 'Atendimento geral' }
];

function speak(ticket, counter, repeat = false) {
  if (!('speechSynthesis' in window) || !ticket) return;
  window.speechSynthesis.cancel();
  const label = repeat ? 'Última chamada. ' : '';
  const utterance = new SpeechSynthesisUtterance(
    `${label}Senha ${ticket.type}, ${ticket.code}. Dirija-se ao ${counter}.`
  );
  utterance.lang = 'pt-BR';
  window.speechSynthesis.speak(utterance);
}

export default function App() {
  const [page, setPage] = useState('totem');
  const [message, setMessage] = useState('');
  const [issued, setIssued] = useState(null);
  const [login, setLogin] = useState({ email: '', password: '' });
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('nt_user')); } catch { return null; }
  });
  const [counterId, setCounterId] = useState('1');
  const [current, setCurrent] = useState(null);
  const [panel, setPanel] = useState([]);
  const [summary, setSummary] = useState(null);
  const [details, setDetails] = useState([]);

  async function issue(type) {
    setMessage('');
    try {
      const result = await api('/tickets/issue', { method: 'POST', body: JSON.stringify({ type }) });
      setIssued(result);
    } catch (e) { setMessage(e.message); }
  }

  async function doLogin(e) {
    e.preventDefault(); setMessage('');
    try {
      const result = await api('/auth/login', { method: 'POST', body: JSON.stringify(login) });
      localStorage.setItem('nt_token', result.token);
      localStorage.setItem('nt_user', JSON.stringify(result.user));
      setUser(result.user); setPage('attendant');
    } catch (e) { setMessage(e.message); }
  }

  function logout() {
    localStorage.removeItem('nt_token'); localStorage.removeItem('nt_user');
    setUser(null); setCurrent(null); setPage('login');
  }

  async function nextTicket() {
    setMessage('');
    try {
      const result = await api('/tickets/next', {
        method: 'POST', body: JSON.stringify({ counterId: Number(counterId) })
      });
      if (!result.ticket) { setCurrent(null); setMessage(result.message); return; }
      setCurrent(result.ticket);
      speak(result.ticket, `Guichê ${counterId}`);
      loadPanel();
    } catch (e) { setMessage(e.message); }
  }

  async function actionTicket(action) {
    if (!current) return;
    setMessage('');
    try {
      const result = await api(`/tickets/${current.id}/${action}`, { method: 'POST', body: '{}' });
      if (action === 'start') setCurrent({ ...current, status: 'EM_ATENDIMENTO' });
      if (action === 'finish' || action === 'no-show') setCurrent(null);
      setMessage(result.message);
      loadPanel();
    } catch (e) { setMessage(e.message); }
  }

  async function repeatCall() {
    if (!current) return;
    setMessage('');
    try {
      const result = await api(`/tickets/${current.id}/repeat`, { method: 'POST', body: '{}' });
      setCurrent({ ...current, status: 'CHAMADA_NOVAMENTE', callCount: 2 });
      speak(current, `Guichê ${counterId}`, true);
      setMessage(result.message);
      loadPanel();
    } catch (e) { setMessage(e.message); }
  }

  async function loadPanel() {
    try { const data = await api('/tickets/panel'); setPanel(data.recentCalls || []); }
    catch { setMessage('Painel temporariamente indisponível. Verifique a conexão com o servidor.'); }
  }

  async function loadReports() {
    try {
      const [s, d] = await Promise.all([api('/reports/summary'), api('/reports/details')]);
      setSummary(s); setDetails(d);
    } catch (e) { setMessage(e.message); }
  }

  useEffect(() => {
    loadPanel();
    const timer = setInterval(loadPanel, 5000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => { if (page === 'reports' && user) loadReports(); }, [page, user]);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand"><span className="brand-mark">nT</span><div><strong>nassauTickets</strong><small>Laboratório de Análises Clínicas</small></div></div>
        <nav>
          <button className={page === 'totem' ? 'nav active' : 'nav'} onClick={() => setPage('totem')}>Totem</button>
          <button className={page === 'panel' ? 'nav active' : 'nav'} onClick={() => setPage('panel')}>Painel</button>
          {user ? <>
            <button className={page === 'attendant' ? 'nav active' : 'nav'} onClick={() => setPage('attendant')}>Atendimento</button>
            {user.role === 'GESTOR' && <button className={page === 'reports' ? 'nav active' : 'nav'} onClick={() => setPage('reports')}>Relatórios</button>}
            <button className="nav" onClick={logout}>Sair</button>
          </> : <button className="nav" onClick={() => setPage('login')}>Login</button>}
        </nav>
      </header>

      <main className="main">
        {message && <div className="notice" role="status">{message}<button onClick={() => setMessage('')}>×</button></div>}

        {page === 'totem' && <section className="content narrow">
          <div className="eyebrow">AUTOATENDIMENTO</div><h1>Bem-vindo!</h1>
          <p className="muted">Selecione o tipo de atendimento para emitir sua senha.</p>
          <div className="ticket-options">{types.map(t => <button key={t.code} className="ticket-option" onClick={() => issue(t.code)}>
            <span className={`type-pill ${t.code}`}>{t.code}</span><span><strong>{t.name}</strong><small>{t.description}</small></span><b>›</b>
          </button>)}</div>
          {issued && <div className="issued"><small>SUA SENHA</small><strong>{issued.code}</strong><span>Guarde sua senha e acompanhe o painel.</span><button className="button secondary" onClick={() => setIssued(null)}>Emitir outra senha</button></div>}
        </section>}

        {page === 'panel' && <section className="content">
          <div className="eyebrow">ACOMPANHAMENTO</div><h1>Painel de chamadas</h1><p className="muted">Últimas cinco senhas chamadas. O painel atualiza automaticamente.</p>
          <div className="panel-grid"><div className="panel-feature"><small>ÚLTIMAS CHAMADAS</small>{panel.length ? panel.slice(0, 5).map((t, i) => <div className="panel-line" key={`${t.code}-${i}`}><strong>{t.code}</strong><span>{t.counter || 'Guichê'}</span></div>) : <p className="muted">Nenhuma chamada registrada.</p>}</div>
          <div className="panel-info"><span className="pulse"></span><h2>Atenção ao painel</h2><p>Quando sua senha for chamada, dirija-se ao guichê indicado.</p></div></div>
        </section>}

        {page === 'login' && <section className="content narrow">
          <div className="eyebrow">ÁREA RESTRITA</div><h1>Entrar no sistema</h1><p className="muted">Acesso destinado aos atendentes e gestores.</p>
          <form className="form-card" onSubmit={doLogin}><label>E-mail<input type="email" required value={login.email} onChange={e => setLogin({ ...login, email: e.target.value })} /></label><label>Senha<input type="password" required value={login.password} onChange={e => setLogin({ ...login, password: e.target.value })} /></label><button className="button" type="submit">Entrar</button></form>
        </section>}

        {page === 'attendant' && <section className="content">
          {!user ? <div className="form-card"><h2>Faça login para acessar o atendimento.</h2><button className="button" onClick={() => setPage('login')}>Ir para login</button></div> : <>
            <div className="eyebrow">CENTRAL DO ATENDENTE</div><h1>Atendimento</h1><p className="muted">Olá, {user.name}. Selecione o guichê e gerencie a chamada.</p>
            <div className="service-layout"><div className="form-card"><label>Guichê<select value={counterId} onChange={e => setCounterId(e.target.value)}><option value="1">Guichê 1</option><option value="2">Guichê 2</option><option value="3">Guichê 3</option></select></label>
              <div className="current-ticket"><small>SENHA EM FOCO</small><strong>{current?.code || '— — —'}</strong><span>{current ? `${current.type} • ${current.status.replaceAll('_', ' ')}` : 'Nenhuma senha selecionada'}</span></div>
              <div className="actions"><button className="button" onClick={nextTicket} disabled={!!current}>Chamar próxima senha</button>
                <button className="button secondary" onClick={repeatCall} disabled={!current || current.status === 'EM_ATENDIMENTO'}>Chamar novamente</button>
                <button className="button secondary" onClick={() => actionTicket('start')} disabled={!current || current.status === 'EM_ATENDIMENTO'}>Iniciar atendimento</button>
                <button className="button success" onClick={() => actionTicket('finish')} disabled={!current || current.status !== 'EM_ATENDIMENTO'}>Finalizar atendimento</button>
                <button className="button danger" onClick={() => actionTicket('no-show')} disabled={!current || current.status === 'EM_ATENDIMENTO' || current.callCount < 2}>Registrar não comparecimento</button>
              </div></div>
              <div className="form-card"><h2>Últimas chamadas</h2>{panel.length ? panel.map(t => <div className="mini-line" key={t.code}><strong>{t.code}</strong><span>{t.counter}</span></div>) : <p className="muted">Sem chamadas recentes.</p>}</div></div>
          </>}
        </section>}

        {page === 'reports' && <section className="content">
          {!user || user.role !== 'GESTOR' ? <div className="form-card">Acesso restrito ao gestor.</div> : <>
            <div className="eyebrow">GESTÃO</div><h1>Relatórios do dia</h1>
            {summary && <div className="stats"><div><small>Emitidas</small><strong>{summary.issued || 0}</strong></div><div><small>Atendidas</small><strong>{summary.attended || 0}</strong></div><div><small>Não compareceram</small><strong>{summary.noShow || 0}</strong></div><div><small>Tempo médio</small><strong>{Math.round((summary.averageSeconds || 0) / 60)} min</strong></div></div>}
            <div className="table-wrap"><table><thead><tr><th>Senha</th><th>Tipo</th><th>Emissão</th><th>Início</th><th>Finalização</th><th>Guichê</th><th>Status</th></tr></thead><tbody>{details.map(row => <tr key={row.code}><td>{row.code}</td><td>{row.type}</td><td>{row.issuedAt ? new Date(row.issuedAt).toLocaleString('pt-BR') : '—'}</td><td>{row.serviceStartedAt ? new Date(row.serviceStartedAt).toLocaleString('pt-BR') : '—'}</td><td>{row.serviceFinishedAt ? new Date(row.serviceFinishedAt).toLocaleString('pt-BR') : '—'}</td><td>{row.counter || '—'}</td><td>{row.status}</td></tr>)}</tbody></table></div>
          </>}
        </section>}
      </main>
      <footer>nassauTickets <span>•</span> Sistema de controle de atendimento</footer>
    </div>
  );
}
