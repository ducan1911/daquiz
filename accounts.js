const accountLabels = { pending: 'Chờ duyệt', active: 'Hoạt động', locked: 'Đã khóa' };

async function checkTeacher(user) {
  let { data: profile, error } = await supabase.from('teachers').select('*').eq('id', user.id).maybeSingle();
  if (!error && !profile) {
    ({ data: profile, error } = await supabase.from('teachers').insert({
      id: user.id, name: user.user_metadata?.name || user.email, email: user.email
    }).select().single());
  }
  if (error || !profile) throw new Error('Không thể tải tài khoản. Hãy kiểm tra kết nối và thử lại.');
  if (!profile.access_status) {
    document.getElementById('accountRole').textContent = 'Chưa cài đặt phân quyền trên Supabase';
    return profile;
  }
  if (profile.access_status !== 'active') {
    showAccessMessage(profile.access_status === 'pending'
      ? 'Tài khoản đang chờ quản trị viên duyệt. Hãy kiểm tra lại sau.'
      : 'Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.');
    return null;
  }
  document.getElementById('accountRole').textContent = profile.is_admin ? 'Quản trị viên' : 'Giáo viên';
  // On return to an open tab, refresh access before continuing.
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden) return;
    const { data, error } = await supabase.from('teachers')
      .select('access_status,is_admin').eq('id', user.id).maybeSingle();
    if (!error && (data?.access_status !== 'active' || data.is_admin !== profile.is_admin))
      location.reload();
  });
  if (profile.is_admin) {
    document.getElementById('accountPanel').hidden = false;
    document.getElementById('accountLink').hidden = false;
    bindAccountTools();
  }
  return profile;
}

function showAccessMessage(message) {
  const box = document.createElement('main');
  box.className = 'access-message';
  box.innerHTML = '<h1>DaQuiz · Tài khoản giáo viên</h1><p role="status"></p><button>Kiểm tra lại</button> <button>Đăng xuất</button>';
  box.querySelector('p').textContent = message;
  box.querySelector('button').onclick = () => location.reload();
  box.lastElementChild.onclick = () => logout();
  document.body.replaceChildren(box);
}

function bindAccountTools() {
  document.getElementById('accountSearch').oninput = renderAccounts;
  const tabs = document.getElementById('accountFilter');
  tabs.onclick = event => {
    const tab = event.target.closest('button');
    if (!tab) return;
    tabs.dataset.filter = tab.dataset.state;
    renderAccounts();
  };
}

function confirmAccess(action, account) {
  const dialog = document.getElementById('accessDialog');
  dialog.returnValue = 'cancel';
  dialog.querySelector('h3').textContent = action + ' tài khoản?';
  dialog.querySelector('p').textContent = account.name + ' · ' + account.email;
  dialog.querySelector('[value=accept]').textContent = action;
  return new Promise(resolve => {
    dialog.onclose = () => resolve(dialog.returnValue === 'accept');
    dialog.showModal();
  });
}

let accounts = [];
async function loadAccounts() {
  const notice = document.getElementById('accountNotice');
  notice.textContent = 'Đang tải…';
  const { data, error } = await supabase.rpc('daquiz_accounts');
  accounts = error ? [] : data;
  renderAccounts();
  if (error) notice.textContent = 'Không tải được danh sách. Kiểm tra quyền quản trị và thử lại.';
}

function renderAccounts() {
  const list = document.getElementById('accountList');
  const query = document.getElementById('accountSearch').value.trim().toLowerCase();
  const tabs = document.getElementById('accountFilter');
  const filter = tabs.dataset.filter || '';
  tabs.querySelectorAll('button').forEach(tab => {
    const state = tab.dataset.state;
    tab.setAttribute('aria-pressed', String(state === filter));
    tab.querySelector('b').textContent = accounts.filter(a => !state || a.access_status === state).length;
  });
  const rows = accounts.filter(a => (!filter || a.access_status === filter) &&
    [a.name, a.email].some(value => (value || '').toLowerCase().includes(query)));
  document.getElementById('accountNotice').textContent = rows.length ? 'Hiển thị ' + rows.length + ' trong ' + accounts.length + ' tài khoản' : 'Không có tài khoản phù hợp.';
  list.replaceChildren();
  for (const a of rows) {
    const row = document.createElement('div');
    row.className = 'account-row';
    row.innerHTML = '<i aria-hidden="true"></i><div><strong></strong><p></p></div><small></small><span></span>';
    const avatar = row.querySelector('i');
    const initials = (a.name || 'Giáo viên').trim().split(/\s+/);
    avatar.textContent = (initials.length > 1 ? initials[0][0] : '') + initials.at(-1).slice(0,1);
    avatar.style.setProperty('--tone', String((a.email || '').length * 43 % 360));
    row.querySelector('strong').textContent = a.name || 'Giáo viên';
    row.querySelector('p').textContent = a.email;
    const badge = row.querySelector('span');
    row.querySelector('small').textContent = a.is_admin ? 'Quản trị viên' : 'Giáo viên';
    badge.textContent = accountLabels[a.access_status];
    badge.className = a.access_status;
    if (!a.is_admin) {
      const lock = a.access_status === 'active';
      const button = document.createElement('button');
      button.textContent = lock ? 'Khóa' : a.access_status === 'pending' ? 'Duyệt' : 'Mở khóa';
      if (lock) button.className = 'lock-account';
      button.onclick = async () => {
        if (!await confirmAccess(button.textContent, a)) return;
        button.disabled = true;
        const { error } = await supabase.rpc('daquiz_set_access', {
          target: a.id, expected: a.access_status, next_status: lock ? 'locked' : 'active'
        });
        await loadAccounts();
        if (error) showAppNotice('Không thể thay đổi quyền. Hãy kiểm tra lại trạng thái tài khoản.');
      };
      row.append(button);
    } else {
      const dash = document.createElement("aside");
      dash.textContent = "—";
      row.append(dash);
    }
    list.append(row);
  }
}
