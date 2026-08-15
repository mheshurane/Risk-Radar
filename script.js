(function(){
  "use strict";

  /* ---------------- date helpers ---------------- */
  const today = new Date(); today.setHours(0,0,0,0);
  const DAY = 86400000;
  function addDays(base,n){ const d = new Date(base); d.setDate(d.getDate()+n); return d; }
  function fmtDate(d){ return d.toLocaleDateString('en-IN',{day:'2-digit',month:'short'}); }
  function fmtDateFull(d){ return d.toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}); }
  function fmtAmount(n){ if(n===null||n===undefined) return '—'; return '₹' + n.toLocaleString('en-IN'); }

  const TYPE_META = {
    'Invoice':  {short:'INV'},
    'Lead':     {short:'LD'},
    'Approval': {short:'APR'},
    'Task':     {short:'TSK'},
    'Follow-up':{short:'FU'}
  };

  /* ---------------- seed data ---------------- */
  function seedData(){
    return [
      {
        id:'INV-1048', type:'Invoice', customer:'Shree Balaji Traders', owner:'Rohit Sharma',
        amount:84500, dueOffset:3, lastActivityOffset:-4, noResponse:true, previousDelayCount:2, ownerAssigned:true,
        timeline:[
          [-60,'Previous invoice INV-0812 paid 6 days late'],
          [-30,'Previous invoice INV-0987 paid 9 days late'],
          [-12,'Invoice INV-1048 generated and sent to Shree Balaji Traders'],
          [-8,'Payment reminder email sent'],
          [-4,'Customer opened the invoice link'],
        ]
      },
      {
        id:'LD-2204', type:'Lead', customer:'Kavita Enterprises (property enquiry)', owner:null,
        amount:null, dueOffset:5, lastActivityOffset:-4, noResponse:true, previousDelayCount:0, ownerAssigned:false,
        timeline:[
          [-6,'Lead captured from property enquiry form'],
          [-4,'Auto-acknowledgement email sent'],
        ]
      },
      {
        id:'APR-882', type:'Approval', customer:'Om Sai Industries — vendor payment', owner:'Deepak Verma',
        amount:150000, dueOffset:1, lastActivityOffset:-4, noResponse:true, previousDelayCount:0, ownerAssigned:true,
        timeline:[
          [-5,'Approval request submitted by Rohit Sharma'],
          [-4,'Reminder sent to manager Deepak Verma'],
        ]
      },
      {
        id:'TSK-391', type:'Task', customer:'Nandi Textiles — GST filing prep', owner:'Priya Iyer',
        amount:null, dueOffset:6, lastActivityOffset:0, noResponse:false, previousDelayCount:0, ownerAssigned:true,
        timeline:[
          [-5,'Task created: GST filing prep'],
          [-2,'Checklist updated'],
          [0,'Draft filing uploaded'],
        ]
      },
      {
        id:'INV-1102', type:'Invoice', customer:'Patel Hardware Mart', owner:'Rohit Sharma',
        amount:32000, dueOffset:10, lastActivityOffset:-1, noResponse:false, previousDelayCount:0, ownerAssigned:true,
        timeline:[
          [-6,'Invoice INV-1102 sent to Patel Hardware Mart'],
          [-1,'Customer confirmed payment is scheduled'],
        ]
      },
      {
        id:'LD-2231', type:'Lead', customer:'Trivedi Constructions — demo request', owner:'Ankit Mehta',
        amount:null, dueOffset:2, lastActivityOffset:-2, noResponse:true, previousDelayCount:0, ownerAssigned:true,
        timeline:[
          [-4,'Demo request received from Trivedi Constructions'],
          [-2,'Demo call scheduled, awaiting confirmation'],
        ]
      },
      {
        id:'APR-905', type:'Approval', customer:'Meera Retail — discount approval', owner:'Deepak Verma',
        amount:18000, dueOffset:4, lastActivityOffset:0, noResponse:false, previousDelayCount:0, ownerAssigned:true,
        timeline:[
          [-3,'Discount approval requested'],
          [0,'Approved by Deepak Verma'],
        ]
      },
      {
        id:'FU-3310', type:'Follow-up', customer:'Ashoka Motors — payment reminder', owner:'Neha Kulkarni',
        amount:56000, dueOffset:1, lastActivityOffset:-5, noResponse:true, previousDelayCount:1, ownerAssigned:true,
        timeline:[
          [-40,'Previous invoice paid 5 days late'],
          [-10,'Invoice INV-0990 sent to Ashoka Motors'],
          [-5,'First payment reminder sent'],
        ]
      },
      {
        id:'INV-1130', type:'Invoice', customer:'Sunrise Apparel Co.', owner:null,
        amount:120000, dueOffset:-2, lastActivityOffset:-6, noResponse:true, previousDelayCount:1, ownerAssigned:false,
        timeline:[
          [-40,'Previous invoice INV-1090 paid 7 days late'],
          [-20,'Invoice INV-1130 sent to Sunrise Apparel Co.'],
          [-6,'Customer last opened reminder email'],
        ]
      },
      {
        id:'TSK-402', type:'Task', customer:'Deshmukh Foods — vendor onboarding', owner:'Priya Iyer',
        amount:null, dueOffset:3, lastActivityOffset:-1, noResponse:false, previousDelayCount:0, ownerAssigned:true,
        timeline:[
          [-4,'Task assigned to Priya Iyer'],
          [-1,'Vendor documents uploaded'],
        ]
      },
      {
        id:'LD-2250', type:'Lead', customer:'Rane Electricals — bulk order enquiry', owner:'Ankit Mehta',
        amount:null, dueOffset:7, lastActivityOffset:-3, noResponse:true, previousDelayCount:0, ownerAssigned:true,
        timeline:[
          [-5,'Bulk order enquiry received from Rane Electricals'],
          [-3,'Spec sheet shared with customer'],
        ]
      },
      {
        id:'APR-920', type:'Approval', customer:'Field team — expense approval', owner:null,
        amount:9200, dueOffset:5, lastActivityOffset:-6, noResponse:true, previousDelayCount:0, ownerAssigned:false,
        timeline:[
          [-8,'Expense approval submitted'],
          [-6,'Reminder sent — no reviewer assigned yet'],
        ]
      },
    ];
  }

  let items = seedData();

  /* ---------------- risk engine ---------------- */
  function computeRisk(item){
    let score = 0;
    const reasons = [];
    const dueDate = addDays(today, item.dueOffset);
    const lastActivityDate = addDays(today, item.lastActivityOffset);
    const daysUntilDue = Math.round((dueDate - today)/DAY);
    const inactiveDays = Math.round((today - lastActivityDate)/DAY);

    if(daysUntilDue < 0){
      const p = 25; score += p;
      reasons.push({text:`Overdue by ${Math.abs(daysUntilDue)} day${Math.abs(daysUntilDue)>1?'s':''}`, points:p});
    } else if(daysUntilDue === 1){
      const p = 20; score += p;
      reasons.push({text:'Due tomorrow', points:p});
    } else if(daysUntilDue <= 3){
      const p = 15; score += p;
      reasons.push({text:`Due within ${daysUntilDue} day${daysUntilDue>1?'s':''}`, points:p});
    }

    if(inactiveDays >= 3 && inactiveDays <= 5){
      const p = 20; score += p;
      reasons.push({text:`No activity for ${inactiveDays} days`, points:p});
    } else if(inactiveDays > 5){
      const p = 20; score += p;
      reasons.push({text:`No activity for ${inactiveDays}+ days`, points:p});
    } else if(inactiveDays >= 1 && inactiveDays <= 2){
      const p = 10; score += p;
      reasons.push({text:`No activity for ${inactiveDays} day${inactiveDays>1?'s':''}`, points:p});
    }

    if(item.noResponse){
      const p = 20; score += p;
      reasons.push({text:'No response from customer / stakeholder', points:p});
    }

    if(item.previousDelayCount > 0){
      const p = Math.min(item.previousDelayCount * 15, 30);
      score += p;
      reasons.push({text:`Previous delay history (${item.previousDelayCount}×)`, points:p});
    }

    if(!item.ownerAssigned){
      const p = 20; score += p;
      reasons.push({text:'No owner assigned', points:p});
    }

    score = Math.min(score, 100);
    let level;
    if(score >= 80) level = 'Critical';
    else if(score >= 60) level = 'High';
    else if(score >= 30) level = 'Medium';
    else level = 'Low';

    reasons.sort((a,b)=> b.points - a.points);

    return { score, level, reasons, dueDate, lastActivityDate, daysUntilDue, inactiveDays };
  }

  function recommendation(item, risk){
    const r = risk.reasons.map(x=>x.text.toLowerCase()).join(' | ');
    if(risk.daysUntilDue < 0){
      return `This is overdue by ${Math.abs(risk.daysUntilDue)} day${Math.abs(risk.daysUntilDue)>1?'s':''} — escalate to ${item.owner || 'a team lead'} and contact the other side today.`;
    }
    if(!item.ownerAssigned){
      return `Assign an owner right away — nothing will move on this until someone is accountable for it.`;
    }
    if(risk.daysUntilDue === 1 && item.noResponse){
      return `Due tomorrow with no response yet — call ${item.owner ? 'the customer' : 'the stakeholder'} directly instead of waiting on email.`;
    }
    if(item.noResponse && risk.inactiveDays >= 3){
      return `No contact in ${risk.inactiveDays} days — send a direct follow-up today rather than another automated reminder.`;
    }
    if(item.previousDelayCount > 0 && risk.daysUntilDue <= 3 && risk.daysUntilDue >= 0){
      return `This account has a history of delays and the deadline is close — prioritise and confirm status now.`;
    }
    if(risk.daysUntilDue <= 3 && risk.daysUntilDue >= 0){
      return `Due within ${risk.daysUntilDue} day${risk.daysUntilDue===1?'':'s'} — send a reminder to stay ahead of the deadline.`;
    }
    if(item.noResponse){
      return `Send a follow-up — there's been no response so far.`;
    }
    return `On track — no action needed, just monitor.`;
  }

  function daysPill(risk){
    if(risk.daysUntilDue < 0) return {label:`Overdue ${Math.abs(risk.daysUntilDue)}d`, cls:'overdue'};
    if(risk.daysUntilDue === 0) return {label:'Due today', cls:'today'};
    if(risk.daysUntilDue === 1) return {label:'Due tomorrow', cls:'soon'};
    if(risk.daysUntilDue <= 3) return {label:`In ${risk.daysUntilDue} days`, cls:'soon'};
    return {label:`In ${risk.daysUntilDue} days`, cls:'ok'};
  }

  const LEVEL_COLOR = { Critical:'#E11D48', High:'#F97316', Medium:'#D97706', Low:'#059669' };

  function ringSVG(score, level, size){
    const color = LEVEL_COLOR[level];
    const cls = size === 'lg' ? 'ring ring-lg' : (size === 'kpi' ? 'ring' : 'ring');
    return `<svg viewBox="0 0 36 36" class="${cls}" role="img" aria-label="Risk score ${score}">
      <g class="ring-rotate">
        <path class="ring-bg" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"/>
        <path style="stroke:${color}" stroke-dasharray="${score}, 100" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"/>
      </g>
      <text x="18" y="19.5" class="ring-text">${score}</text>
    </svg>`;
  }

  /* ---------------- state ---------------- */
  let currentView = 'table';
  let activeType = 'All';
  let activeLevel = 'All';
  let searchTerm = '';
  let openPanelId = null;

  const els = {
    kpiGrid: document.getElementById('kpiGrid'),
    typeChips: document.getElementById('typeChips'),
    levelChips: document.getElementById('levelChips'),
    tableBody: document.getElementById('tableBody'),
    tableView: document.getElementById('tableView'),
    cardView: document.getElementById('cardView'),
    searchInput: document.getElementById('searchInput'),
    viewTableBtn: document.getElementById('viewTableBtn'),
    viewCardBtn: document.getElementById('viewCardBtn'),
    overlay: document.getElementById('overlay'),
    panel: document.getElementById('panel'),
    toastStack: document.getElementById('toastStack'),
  };

  /* ---------------- toast ---------------- */
  function toast(msg){
    const t = document.createElement('div');
    t.className = 'toast';
    t.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="m5 13 4 4L19 7"/></svg><span>${msg}</span>`;
    els.toastStack.appendChild(t);
    setTimeout(()=>{ t.style.opacity='0'; t.style.transform='translateY(6px)'; t.style.transition='all .25s ease'; setTimeout(()=>t.remove(),260); }, 2400);
  }

  /* ---------------- filter chips ---------------- */
  function buildChips(){
    const types = ['All','Invoice','Lead','Approval','Task','Follow-up'];
    els.typeChips.innerHTML = types.map(t=>`<button class="chip ${t===activeType?'active':''}" data-type="${t}">${t}</button>`).join('');
    els.typeChips.querySelectorAll('.chip').forEach(c=>{
      c.addEventListener('click', ()=>{ activeType = c.dataset.type; buildChips(); render(); });
    });

    const levels = [
      {k:'All', cls:''},
      {k:'Critical', cls:'crit'},
      {k:'High', cls:'hi'},
      {k:'Medium', cls:'med'},
      {k:'Low', cls:'low'},
    ];
    els.levelChips.innerHTML = levels.map(l=>`<button class="chip ${l.k===activeLevel?'active '+l.cls:''}" data-level="${l.k}">${l.k}</button>`).join('');
    els.levelChips.querySelectorAll('.chip').forEach(c=>{
      c.addEventListener('click', ()=>{ activeLevel = c.dataset.level; buildChips(); render(); });
    });
  }

  /* ---------------- KPIs ---------------- */
  function renderKPIs(risks){
    const total = risks.length;
    const critical = risks.filter(r=>r.risk.level==='Critical').length;
    const high = risks.filter(r=>r.risk.level==='High').length;
    const medium = risks.filter(r=>r.risk.level==='Medium').length;

    const cards = [
      {label:'Total Items', value:total, sub:'Across all item types', cls:'total', ring: null},
      {label:'Critical Risk', value:critical, sub:'Score 80–100 · act now', cls:'critical', level:'Critical'},
      {label:'High Risk', value:high, sub:'Score 60–79 · act soon', cls:'high', level:'High'},
      {label:'Needs Attention', value:medium, sub:'Medium risk · trending up', cls:'medium', level:'Medium'},
    ];

    els.kpiGrid.innerHTML = cards.map(c=>{
      const ring = c.level ? ringSVG(total ? Math.round((c.value/total)*100) : 0, c.level, 'kpi') : `
        <svg viewBox="0 0 36 36" class="ring">
          <g class="ring-rotate"><path class="ring-bg" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"/></g>
          <text x="18" y="19.5" class="ring-text">${total}</text>
        </svg>`;
      return `<div class="kpi-card ${c.cls}">
        <div>
          <div class="kpi-label">${c.label}</div>
          <div class="kpi-value">${c.value}</div>
          <div class="kpi-sub">${c.sub}</div>
        </div>
        <div class="kpi-ring">${ring}</div>
      </div>`;
    }).join('');
  }

  /* ---------------- filtering ---------------- */
  function getFiltered(){
    const risks = items.map(item => ({ item, risk: computeRisk(item) }));
    return risks.filter(({item, risk})=>{
      if(activeType !== 'All' && item.type !== activeType) return false;
      if(activeLevel !== 'All' && risk.level !== activeLevel) return false;
      if(searchTerm){
        const hay = (item.id + ' ' + item.customer + ' ' + (item.owner||'')).toLowerCase();
        if(!hay.includes(searchTerm.toLowerCase())) return false;
      }
      return true;
    });
  }

  /* ---------------- table render ---------------- */
  function renderTable(rows){
    if(!rows.length){
      els.tableBody.innerHTML = `<tr><td colspan="11"><div class="empty-state"><h3>No items match these filters</h3><p>Try clearing the search or selecting a different type / risk level.</p></div></td></tr>`;
      return;
    }
    els.tableBody.innerHTML = rows.map(({item, risk})=>{
      const pill = daysPill(risk);
      const ownerHtml = item.owner
        ? `<span class="owner-pill"><span class="owner-dot"></span>${item.owner}</span>`
        : `<span class="owner-pill unassigned"><span class="owner-dot"></span>Unassigned</span>`;
      const reasonsHtml = risk.reasons.slice(0,2).map(r=>`<span class="reason-chip">${r.text}</span>`).join('') +
        (risk.reasons.length>2 ? `<span class="reason-chip">+${risk.reasons.length-2} more</span>` : '');
      const reco = recommendation(item, risk);
      return `<tr data-id="${item.id}">
        <td>
          <div class="id-cell">${item.id}</div>
          <span class="type-badge" style="margin-top:4px;">${item.type}</span>
        </td>
        <td>${item.customer}</td>
        <td>${ownerHtml}</td>
        <td class="amt-cell">${fmtAmount(item.amount)}</td>
        <td>${fmtDate(risk.dueDate)}</td>
        <td><span class="days-pill ${pill.cls}">${pill.label}</span></td>
        <td>${risk.inactiveDays===0 ? 'Today' : risk.inactiveDays+'d ago'}</td>
        <td>
          <div class="score-cell">
            ${ringSVG(risk.score, risk.level, 'sm')}
            <span class="level-badge ${risk.level}">${risk.level}</span>
          </div>
        </td>
        <td>${reasonsHtml}</td>
        <td><span class="reco-text" title="${reco.replace(/"/g,'&quot;')}">${reco}</span></td>
        <td><button class="row-action" data-followup="${item.id}">Follow up</button></td>
      </tr>`;
    }).join('');

    els.tableBody.querySelectorAll('tr[data-id]').forEach(tr=>{
      tr.addEventListener('click', (e)=>{
        if(e.target.closest('[data-followup]')) return;
        openPanel(tr.dataset.id);
      });
    });
    els.tableBody.querySelectorAll('[data-followup]').forEach(btn=>{
      btn.addEventListener('click', (e)=>{ e.stopPropagation(); markFollowedUp(btn.dataset.followup); });
    });
  }

  /* ---------------- card render ---------------- */
  function renderCards(rows){
    if(!rows.length){
      els.cardView.innerHTML = `<div class="empty-state" style="grid-column:1/-1;"><h3>No items match these filters</h3><p>Try clearing the search or selecting a different type / risk level.</p></div>`;
      return;
    }
    els.cardView.innerHTML = rows.map(({item, risk})=>{
      const pill = daysPill(risk);
      const ownerText = item.owner ? item.owner : 'Unassigned';
      return `<article class="item-card" data-id="${item.id}">
        <div class="item-card-top">
          <div>
            <span class="type-badge">${item.type}</span>
            <div class="item-card-id" style="margin-top:6px;">${item.id}</div>
            <div class="item-card-cust">${item.customer}</div>
          </div>
          <div class="item-card-ring">${ringSVG(risk.score, risk.level, 'card')}</div>
        </div>
        <div class="item-card-meta">
          <div><b>Owner:</b> ${ownerText}</div>
          ${item.amount!==null ? `<div><b>Amount:</b> ${fmtAmount(item.amount)}</div>` : ''}
          <div><b>Due:</b> ${fmtDate(risk.dueDate)} · <span class="days-pill ${pill.cls}">${pill.label}</span></div>
          <div><b>Last activity:</b> ${risk.inactiveDays===0 ? 'Today' : risk.inactiveDays+'d ago'}</div>
        </div>
        <div class="item-card-foot">
          <span class="level-badge ${risk.level}">${risk.level}</span>
          <button class="row-action" data-followup="${item.id}">Follow up</button>
        </div>
      </article>`;
    }).join('');

    els.cardView.querySelectorAll('.item-card').forEach(card=>{
      card.addEventListener('click', (e)=>{
        if(e.target.closest('[data-followup]')) return;
        openPanel(card.dataset.id);
      });
    });
    els.cardView.querySelectorAll('[data-followup]').forEach(btn=>{
      btn.addEventListener('click', (e)=>{ e.stopPropagation(); markFollowedUp(btn.dataset.followup); });
    });
  }

  /* ---------------- main render ---------------- */
  function render(){
    const rows = getFiltered().sort((a,b)=> b.risk.score - a.risk.score);
    renderKPIs(items.map(item=>({item, risk: computeRisk(item)})));
    renderTable(rows);
    renderCards(rows);
    if(openPanelId) fillPanel(openPanelId);
  }

  /* ---------------- detail panel ---------------- */
  function openPanel(id){
    openPanelId = id;
    fillPanel(id);
    els.overlay.classList.add('open');
    els.panel.classList.add('open');
    els.panel.setAttribute('aria-hidden','false');
  }
  function closePanel(){
    openPanelId = null;
    els.overlay.classList.remove('open');
    els.panel.classList.remove('open');
    els.panel.setAttribute('aria-hidden','true');
  }

  function fillPanel(id){
    const item = items.find(i=>i.id===id);
    if(!item){ closePanel(); return; }
    const risk = computeRisk(item);
    const reco = recommendation(item, risk);

    document.getElementById('panelId').textContent = `${item.id} · ${item.type}`;
    document.getElementById('panelCust').textContent = item.customer;
    document.getElementById('panelRing').innerHTML = ringSVG(risk.score, risk.level, 'lg');
    document.getElementById('panelLevel').innerHTML = `<span class="level-badge ${risk.level}">${risk.level} risk</span>`;
    document.getElementById('panelScoreDesc').textContent =
      risk.level==='Critical' ? 'This needs action today — multiple risk signals are stacking up.' :
      risk.level==='High' ? 'This is likely to slip without intervention soon.' :
      risk.level==='Medium' ? 'Worth keeping an eye on this week.' :
      'On track — no signals of concern right now.';

    const pill = daysPill(risk);
    document.getElementById('panelMeta').innerHTML = `
      <div class="meta-item"><span>Owner</span><b>${item.owner || 'Unassigned'}</b></div>
      <div class="meta-item"><span>Amount</span><b>${fmtAmount(item.amount)}</b></div>
      <div class="meta-item"><span>Due date</span><b>${fmtDateFull(risk.dueDate)}</b></div>
      <div class="meta-item"><span>Days remaining</span><b>${pill.label}</b></div>
      <div class="meta-item"><span>Last activity</span><b>${risk.inactiveDays===0 ? 'Today' : risk.inactiveDays+' day'+(risk.inactiveDays>1?'s':'')+' ago'}</b></div>
      <div class="meta-item"><span>Risk score</span><b>${risk.score} / 100</b></div>
    `;

    document.getElementById('panelReasons').innerHTML = risk.reasons.length
      ? risk.reasons.map(r=>`<li><span>${r.text}</span><span class="reason-pts">+${r.points}</span></li>`).join('')
      : `<li><span>No active risk signals</span><span class="reason-pts">+0</span></li>`;

    document.getElementById('panelReco').textContent = reco;

    const tl = item.timeline.slice().sort((a,b)=>a[0]-b[0]);
    document.getElementById('panelTimeline').innerHTML = tl.map(([offset,text])=>{
      const d = addDays(today, offset);
      return `<li><div class="t-date">${fmtDate(d)}</div><div class="t-text">${text}</div></li>`;
    }).join('');

    const fuBtn = document.getElementById('panelFollowUp');
    fuBtn.onclick = ()=> markFollowedUp(item.id);
  }

  /* ---------------- actions ---------------- */
  function markFollowedUp(id){
    const item = items.find(i=>i.id===id);
    if(!item) return;
    item.lastActivityOffset = 0;
    item.noResponse = false;
    item.timeline.push([0, 'Marked as followed up — awaiting response']);
    render();
    toast(`${id} marked as followed up · risk recalculated`);

    if(openPanelId === id){
      const panelBody = document.querySelector('.panel-body');
      panelBody.classList.remove('fade-flash');
      void panelBody.offsetWidth;
      panelBody.classList.add('fade-flash');
    } else {
      const row = document.querySelector(`tr[data-id="${id}"]`) || document.querySelector(`.item-card[data-id="${id}"]`);
      if(row){ row.classList.remove('fade-flash'); void row.offsetWidth; row.classList.add('fade-flash'); }
    }
  }

  function recalcAll(){
    const btn = document.getElementById('btnRecalc');
    const icon = document.getElementById('recalcIcon');
    btn.disabled = true;
    icon.classList.add('recalc-spin');
    setTimeout(()=>{
      render();
      icon.classList.remove('recalc-spin');
      btn.disabled = false;
      toast('Risk scores recalculated for all items');
    }, 550);
  }

  function resetDemoData(){
    items = seedData();
    activeType = 'All'; activeLevel = 'All'; searchTerm = '';
    els.searchInput.value = '';
    buildChips();
    closePanel();
    render();
    toast('Demo data reset to original state');
  }

  /* ---------------- view toggle ---------------- */
  function setView(v){
    currentView = v;
    els.viewTableBtn.classList.toggle('active', v==='table');
    els.viewCardBtn.classList.toggle('active', v==='card');
    els.tableView.style.display = v==='table' ? 'block' : 'none';
    els.cardView.style.display = v==='card' ? 'grid' : 'none';
  }

  /* ---------------- wire up ---------------- */
  els.searchInput.addEventListener('input', (e)=>{ searchTerm = e.target.value; render(); });
  els.viewTableBtn.addEventListener('click', ()=>setView('table'));
  els.viewCardBtn.addEventListener('click', ()=>setView('card'));
  document.getElementById('btnRecalc').addEventListener('click', recalcAll);
  document.getElementById('btnDemoData').addEventListener('click', resetDemoData);
  document.getElementById('panelClose').addEventListener('click', closePanel);
  document.getElementById('panelCloseBtn').addEventListener('click', closePanel);
  els.overlay.addEventListener('click', closePanel);
  document.addEventListener('keydown', (e)=>{ if(e.key === 'Escape') closePanel(); });

  /* ---------------- init ---------------- */
  buildChips();
  setView('table');
  render();
})();
