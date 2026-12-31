// Teacher question bank. Data is shared with the test builder and dashboard.
const bank = (() => {
  const el = id => document.getElementById(id);
  const types = {single:'Một đáp án',multiple:'Nhiều đáp án',truefalse:'Đúng / Sai'};
  const paths = {
    add:'M12 5v14M5 12h14',folder:'M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9H3z',
    edit:'m15 5 4 4M4 20l5-1L21 7l-4-4L5 15z',trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0zm-2 5 6 6',
    check:'m5 12 4 4L19 6',close:'M6 6l12 12M18 6 6 18',down:'m6 9 6 6 6-6',
    upload:'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',image:'M3 4h18v16H3zM3 17l6-6 4 4 3-3 5 5M15 8h1',
    sparkle:'m10 4 2 7 7 2-7 2-2 7-2-7-7-2 7-2zM19 2v6m-3-3h6',
    print:'M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6z'
  };
  const icon = key => '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[key]+'"/></svg>';
  const fold = text => String(text || '').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replaceAll('đ','d');
  const letter = i => i<26 ? String.fromCharCode(i+65) : String(i+1);
  const category = q => q.category?.trim() || '';
  const size = 10;
  let page = 1, kind = '', show = true, request = 0;
  const unfiled = '__daquiz_unfiled__';

  function init() {
    document.querySelectorAll('#section-questions [data-icon]').forEach(node=>node.innerHTML=icon(node.dataset.icon));
    const tools = el('bankTools');
    document.addEventListener('click', e => {
      if (!tools.contains(e.target) || e.target.closest('button')) tools.open=false;
    });
    tools.onkeydown = e => { if(e.key==='Escape') tools.open=false; };
    el('qFilterSearch').oninput = resetPage;
    el('qFilterCategory').onchange = resetPage;
    el('qSort').onchange = resetPage;
    el('qFilterType').onclick = e => {
      const button=e.target.closest('button');
      if (button) { kind=button.dataset.type; resetPage(); }
    };
    el('bankAnswers').onchange = e => {
      show=e.target.checked;
      el('questionList').querySelectorAll('details').forEach(d=>d.open=show);
    };
    el('questionList').onclick = e => {
      const button=e.target.closest('button[data-action]');
      if (!button) return;
      const q=allQuestions.find(item=>item.id===button.closest('article').dataset.id);
      if(q) button.dataset.action==='edit' ? editor(q) : remove(q);
    };
  }

  async function load(){
    const seq=++request;
    const status=el('bankError');
    status.hidden=true;
    try {
      const data=[];
      // Read in stable batches when the API caps the number of rows per request.
      do {
        const {data:batch,error,count}=await supabase.from('questions')
          .select('*',{count:'exact'}).eq('teacher_id',currentUser.id)
          .order('created_at',{ascending:false}).order('id').range(data.length,data.length+499);
        if(seq!==request)return;
        if(error || !batch)throw error;
        data.push(...batch);
        if(!batch.length || data.length>=count || count==null)break;
      } while(true);
      allQuestions=data;
      const select=el('qFilterCategory'), previous=select.value;
      const categories=[...new Set(data.map(category).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'vi'));
      select.replaceChildren(new Option('Tất cả chủ đề',''));
      if(data.some(q=>!category(q)))select.add(new Option('Chưa phân loại',unfiled));
      categories.forEach(c=>select.add(new Option(c,c)));
      if([...select.options].some(o=>o.value===previous))select.value=previous;
      render();
    } catch(error) {
      if(seq===request)status.hidden=false;
    }
  }

  function resetPage(){page=1;render();}
  function reset(){
    kind='';
    el('qFilterCategory').value=el('qFilterSearch').value='';
    el('qSort').value='new';
    resetPage();
  }
  function folder(name){
    reset();
    el('qFilterCategory').value=name==='(Chưa phân loại)'?unfiled:name.trim();
    resetPage();
    closeModal();
  }
  function render(){
    const term=fold(el('qFilterSearch').value.trim()),cat=el('qFilterCategory').value;
    const pool=allQuestions.filter(q=>(!cat || (category(q)||unfiled)===cat) &&
      (!term || fold([q.content,q.category,...(q.options||[])].join(' ')).includes(term)));
    el('qFilterType').innerHTML=Object.entries({'':'Tất cả',...types}).map(([key,label])=>
      `<button data-type="${key}" aria-pressed="${kind===key}">${label}<b>${key?pool.filter(q=>q.type===key).length:pool.length}</b></button>`).join('');
    const rows=pool.filter(q=>!kind||q.type===kind);
    if(el('qSort').value==='old')rows.reverse();
    const pages=Math.max(1,Math.ceil(rows.length/size));
    page=Math.min(pages,Math.max(1,page));
    const start=(page-1)*size;
    el('bankReset').hidden=!(kind||cat||term);
    el('bankCount').textContent=rows.length ? `${start+1}–${Math.min(start+size,rows.length)} / ${rows.length} câu hỏi` : '0 câu hỏi';
    el('bankPager').hidden=pages===1;
    el('bankPage').textContent=page+' / '+pages;
    el('bankPrev').disabled=page===1;
    el('bankNext').disabled=page===pages;
    el('questionList').innerHTML=rows.length?rows.slice(start,start+size).map((q,i)=>card(q,start+i+1)).join(''):
      `<div class="bank-empty"><img alt="" src="empty-state.svg"><h3>${allQuestions.length?'Không tìm thấy câu hỏi':'Chưa có câu hỏi nào'}</h3>
      <button class="bank-primary" onclick="bank.${allQuestions.length?'reset':'editor'}()">${allQuestions.length?'Xóa bộ lọc':'Thêm câu hỏi đầu tiên'}</button></div>`;
  }
  function turn(delta){page+=delta;render();el('bankFilters').scrollIntoView({block:'start'});}
  function card(q,n){
    const esc=escapeHtml;
    return `<article class="bank-card" data-id="${esc(q.id)}">
      <div class="bank-meta"><strong>Câu ${String(n).padStart(2,'0')}</strong>
        <span class="bank-tag ${esc(q.type)}">${types[q.type] || 'Khác'}</span>
        <span class="bank-folder">${icon('folder')}${esc(category(q)||'Chưa phân loại')}</span>
        <span class="bank-score">${esc(q.points??1)} điểm</span>
      </div>
      <div class="bank-actions">
        <button data-action="edit" title="Sửa câu hỏi" aria-label="Sửa câu ${n}">${icon('edit')}</button>
        <button data-action="delete" title="Xóa câu hỏi" aria-label="Xóa câu ${n}">${icon('trash')}</button>
      </div>
      <h3>${esc(q.content)}</h3>
      ${q.image_url ? `<a href="${esc(q.image_url)}" target="_blank" rel="noopener noreferrer"><img loading="lazy" src="${esc(q.image_url)}" alt="Hình minh họa câu ${n}"></a>`:''}
      <details ${show?'open':''}><summary>${icon('down')} Đáp án (${q.options?.length||0})</summary>
        <div class="bank-grid">${(q.options||[]).map((opt,i)=>{
          const right=q.correct_answers?.includes(i);
          return `<div class="bank-option ${right?'right':''}"><b>${letter(i)}</b><span>${esc(opt)}</span>${right?'<i aria-label="Đáp án đúng">'+icon('check')+'</i>':''}</div>`;
        }).join('')}</div>
      </details></article>`;
  }

  function used(q){
    return allTests.some(test=>test.questions?.some(item=>(item.questionId||item.id)===q.id));
  }
  async function remove(q){
    if(used(q))return showAppNotice('Câu hỏi đang được dùng trong đề thi. Hãy gỡ khỏi đề trước khi xóa.','warning');
    if(!await showConfirmModal(escapeHtml(q.content).slice(0,160)+'<br><br>Thao tác này không thể hoàn tác.','Xóa câu hỏi?'))return;
    const {error}=await supabase.from('questions').delete().eq('id',q.id).eq('teacher_id',currentUser.id).select('id').single();
    if(error)return showAppNotice('Không thể xóa câu hỏi. Hãy thử lại.');
    await load();
    showAppNotice('Đã xóa câu hỏi.','success');
  }

  function editor(q=null,newCategory=null){
    const dialog=el('bankEditor');
    const esc=escapeHtml;
    const current=el('qFilterCategory').value;
    const initialCategory=newCategory??q?.category??(current===unfiled?'':current);
    const labels=[...new Set(allQuestions.map(category).filter(Boolean))];
    dialog.innerHTML=`<form id="bankForm">
      <div class="bank-title"><h2 id="bankEditorTitle">${q?'Sửa':'Thêm'} câu hỏi</h2>
        <button type="button" aria-label="Đóng" data-cancel>${icon('close')}</button></div>
      <div class="bank-fields">
        ${q&&used(q)?'<p class="bank-warning">Câu này đã có trong đề thi. Thay đổi sẽ áp dụng cho các đề đang sử dụng câu hỏi.</p>':''}
        <div class="bank-grid">
          <label>Loại câu hỏi<select id="qType" ${q?'disabled':''}>${Object.entries(types).map(([key,name])=>`<option value="${key}">${name}</option>`).join('')}</select></label>
          <label>Chủ đề<input id="qCategory" list="bankCategories" placeholder="Chọn hoặc nhập chủ đề" value="${esc(initialCategory)}"></label>
          <datalist id="bankCategories">${labels.map(c=>'<option value="'+esc(c)+'"></option>').join('')}</datalist>
        </div>
        <label>Nội dung câu hỏi<textarea id="qContent" required rows="3" placeholder="Nhập câu hỏi…">${esc(q?.content)}</textarea></label>
        <div class="bank-file"><input id="qImageInput" type="file" hidden accept="image/jpeg,image/png,image/gif,image/webp">
          <button type="button" id="bankPick">${icon('image')} Thêm ảnh</button><small>JPG, PNG, GIF, WebP · tối đa 5 MB</small></div>
        <div id="bankPreview"></div>
        <div class="bank-answer-title">Các đáp án <small id="bankGuide"></small></div>
        <div id="bankChoices"></div>
        <button type="button" id="bankAdd">${icon('add')} Thêm đáp án</button>
        <label id="bankTF">Đáp án đúng<select id="tfAnswer"><option value="0">Đúng</option><option value="1">Sai</option></select></label>
      </div>
      <div class="bank-foot"><p role="alert" id="bankFeedback"></p>
        <button type="button" data-cancel>Hủy</button><button class="bank-primary" type="submit">${q?'Lưu thay đổi':'Lưu câu hỏi'}</button>
      </div></form>`;
    const form=el('bankForm'),type=el('qType'),choices=el('bankChoices'),feedback=el('bankFeedback');
    type.value=q?.type||kind||'single';
    el('tfAnswer').value=String(q?.correct_answers?.[0]??0);
    let file=null,url=q?.image_url||null,temp=null,busy=false;
    function picture(){
      const preview=el('bankPreview');
      preview.innerHTML=url||temp?`<img src="${esc(temp||url)}" alt="Ảnh câu hỏi"><button type="button">Gỡ ảnh</button>`:'';
      if(preview.lastChild)preview.lastChild.onclick=()=>{
        if(temp)URL.revokeObjectURL(temp);
        file=temp=url=null;picture();
      };
    }
    picture();
    el('bankPick').onclick=()=>el('qImageInput').click();
    el('qImageInput').onchange=e=>{
      const next=e.target.files[0];e.target.value='';
      if(!next)return;
      if(!['image/jpeg','image/png','image/gif','image/webp'].includes(next.type)||next.size>5242880){
        feedback.textContent='Chọn ảnh đúng định dạng, tối đa 5 MB.';return;
      }
      if(temp)URL.revokeObjectURL(temp);
      file=next;temp=URL.createObjectURL(file);feedback.textContent='';picture();
    };
    function sync(){
      const tf=type.value==='truefalse',multi=type.value==='multiple';
      choices.hidden=el('bankAdd').hidden=dialog.querySelector('.bank-answer-title').hidden=tf;
      el('bankTF').hidden=!tf;
      el('bankGuide').textContent=multi?'Chọn các đáp án đúng':'Chọn một đáp án đúng';
      if(tf)return;
      let selected=false;
      [...choices.children].forEach((row,i)=>{
        const input=row.firstElementChild;
        if(input.checked&&!multi&&selected)input.checked=false;
        selected ||= input.checked;
        input.type=multi?'checkbox':'radio';
        input.setAttribute('aria-label','Đáp án '+letter(i)+' đúng');
        row.children[1].placeholder='Đáp án '+letter(i);
        row.lastElementChild.disabled=choices.children.length<=2;
        row.lastElementChild.setAttribute('aria-label','Xóa đáp án '+letter(i));
      });
    }
    function add(value='',correct=false){
      const row=document.createElement('div');
      row.innerHTML=`<input name="correctOpt" type="checkbox"><input type="text" class="option-text"><button type="button">${icon('close')}</button>`;
      row.firstElementChild.checked=correct;
      row.children[1].value=value;
      row.lastElementChild.onclick=()=>{row.remove();sync();};
      choices.append(row);
    }
    const options=q&&q.type!=='truefalse'?q.options:['','','',''];
    options.forEach((opt,i)=>add(opt,q?.correct_answers?.includes(i)));
    el('bankAdd').onclick=()=>{add();sync();choices.lastElementChild.children[1].focus();};
    type.onchange=sync;sync();
    dialog.querySelectorAll('[data-cancel]').forEach(b=>b.onclick=()=>dialog.close());
    dialog.oncancel=e=>{if(busy)e.preventDefault();};
    dialog.onclose=()=>{if(temp)URL.revokeObjectURL(temp);dialog.replaceChildren();};
    form.onsubmit=async e=>{
      e.preventDefault();
      if(busy)return;
      const content=el('qContent').value.trim();
      if(!content){feedback.textContent='Vui lòng nhập nội dung câu hỏi.';return;}
      const answers=[],correct=[];
      if(type.value==='truefalse'){
        answers.push('True','False');correct.push(Number(el('tfAnswer').value));
      }else{
        for(const row of choices.children){
          const text=row.children[1].value.trim();
          if(!text&&row.firstElementChild.checked){feedback.textContent='Đáp án đúng không được để trống.';return;}
          if(!text)continue;
          if(row.firstElementChild.checked)correct.push(answers.length);
          answers.push(text);
        }
      }
      if(answers.length<2||!correct.length){feedback.textContent='Nhập ít nhất hai đáp án và chọn đáp án đúng.';return;}
      const payload={type:type.value,category:el('qCategory').value.trim(),content,options:answers,correct_answers:correct,points:q?.points??1};
      const enabled=[...form.querySelectorAll(':enabled')];
      busy=true;enabled.forEach(node=>node.disabled=true);
      feedback.textContent='Đang lưu…';
      try{
        if(file){
          const path=currentUser.id+'/'+crypto.randomUUID()+'.'+file.type.split('/')[1];
          const bucket=supabase.storage.from('question-images');
          const upload=await bucket.upload(path,file);
          if(upload.error)throw new Error('Không tải được ảnh. Hãy thử lại.');
          url=bucket.getPublicUrl(path).data.publicUrl;
          file=null;
        }
        payload.image_url=url;
        const table=supabase.from('questions');
        const op=q?table.update(payload).eq('id',q.id).eq('teacher_id',currentUser.id):table.insert({...payload,teacher_id:currentUser.id});
        const {error}=await op.select('id').single();
        if(error)throw new Error('Không lưu được câu hỏi. Hãy kiểm tra kết nối và quyền truy cập.');
        dialog.close();
        if(!q)reset();
        await load();
        showAppNotice(q?'Đã lưu thay đổi.':'Đã thêm câu hỏi.','success');
      }catch(error){
        feedback.textContent=error.message;
      }finally{busy=false;enabled.forEach(node=>node.disabled=false);}
    };
    dialog.showModal();
    el('qContent').focus();
  }
  return {init,load,folder,reset,turn,editor};
})();
function loadQuestions(){return bank.load();}
