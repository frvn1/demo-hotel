(function () {
  const { url = '', publishableKey = '' } = window.HOTEL_CONFIG || {};
  let token = null;

  async function post(path, body, authorization = null) {
    if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(url) ||
        !/^sb_publishable_[a-z0-9_-]+$/i.test(publishableKey)) {
      throw new Error('Falta configurar la URL y la clave pública de Supabase.');
    }

    const headers = { apikey: publishableKey, 'Content-Type': 'application/json' };
    if (authorization) headers.Authorization = 'Bearer ' + authorization;

    let response;
    try {
      response = await fetch(url.replace(/\/$/, '') + path, {
        method: 'POST', headers, body: JSON.stringify(body), cache: 'no-store',
        signal: AbortSignal.timeout(15000)
      });
    } catch {
      throw new Error('No pudimos conectar con el servidor. Revisá tu conexión y volvé a intentar.');
    }

    if (response.status === 204) return null;
    const result = await response.json().catch(() => null);
    if (response.ok && result) return result;
    if (path.startsWith('/auth/v1/token') && [400, 401, 422].includes(response.status)) {
      throw new Error('Revisá el correo y la contraseña de tu cuenta.');
    }
    if (authorization && authorization === token && (response.status === 401 || result?.code === 'PT403')) {
      const message = result?.code === 'PT403'
        ? 'Esta cuenta ya no tiene acceso al panel.'
        : 'Tu sesión venció. Iniciá sesión nuevamente.';
      token = null;
      window.dispatchEvent(new CustomEvent('hotel-session-ended', { detail: message }));
      throw new Error(message);
    }
    if (result && /^PT(400|403|409)$/.test(result.code)) throw new Error(result.message);
    throw new Error('No pudimos completar la operación. Volvé a intentar.');
  }

  function rpc(name, data = {}, staff = false) {
    if (staff && !token) throw new Error('Iniciá sesión para acceder al panel.');
    return post('/rest/v1/rpc/hotel_' + name, data, staff ? token : null);
  }

  async function signIn(email, password) {
    const session = await post('/auth/v1/token?grant_type=password', { email, password });
    const data = await post('/rest/v1/rpc/hotel_dashboard', {}, session.access_token);
    token = session.access_token;
    return data;
  }

  function signOut() {
    const sessionToken = token;
    token = null;
    if (sessionToken) {
      post('/auth/v1/logout?scope=local', {}, sessionToken).catch(() => {});
    }
  }

  const digits = dni => String(dni || '').replace(/\D/g, '');
  const validDni = dni => /^[0-9]{7,8}$/.test(dni);
  const byCustomer = (data, id) => data.customers.find(c => c.id === id);
  function visitCountSinceReward(data,customerId){
    const customer=byCustomer(data,customerId);if(!customer)return 0;
    const used=data.rewards.filter(r=>r.customerId===customerId&&r.status==='utilizado').sort((a,b)=>new Date(b.redeemedAt)-new Date(a.redeemedAt))[0];
    const boundary=used?new Date(used.redeemedAt):null;
    return data.visits.filter(v=>v.customerId===customerId&&v.status==='confirmada'&&(!boundary||new Date(v.createdAt)>boundary)).length;
  }
  function customerVisitCount(data,customerId){return visitCountSinceReward(data,customerId);}
  function customerTotalVisits(data,customerId){return data.visits.filter(v=>v.customerId===customerId&&v.status==='confirmada').length;}
  function dateLabel(value,withTime=false){
    if(!value)return '—';const d=new Date(value);if(Number.isNaN(d.getTime()))return '—';
    const opts=withTime?{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}:{day:'2-digit',month:'short',year:'numeric'};
    return new Intl.DateTimeFormat('es-AR',{...opts,timeZone:'America/Argentina/Salta'}).format(d);
  }
  function timeLabel(value){if(!value)return '—';return new Intl.DateTimeFormat('es-AR',{timeZone:'America/Argentina/Salta',hour:'2-digit',minute:'2-digit'}).format(new Date(value));}
  function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  function csvDownload(filename,rows){
    const csv=rows.map(row=>row.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\r\n');
    const blob=new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8;'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
  }

  window.HotelApp = {
    signIn, signOut, digits, validDni, byCustomer, customerVisitCount,
    customerTotalVisits, dateLabel, timeLabel, escapeHtml, csvDownload,
    requestVisit: dni => rpc('request_visit', { p_dni: dni }),
    read: () => rpc('dashboard', {}, true),
    createCustomer: dni => rpc('create_customer', { p_dni: dni }, true),
    confirmVisit: id => rpc('resolve_request', { p_id: id, p_confirm: true }, true),
    cancelPending: id => rpc('resolve_request', { p_id: id, p_confirm: false }, true),
    redeemReward: id => rpc('redeem_reward', { p_id: id }, true),
    deleteVisit: id => rpc('delete_visit', { p_id: id }, true)
  };
})();
