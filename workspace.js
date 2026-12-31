// Shared presentation for teacher views. The score calculation stays in teacher.html.
const workspace = (() => {
  const el = id => document.getElementById(id);
  const paths = {
    book:'M4 4h16v16H4zM8 4v16M12 9h4M12 13h3',
    exam:'M8 5H5v16h14V5h-3M9 3h6v4H9zM9 12h6M9 16h4',
    clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
    check:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0m-13 0 3 3 5-6',
    chart:'M4 4v16h16M9 15v-4m5 4V5m5 10V9',
    crown:'M3 7l5 4 4-7 4 7 5-4-2 10H5zM6 21h12',
    bolt:'M14 2 4 14h7l-1 8 10-12h-7z',
    profile:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',
    lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m-4 4v3',
    plus:'M5 12h14M12 5v14',
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 6 6',
    qr:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h4m-7 4h3m4 0v-1',
    trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7'
  };
  const icon = key => `<svg class="ws-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[key]}"/></svg>`;
  const state = t => t.start_time && Date.now()<Date.parse(t.start_time)?'future':
    t.end_time && Date.now()>=Date.parse(t.end_time)?'closed':'open';
  const labels={open:'Đang mở',future:'Sắp mở',closed:'Đã đóng'};
  const status=t=>`<span class="ws-state ${state(t)}">${labels[state(t)]}</span>`;
  const date=value=>value?new Date(value).toLocaleString('vi-VN',{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit',year:'numeric'}):'Không giới hạn';
  const empty=(symbol,label,detail='')=>`<div class="ws-empty">${icon(symbol)}<h3>${label}</h3><p>${detail}</p></div>`;
  const hints={
    resultContent:['chart','Xem kết quả bài thi','Chọn một đề để xem phân bố điểm và bài làm của từng học sinh.'],
    leaderboardContent:['crown','Chưa chọn bài kiểm tra','Chọn một đề để theo dõi thứ hạng. Bảng tự cập nhật mỗi 10 giây.'],
    battleContent:['bolt','Sẵn sàng thi đấu','Chọn một đề và nhấn Bắt đầu. Điểm thi đấu tính cả độ chính xác và tốc độ.']
  };
  function reset(id){el(id).innerHTML=empty(...hints[id]);}
  function options(id){
    const pick=el(id),old=pick.value;
    pick.replaceChildren(new Option(allTests.length?'Chọn bài kiểm tra…':'Chưa có bài kiểm tra',''));
    allTests.forEach(t=>pick.add(new Option([t.title,t.test_code].filter(Boolean).join(' · '),t.id)));
    if(allTests.some(t=>t.id===old))pick.value=old;
    pick.disabled=!allTests.length;
    return pick.value;
  }
  function navigate(name){
    const nav=el('wsNav');
    nav.replaceChildren();
    document.querySelectorAll('#sidebar [data-section]:not([hidden])').forEach(a=>{
      nav.add(new Option(a.textContent.trim(),a.dataset.section));
      if(a.dataset.section===name)a.setAttribute('aria-current','page');
      else a.removeAttribute('aria-current');
    });
    nav.value=name;
    window.scrollTo(0,0);
  }
  function init(){
    document.querySelectorAll('[data-ws]').forEach(node=>node.innerHTML=icon(node.dataset.ws));
    el('wsFind').oninput=tests;
    el('wsStatus').onchange=tests;
    el('battleTestSelect').onchange=()=>{stopBattle();reset('battleContent');};
    el('testList').onclick=e=>{
      const button=e.target.closest('[data-op]');
      if(!button)return;
      const t=allTests.find(q=>q.id===button.closest('article').dataset.id);
      if(!t)return;
      const actions={view:()=>viewTestDetails(t.id),time:()=>openEditTimeModal(t.id),qr:()=>showQRModal(t.test_code,t.title),remove:()=>deleteTest(t.id)};
      actions[button.dataset.op]();
    };
    el('dashboardRecentTests').onclick=e=>{
      const target=e.target.closest('[data-test]');
      if(target)viewTestDetails(target.dataset.test);
    };
    document.querySelectorAll('#sidebar a').forEach(a=>a.addEventListener('click',e=>e.preventDefault()));
  }
  function tests(){
    const term=el('wsFind').value.trim().toLowerCase(),filter=el('wsStatus').value;
    const rows=allTests.filter(t=>(!filter||filter===state(t))&&[t.title,t.test_code].some(v=>v?.toLowerCase().includes(term)||!term));
    el('wsTotal').textContent=rows.length+' / '+allTests.length+' bài kiểm tra';
    el('testList').innerHTML=rows.map(t=>`<article class="ws-card ws-test" data-id="${escapeHtml(t.id)}">
      <div class="ws-flex">${status(t)}<span class="ws-code">${escapeHtml(t.test_code||'Chưa có mã')}</span></div>
      <h3>${escapeHtml(t.title||'Chưa đặt tên')}</h3>
      <div class="ws-meta">${icon('exam')}${t.questions?.length||0} câu ${icon('clock')}${Number(t.duration)} phút ${t.strict_mode?.enabled?icon('lock')+' Nghiêm túc':''}</div>
      <dl><dt>Mở đề</dt><dd>${date(t.start_time)}</dd><dt>Đóng đề</dt><dd>${date(t.end_time)}</dd></dl>
      <div class="ws-actions"><button data-op="view">Xem chi tiết →</button>
      ${[['time','clock','Chỉnh thời gian'],['qr','qr','Mở mã QR'],['remove','trash','Xóa bài thi']].map(([op,symbol,label])=>`<button data-op="${op}" title="${label}" aria-label="${label}">${icon(symbol)}</button>`).join('')}</div></article>`).join('')||
      empty('exam',allTests.length?'Không có đề phù hợp':'Chưa có bài kiểm tra',allTests.length?'Thử đổi từ khóa hoặc trạng thái.':'Tạo đề đầu tiên từ ngân hàng câu hỏi.');
  }
  function bars(rows,max){
    return rows.map(([title,value],i)=>`<div class="ws-bar"><span title="${escapeHtml(title)}">${escapeHtml(title)}</span><div><i style="width:${Math.min(100,Math.max(0,value/max*100))}%;background:var(--bar${i%5})"></i></div><strong>${value}</strong></div>`).join('');
  }
  function dashboard(byTest,completed){
    const scores=byTest.filter(item=>completed.some(s=>s.test_id===item.test.id)).slice(0,5);
    el('dashboardScoreChart').innerHTML=bars(scores.map(({test,avg})=>[test.title,Number(avg.toFixed(1))]),10)||'<p>Chưa có điểm để thống kê.</p>';
    el('dashboardRecentTests').innerHTML=allTests.slice(0,4).map(t=>`<button data-test="${escapeHtml(t.id)}"><strong>${escapeHtml(t.title)}</strong>${status(t)}</button>`).join('')||'<p>Chưa có bài kiểm tra.</p>';
  }
  function distribution(values){
    el('scoreChart').innerHTML=bars(['Dưới 2','2 đến dưới 4','4 đến dưới 6','6 đến dưới 8','8 đến 10'].map((label,i)=>[label,values[i]]),Math.max(1,...values));
  }
  function offline(id){
    el(id).innerHTML=empty('clock','Chưa tải được bảng điểm','Hệ thống sẽ tự thử lại.');
  }
  function ranking(test,rows,inProgress,battle=false){
    const score=s=>battle?s.battleScore:getSubmissionScoreOn10(s,test);
    const best=rows[0],max=battle?(best?.battleScore||1):10;
    const metrics=[['check',rows.length,'Đã nộp'],['clock',inProgress.length,'Đang làm bài'],
      ['chart',rows.length?(battle?score(best):Number((rows.reduce((n,s)=>n+score(s),0)/rows.length).toFixed(1))):'—',battle?'Điểm cao nhất':'Trung bình / 10']];
    const content=el(battle?'battleContent':'leaderboardContent');
    const html=rows.slice(0,50).map((s,i)=>`<div class="ws-rank">
      <b>${i+1}</b><div><strong>${escapeHtml(s.student_name||'Ẩn danh')}</strong>
      <small>${battle?Math.round(s.accuracy*100)+'% đúng · '+s.timeStr:'Lần thi '+(Number(s.attempt_number)||1)}</small></div>
      <progress aria-label="Điểm" max="${max}" value="${score(s)}"></progress><strong>${score(s)}<small>${battle?' điểm':' / 10'}</small></strong></div>`).join('');
    content.innerHTML=`<div class="ws-metrics">${metrics.map(([key,val,label])=>`<div class="ws-card ws-metric">${icon(key)}<div><strong>${val}</strong><span>${label}</span></div></div>`).join('')}</div>
      <div class="ws-card ws-board"><div class="ws-flex"><h3>${icon(battle?'bolt':'crown')}${battle?'Điểm thi đấu':'Thứ hạng'}</h3><small class="ws-time">Cập nhật lúc ${new Date().toLocaleTimeString('vi-VN')}</small></div>
      ${html||empty('clock','Đang chờ bài nộp','Kết quả sẽ xuất hiện tại đây.')}</div>`;
  }
  return {offline,navigate,icon,init,tests,dashboard,distribution,ranking,options,reset};
})();
