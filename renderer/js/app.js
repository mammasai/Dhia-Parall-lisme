/* ============ أدوات مساعدة عامة ============ */
const pageRoot = document.getElementById('page-root');
const pageTitle = document.getElementById('page-title');
const searchWrap = document.getElementById('topbar-search-wrap');
const searchInput = document.getElementById('global-search');
const modalBackdrop = document.getElementById('modal-backdrop');
const modalBox = document.getElementById('modal-box');

let currentPage = 'employees';
let employeesTab = 'list'; // list | wages
let searchTerm = '';

function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => t.classList.remove('show'), 2200);
}

function money(n) {
  return Number(n || 0).toLocaleString('ar-DZ', { maximumFractionDigits: 2 }) + ' دج';
}

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function openModal(html) {
  modalBox.innerHTML = html;
  modalBackdrop.style.display = 'flex';
}
function closeModal() {
  modalBackdrop.style.display = 'none';
  modalBox.innerHTML = '';
}
modalBackdrop.addEventListener('click', (e) => { if (e.target === modalBackdrop) closeModal(); });

/* ============ التنقل بين الصفحات ============ */
document.querySelectorAll('.nav-item').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentPage = btn.dataset.page;
    searchTerm = '';
    searchInput.value = '';
    renderPage();
  });
});

searchInput.addEventListener('input', () => {
  searchTerm = searchInput.value.trim();
  renderPage();
});

function renderPage() {
  if (currentPage === 'employees') {
    pageTitle.textContent = 'العمال والأجور';
    searchWrap.style.display = 'none';
    renderEmployeesPage();
  } else if (currentPage === 'invoices') {
    pageTitle.textContent = 'الفواتير';
    searchWrap.style.display = 'block';
    searchInput.placeholder = 'بحث برقم السيارة، الزبون، رقم الفاتورة...';
    renderInvoicesPage();
  } else if (currentPage === 'debts') {
    pageTitle.textContent = 'الديون';
    searchWrap.style.display = 'block';
    searchInput.placeholder = 'بحث برقم السيارة، الاسم، الهاتف...';
    renderDebtsPage();
  }
}

/* ==================================================================
   صفحة العمال
   ================================================================== */
async function renderEmployeesPage() {
  pageRoot.innerHTML = `
    <div class="tabs">
      <button class="tab-btn ${employeesTab === 'list' ? 'active' : ''}" id="tab-list">قائمة العمال</button>
      <button class="tab-btn ${employeesTab === 'wages' ? 'active' : ''}" id="tab-wages">الأجور (مستلمة / غير مستلمة)</button>
    </div>
    <div id="employees-body"></div>
  `;
  document.getElementById('tab-list').onclick = () => { employeesTab = 'list'; renderEmployeesPage(); };
  document.getElementById('tab-wages').onclick = () => { employeesTab = 'wages'; renderEmployeesPage(); };

  if (employeesTab === 'list') await renderEmployeesList();
  else await renderWagesOverview();
}

async function renderEmployeesList() {
  const body = document.getElementById('employees-body');
  const employees = await window.api.employeesList();

  body.innerHTML = `
    <div class="toolbar">
      <button class="btn btn-primary" id="add-employee">+ إضافة عامل</button>
    </div>
    ${employees.length === 0 ? `
      <div class="empty-state"><div class="icon">👷</div>لا يوجد عمال مسجلين بعد</div>
    ` : `
      <table>
        <thead><tr>
          <th>الاسم</th><th>الهاتف</th><th>المنصب</th><th>الأجر اليومي</th><th></th>
        </tr></thead>
        <tbody>
          ${employees.map(emp => `
            <tr>
              <td>${esc(emp.name)}</td>
              <td>${esc(emp.phone || '—')}</td>
              <td>${esc(emp.position || '—')}</td>
              <td>${money(emp.daily_wage)}</td>
              <td>
                <button class="btn btn-secondary btn-sm" data-detail="${emp.id}">التفاصيل</button>
                <button class="btn btn-danger btn-sm" data-del="${emp.id}">حذف</button>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `}
  `;

  document.getElementById('add-employee').onclick = () => openEmployeeForm();
  body.querySelectorAll('[data-detail]').forEach(b => b.onclick = () => openEmployeeDetail(Number(b.dataset.detail)));
  body.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
    if (confirm('هل تريد حذف هذا العامل؟ سيتم حذف كل سجلات الحضور والأجور المرتبطة به.')) {
      await window.api.employeesDelete(Number(b.dataset.del));
      toast('تم حذف العامل');
      renderEmployeesList();
    }
  });
}

function openEmployeeForm(emp) {
  const isEdit = !!emp;
  openModal(`
    <h2>${isEdit ? 'تعديل بيانات عامل' : 'إضافة عامل جديد'}</h2>
    <div class="form-group"><label>الاسم الكامل</label><input id="f-name" value="${esc(emp?.name || '')}"></div>
    <div class="form-row">
      <div class="form-group"><label>رقم الهاتف</label><input id="f-phone" value="${esc(emp?.phone || '')}"></div>
      <div class="form-group"><label>المنصب</label><input id="f-position" placeholder="ميكانيكي، مساعد..." value="${esc(emp?.position || '')}"></div>
    </div>
    <div class="form-group"><label>الأجر اليومي (دج)</label><input id="f-wage" type="number" value="${emp?.daily_wage || 0}"></div>
    <div class="form-group"><label>ملاحظات</label><textarea id="f-notes" rows="2">${esc(emp?.notes || '')}</textarea></div>
    <div class="modal-actions">
      <button class="btn btn-secondary" id="cancel">إلغاء</button>
      <button class="btn btn-primary" id="save">${isEdit ? 'حفظ التعديلات' : 'إضافة'}</button>
    </div>
  `);
  document.getElementById('cancel').onclick = closeModal;
  document.getElementById('save').onclick = async () => {
    const name = document.getElementById('f-name').value.trim();
    if (!name) return toast('الرجاء إدخال اسم العامل');
    const data = {
      id: emp?.id,
      name,
      phone: document.getElementById('f-phone').value.trim(),
      position: document.getElementById('f-position').value.trim(),
      daily_wage: Number(document.getElementById('f-wage').value) || 0,
      notes: document.getElementById('f-notes').value.trim()
    };
    if (isEdit) await window.api.employeesUpdate(data);
    else await window.api.employeesAdd(data);
    toast(isEdit ? 'تم حفظ التعديلات' : 'تمت إضافة العامل');
    closeModal();
    renderEmployeesList();
  };
}

async function openEmployeeDetail(id) {
  const employees = await window.api.employeesList();
  const emp = employees.find(e => e.id === id);
  const attendance = await window.api.attendanceListByEmployee(id);
  const wages = await window.api.wagesListByEmployee(id);

  openModal(`
    <h2>${esc(emp.name)}</h2>
    <div style="color:var(--text-dim); font-size:13px; margin-bottom:16px;">
      ${esc(emp.position || '—')} · ${esc(emp.phone || 'بلا هاتف')} · أجر يومي ${money(emp.daily_wage)}
    </div>

    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
      <strong style="font-size:14px;">سجل الحضور (بداية / نهاية العمل)</strong>
      <button class="btn btn-secondary btn-sm" id="add-att">+ إضافة يوم</button>
    </div>
    <table style="margin-bottom:20px;">
      <thead><tr><th>التاريخ</th><th>الدخول</th><th>الخروج</th><th></th></tr></thead>
      <tbody id="att-body">
        ${attendance.length === 0 ? `<tr><td colspan="4" style="color:var(--text-dim); text-align:center;">لا توجد سجلات</td></tr>` :
          attendance.map(a => `
            <tr>
              <td>${a.work_date}</td><td>${a.time_in || '—'}</td><td>${a.time_out || '—'}</td>
              <td><button class="btn btn-danger btn-sm" data-att-del="${a.id}">حذف</button></td>
            </tr>
          `).join('')}
      </tbody>
    </table>

    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
      <strong style="font-size:14px;">الأجور</strong>
      <button class="btn btn-secondary btn-sm" id="add-wage">+ إضافة أجرة</button>
    </div>
    <table>
      <thead><tr><th>التاريخ</th><th>المبلغ</th><th>الحالة</th><th></th></tr></thead>
      <tbody id="wage-body">
        ${wages.length === 0 ? `<tr><td colspan="4" style="color:var(--text-dim); text-align:center;">لا توجد سجلات</td></tr>` :
          wages.map(w => `
            <tr>
              <td>${w.wage_date}</td><td>${money(w.amount)}</td>
              <td><span class="pill ${w.paid ? 'pill-good' : 'pill-bad'}">${w.paid ? 'مستلمة' : 'لم تُستلم'}</span></td>
              <td>
                <button class="btn btn-secondary btn-sm" data-wage-toggle="${w.id}" data-paid="${w.paid}">${w.paid ? 'إلغاء الاستلام' : 'تأكيد الاستلام'}</button>
                <button class="btn btn-danger btn-sm" data-wage-del="${w.id}">حذف</button>
              </td>
            </tr>
          `).join('')}
      </tbody>
    </table>

    <div class="modal-actions">
      <button class="btn btn-secondary" id="close-detail">إغلاق</button>
      <button class="btn btn-primary" id="edit-emp">تعديل بيانات العامل</button>
    </div>
  `);

  document.getElementById('close-detail').onclick = closeModal;
  document.getElementById('edit-emp').onclick = () => openEmployeeForm(emp);

  document.getElementById('add-att').onclick = () => {
    openModal(`
      <h2>إضافة يوم عمل</h2>
      <div class="form-group"><label>التاريخ</label><input id="a-date" type="date" value="${todayStr()}"></div>
      <div class="form-row">
        <div class="form-group"><label>وقت الدخول</label><input id="a-in" type="time"></div>
        <div class="form-group"><label>وقت الخروج</label><input id="a-out" type="time"></div>
      </div>
      <div class="modal-actions">
        <button class="btn btn-secondary" id="cancel">إلغاء</button>
        <button class="btn btn-primary" id="save">إضافة</button>
      </div>
    `);
    document.getElementById('cancel').onclick = () => openEmployeeDetail(id);
    document.getElementById('save').onclick = async () => {
      await window.api.attendanceAdd({
        employee_id: id,
        work_date: document.getElementById('a-date').value || todayStr(),
        time_in: document.getElementById('a-in').value,
        time_out: document.getElementById('a-out').value
      });
      toast('تمت إضافة السجل');
      openEmployeeDetail(id);
    };
  };

  document.getElementById('add-wage').onclick = () => {
    openModal(`
      <h2>إضافة أجرة</h2>
      <div class="form-row">
        <div class="form-group"><label>التاريخ</label><input id="w-date" type="date" value="${todayStr()}"></div>
        <div class="form-group"><label>المبلغ (دج)</label><input id="w-amount" type="number" value="${emp.daily_wage || 0}"></div>
      </div>
      <div class="form-group">
        <label><input type="checkbox" id="w-paid" style="width:auto; margin-left:6px;"> تم استلامها فورًا</label>
      </div>
      <div class="modal-actions">
        <button class="btn btn-secondary" id="cancel">إلغاء</button>
        <button class="btn btn-primary" id="save">إضافة</button>
      </div>
    `);
    document.getElementById('cancel').onclick = () => openEmployeeDetail(id);
    document.getElementById('save').onclick = async () => {
      const paid = document.getElementById('w-paid').checked;
      await window.api.wagesAdd({
        employee_id: id,
        amount: Number(document.getElementById('w-amount').value) || 0,
        wage_date: document.getElementById('w-date').value || todayStr(),
        paid,
        paid_date: paid ? todayStr() : null
      });
      toast('تمت إضافة الأجرة');
      openEmployeeDetail(id);
    };
  };

  modalBox.querySelectorAll('[data-att-del]').forEach(b => b.onclick = async () => {
    await window.api.attendanceDelete(Number(b.dataset.attDel));
    openEmployeeDetail(id);
  });
  modalBox.querySelectorAll('[data-wage-del]').forEach(b => b.onclick = async () => {
    await window.api.wagesDelete(Number(b.dataset.wageDel));
    openEmployeeDetail(id);
  });
  modalBox.querySelectorAll('[data-wage-toggle]').forEach(b => b.onclick = async () => {
    const paid = b.dataset.paid === '1';
    await window.api.wagesTogglePaid({ id: Number(b.dataset.wageToggle), paid: !paid, paid_date: todayStr() });
    openEmployeeDetail(id);
  });
}

async function renderWagesOverview() {
  const body = document.getElementById('employees-body');
  const wages = await window.api.wagesListAll();
  const unpaidTotal = wages.filter(w => !w.paid).reduce((s, w) => s + w.amount, 0);
  const paidTotal = wages.filter(w => w.paid).reduce((s, w) => s + w.amount, 0);

  body.innerHTML = `
    <div class="cards-row">
      <div class="stat-card"><div class="label">إجمالي غير المستلم</div><div class="value bad">${money(unpaidTotal)}</div></div>
      <div class="stat-card"><div class="label">إجمالي المستلم</div><div class="value good">${money(paidTotal)}</div></div>
      <div class="stat-card"><div class="label">عدد السجلات</div><div class="value">${wages.length}</div></div>
    </div>
    ${wages.length === 0 ? `<div class="empty-state"><div class="icon">💰</div>لا توجد أجور مسجلة بعد</div>` : `
      <table>
        <thead><tr><th>العامل</th><th>التاريخ</th><th>المبلغ</th><th>الحالة</th><th></th></tr></thead>
        <tbody>
          ${wages.map(w => `
            <tr>
              <td>${esc(w.employee_name)}</td>
              <td>${w.wage_date}</td>
              <td>${money(w.amount)}</td>
              <td><span class="pill ${w.paid ? 'pill-good' : 'pill-bad'}">${w.paid ? 'مستلمة' : 'لم تُستلم'}</span></td>
              <td><button class="btn btn-secondary btn-sm" data-toggle="${w.id}" data-paid="${w.paid}">${w.paid ? 'إلغاء الاستلام' : 'تأكيد الاستلام'}</button></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `}
  `;
  body.querySelectorAll('[data-toggle]').forEach(b => b.onclick = async () => {
    const paid = b.dataset.paid === '1';
    await window.api.wagesTogglePaid({ id: Number(b.dataset.toggle), paid: !paid, paid_date: todayStr() });
    renderWagesOverview();
  });
}

/* ==================================================================
   صفحة الفواتير
   ================================================================== */
const COMPANIES = {
  sonelgaz: { label: 'سونلغاز', color: '#1E7A3E', logo: 'SONELGAZ' },
  ade: { label: 'الجزائرية للمياه', color: '#1465A8', logo: 'ADE' },
  generic: { label: 'فاتورة عامة (زبون مباشر)', color: '#E8722C', logo: 'ورشة توازي وتوازن' }
};

async function renderInvoicesPage() {
  const invoices = await window.api.invoicesList(searchTerm);
  pageRoot.innerHTML = `
    <div class="toolbar">
      <button class="btn btn-primary" id="new-invoice">+ فاتورة جديدة</button>
    </div>
    ${invoices.length === 0 ? `<div class="empty-state"><div class="icon">🧾</div>لا توجد فواتير بعد</div>` : `
      <table>
        <thead><tr><th>التاريخ</th><th>الجهة</th><th>الزبون</th><th>السيارة</th><th>المجموع</th><th></th></tr></thead>
        <tbody>
          ${invoices.map(inv => `
            <tr>
              <td>${inv.invoice_date}</td>
              <td>${esc(COMPANIES[inv.company]?.label || inv.company)}</td>
              <td>${esc(inv.client_name || '—')}</td>
              <td>${esc(inv.car_number || '—')}</td>
              <td>${money(inv.total)}</td>
              <td>
                <button class="btn btn-secondary btn-sm" data-view="${inv.id}">عرض / طباعة</button>
                <button class="btn btn-danger btn-sm" data-del="${inv.id}">حذف</button>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `}
  `;
  document.getElementById('new-invoice').onclick = openInvoiceBuilder;
  pageRoot.querySelectorAll('[data-view]').forEach(b => b.onclick = () => viewInvoice(Number(b.dataset.view)));
  pageRoot.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
    if (confirm('حذف هذه الفاتورة؟')) {
      await window.api.invoicesDelete(Number(b.dataset.del));
      toast('تم حذف الفاتورة');
      renderInvoicesPage();
    }
  });
}

let invoiceItems = [];

function openInvoiceBuilder() {
  invoiceItems = [{ part_name: '', unit_price: 0, quantity: 1 }];
  openModal(invoiceBuilderHtml());
  bindInvoiceBuilder();
}

function invoiceBuilderHtml() {
  return `
    <h2>فاتورة جديدة</h2>
    <div class="form-row">
      <div class="form-group">
        <label>الجهة</label>
        <select id="inv-company">
          ${Object.entries(COMPANIES).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')}
        </select>
      </div>
      <div class="form-group"><label>رقم الفاتورة (اختياري)</label><input id="inv-number" placeholder="تلقائي إن تُرك فارغًا"></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label>اسم الزبون</label><input id="inv-client"></div>
      <div class="form-group"><label>هاتف الزبون</label><input id="inv-phone"></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label>رقم السيارة</label><input id="inv-car"></div>
      <div class="form-group"><label>نوع السيارة</label><input id="inv-cartype"></div>
    </div>
    <div class="form-group"><label>التاريخ</label><input id="inv-date" type="date" value="${todayStr()}"></div>

    <div style="display:flex; justify-content:space-between; align-items:center; margin:16px 0 8px;">
      <strong style="font-size:14px;">قطع الغيار</strong>
      <button class="btn btn-secondary btn-sm" id="add-item">+ إضافة قطعة</button>
    </div>
    <table class="items-table">
      <thead><tr><th>القطعة</th><th style="width:110px;">السعر</th><th style="width:80px;">العدد</th><th style="width:100px;">المجموع</th><th></th></tr></thead>
      <tbody id="items-body"></tbody>
    </table>
    <div class="items-total">
      <span class="label">المجموع الكلي</span>
      <span class="value" id="inv-total">0 دج</span>
    </div>

    <div class="form-group" style="margin-top:14px;"><label>ملاحظات</label><textarea id="inv-notes" rows="2"></textarea></div>

    <div class="modal-actions">
      <button class="btn btn-secondary" id="cancel">إلغاء</button>
      <button class="btn btn-primary" id="save-print">حفظ وطباعة PDF</button>
    </div>
  `;
}

function renderItemsBody() {
  const tbody = document.getElementById('items-body');
  tbody.innerHTML = invoiceItems.map((it, i) => `
    <tr>
      <td><input data-idx="${i}" data-field="part_name" value="${esc(it.part_name)}" placeholder="اسم القطعة"></td>
      <td><input data-idx="${i}" data-field="unit_price" type="number" value="${it.unit_price}"></td>
      <td><input data-idx="${i}" data-field="quantity" type="number" value="${it.quantity}"></td>
      <td>${money(it.unit_price * it.quantity)}</td>
      <td><button class="btn btn-danger btn-sm" data-remove="${i}">حذف</button></td>
    </tr>
  `).join('');

  tbody.querySelectorAll('input').forEach(inp => inp.oninput = () => {
    const i = Number(inp.dataset.idx);
    const field = inp.dataset.field;
    invoiceItems[i][field] = field === 'part_name' ? inp.value : Number(inp.value);
    updateTotal();
    // إعادة رسم فقط عمود المجموع بدل إعادة كل الصفوف حتى لا يفقد التركيز
    const row = tbody.children[i];
    row.children[3].textContent = money(invoiceItems[i].unit_price * invoiceItems[i].quantity);
  });
  tbody.querySelectorAll('[data-remove]').forEach(b => b.onclick = () => {
    invoiceItems.splice(Number(b.dataset.remove), 1);
    if (invoiceItems.length === 0) invoiceItems.push({ part_name: '', unit_price: 0, quantity: 1 });
    renderItemsBody();
    updateTotal();
  });
}

function updateTotal() {
  const total = invoiceItems.reduce((s, it) => s + (Number(it.unit_price) * Number(it.quantity)), 0);
  document.getElementById('inv-total').textContent = money(total);
}

function bindInvoiceBuilder() {
  renderItemsBody();
  updateTotal();
  document.getElementById('add-item').onclick = () => {
    invoiceItems.push({ part_name: '', unit_price: 0, quantity: 1 });
    renderItemsBody();
  };
  document.getElementById('cancel').onclick = closeModal;
  document.getElementById('save-print').onclick = async () => {
    const validItems = invoiceItems.filter(it => it.part_name.trim() !== '');
    if (validItems.length === 0) return toast('أضف قطعة واحدة على الأقل');

    const data = {
      company: document.getElementById('inv-company').value,
      invoice_number: document.getElementById('inv-number').value.trim(),
      client_name: document.getElementById('inv-client').value.trim(),
      client_phone: document.getElementById('inv-phone').value.trim(),
      car_number: document.getElementById('inv-car').value.trim(),
      car_type: document.getElementById('inv-cartype').value.trim(),
      invoice_date: document.getElementById('inv-date').value || todayStr(),
      notes: document.getElementById('inv-notes').value.trim(),
      items: validItems
    };

    const result = await window.api.invoicesCreate(data);
    toast('تم حفظ الفاتورة');
    closeModal();
    renderInvoicesPage();

    const html = buildInvoiceHtml({ ...data, id: result.id, total: result.total });
    const printRes = await window.api.invoicePrintPdf(html);
    if (printRes.ok) toast('تم حفظ ملف PDF');
  };
}

async function viewInvoice(id) {
  const { invoice, items } = await window.api.invoicesGet(id);
  const html = buildInvoiceHtml({
    ...invoice,
    items: items.map(it => ({ part_name: it.part_name, unit_price: it.unit_price, quantity: it.quantity }))
  });

  openModal(`
    <h2>فاتورة رقم ${invoice.invoice_number || invoice.id}</h2>
    <div style="border:1px solid var(--line); border-radius:10px; overflow:hidden; margin-bottom:16px;">
      <iframe id="inv-frame" style="width:100%; height:420px; border:none; background:#fff;"></iframe>
    </div>
    <div class="modal-actions">
      <button class="btn btn-secondary" id="cancel">إغلاق</button>
      <button class="btn btn-primary" id="print-pdf">طباعة PDF</button>
    </div>
  `);
  const frame = document.getElementById('inv-frame');
  frame.srcdoc = html;
  document.getElementById('cancel').onclick = closeModal;
  document.getElementById('print-pdf').onclick = async () => {
    const res = await window.api.invoicePrintPdf(html);
    if (res.ok) toast('تم حفظ ملف PDF');
  };
}

function buildInvoiceHtml(data) {
  const company = COMPANIES[data.company] || COMPANIES.generic;
  const rows = (data.items || []).map((it, i) => `
    <tr>
      <td style="text-align:center;">${i + 1}</td>
      <td>${esc(it.part_name)}</td>
      <td style="text-align:center;">${it.quantity}</td>
      <td style="text-align:center;">${Number(it.unit_price).toLocaleString('ar-DZ')} دج</td>
      <td style="text-align:center;">${(it.unit_price * it.quantity).toLocaleString('ar-DZ')} دج</td>
    </tr>
  `).join('');
  const total = (data.items || []).reduce((s, it) => s + it.unit_price * it.quantity, 0);

  return `
  <!DOCTYPE html>
  <html lang="ar" dir="rtl">
  <head>
  <meta charset="UTF-8">
  <style>
    * { box-sizing: border-box; }
    body { font-family: 'Segoe UI', Tahoma, Arial, sans-serif; margin: 0; padding: 40px; color: #1B1F24; }
    .header { display:flex; justify-content:space-between; align-items:flex-start; border-bottom: 4px solid ${company.color}; padding-bottom:18px; margin-bottom:26px; }
    .company-badge { background:${company.color}; color:#fff; font-weight:900; font-size:20px; padding:10px 18px; border-radius:8px; }
    .workshop-info { text-align:left; font-size:12px; color:#555; }
    .workshop-info b { font-size:15px; color:#1B1F24; display:block; margin-bottom:4px; }
    h1 { font-size: 22px; margin: 0 0 4px; }
    .meta { display:flex; justify-content:space-between; margin-bottom:22px; font-size:13px; }
    .meta .box { background:#F5F5F5; border-radius:8px; padding:12px 16px; width:47%; }
    .meta .box div { margin-bottom:5px; }
    .meta .box b { color:#333; }
    table { width:100%; border-collapse: collapse; margin-bottom: 24px; }
    th { background:${company.color}; color:#fff; padding:10px; font-size:12.5px; }
    td { padding:9px 10px; border-bottom:1px solid #eee; font-size:13px; }
    .total-box { display:flex; justify-content:flex-end; }
    .total-box .inner { background:#F5F5F5; border-radius:8px; padding:14px 22px; font-size:16px; font-weight:900; min-width:220px; display:flex; justify-content:space-between; }
    .total-box .inner span:last-child { color:${company.color}; }
    .footer { margin-top:40px; text-align:center; font-size:11px; color:#888; border-top:1px solid #eee; padding-top:14px; }
  </style>
  </head>
  <body>
    <div class="header">
      <div class="company-badge">${esc(company.logo)}</div>
      <div class="workshop-info">
        <b>ضياء لتوازي وتوازن العجلات</b>
        فاتورة صيانة وقطع غيار
      </div>
    </div>
    <h1>فاتورة رقم ${esc(data.invoice_number || data.id || '')}</h1>
    <div class="meta">
      <div class="box">
        <div><b>الزبون:</b> ${esc(data.client_name || '—')}</div>
        <div><b>الهاتف:</b> ${esc(data.client_phone || '—')}</div>
      </div>
      <div class="box">
        <div><b>رقم السيارة:</b> ${esc(data.car_number || '—')}</div>
        <div><b>نوع السيارة:</b> ${esc(data.car_type || '—')}</div>
        <div><b>التاريخ:</b> ${esc(data.invoice_date || '')}</div>
      </div>
    </div>
    <table>
      <thead><tr><th>#</th><th>القطعة / الخدمة</th><th>العدد</th><th>سعر الوحدة</th><th>المجموع</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <div class="total-box"><div class="inner"><span>المجموع الكلي</span><span>${total.toLocaleString('ar-DZ')} دج</span></div></div>
    ${data.notes ? `<div style="margin-top:16px; font-size:12.5px; color:#555;"><b>ملاحظات:</b> ${esc(data.notes)}</div>` : ''}
    <div class="footer">شكرًا لثقتكم — ضياء لتوازي وتوازن العجلات</div>
  </body>
  </html>
  `;
}

/* ==================================================================
   صفحة الديون
   ================================================================== */
async function renderDebtsPage() {
  const debts = await window.api.debtsList(searchTerm);
  const totalOwed = debts.filter(d => !d.paid).reduce((s, d) => s + d.price, 0);

  pageRoot.innerHTML = `
    <div class="cards-row">
      <div class="stat-card"><div class="label">إجمالي الديون غير المسددة</div><div class="value bad">${money(totalOwed)}</div></div>
      <div class="stat-card"><div class="label">عدد السجلات</div><div class="value">${debts.length}</div></div>
    </div>
    <div class="toolbar">
      <button class="btn btn-primary" id="add-debt">+ إضافة دين</button>
    </div>
    ${debts.length === 0 ? `<div class="empty-state"><div class="icon">📒</div>لا توجد ديون مسجلة</div>` : `
      <table>
        <thead><tr><th>رقم السيارة</th><th>الاسم</th><th>الهاتف</th><th>ما تم تغييره</th><th>السعر</th><th>التاريخ</th><th>الحالة</th><th></th></tr></thead>
        <tbody>
          ${debts.map(d => `
            <tr>
              <td>${esc(d.car_number)}</td>
              <td>${esc(d.client_name)}</td>
              <td>${esc(d.phone || '—')}</td>
              <td>${esc(d.work_description || '—')}</td>
              <td>${money(d.price)}</td>
              <td>${d.debt_date}</td>
              <td><span class="pill ${d.paid ? 'pill-good' : 'pill-bad'}">${d.paid ? 'مسدد' : 'غير مسدد'}</span></td>
              <td>
                <button class="btn btn-secondary btn-sm" data-toggle="${d.id}" data-paid="${d.paid}">${d.paid ? 'إلغاء التسديد' : 'تسديد'}</button>
                <button class="btn btn-secondary btn-sm" data-edit="${d.id}">تعديل</button>
                <button class="btn btn-danger btn-sm" data-del="${d.id}">حذف</button>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `}
  `;

  document.getElementById('add-debt').onclick = () => openDebtForm();
  pageRoot.querySelectorAll('[data-toggle]').forEach(b => b.onclick = async () => {
    const paid = b.dataset.paid === '1';
    await window.api.debtsTogglePaid({ id: Number(b.dataset.toggle), paid: !paid, paid_date: todayStr() });
    renderDebtsPage();
  });
  pageRoot.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
    if (confirm('حذف هذا الدين؟')) {
      await window.api.debtsDelete(Number(b.dataset.del));
      toast('تم الحذف');
      renderDebtsPage();
    }
  });
  pageRoot.querySelectorAll('[data-edit]').forEach(b => b.onclick = async () => {
    const debts = await window.api.debtsList('');
    const d = debts.find(x => x.id === Number(b.dataset.edit));
    openDebtForm(d);
  });
}

function openDebtForm(debt) {
  const isEdit = !!debt;
  openModal(`
    <h2>${isEdit ? 'تعديل دين' : 'إضافة دين جديد'}</h2>
    <div class="form-row">
      <div class="form-group"><label>رقم السيارة</label><input id="d-car" value="${esc(debt?.car_number || '')}"></div>
      <div class="form-group"><label>اسم الزبون</label><input id="d-name" value="${esc(debt?.client_name || '')}"></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label>رقم الهاتف</label><input id="d-phone" value="${esc(debt?.phone || '')}"></div>
      <div class="form-group"><label>السعر (دج)</label><input id="d-price" type="number" value="${debt?.price || 0}"></div>
    </div>
    <div class="form-group"><label>ما الذي تم تغييره / إصلاحه</label><textarea id="d-desc" rows="2">${esc(debt?.work_description || '')}</textarea></div>
    <div class="form-group"><label>التاريخ</label><input id="d-date" type="date" value="${debt?.debt_date || todayStr()}"></div>
    <div class="modal-actions">
      <button class="btn btn-secondary" id="cancel">إلغاء</button>
      <button class="btn btn-primary" id="save">${isEdit ? 'حفظ' : 'إضافة'}</button>
    </div>
  `);
  document.getElementById('cancel').onclick = closeModal;
  document.getElementById('save').onclick = async () => {
    const car_number = document.getElementById('d-car').value.trim();
    const client_name = document.getElementById('d-name').value.trim();
    if (!car_number || !client_name) return toast('أدخل رقم السيارة واسم الزبون على الأقل');
    const data = {
      id: debt?.id,
      car_number, client_name,
      phone: document.getElementById('d-phone').value.trim(),
      price: Number(document.getElementById('d-price').value) || 0,
      work_description: document.getElementById('d-desc').value.trim(),
      debt_date: document.getElementById('d-date').value || todayStr()
    };
    if (isEdit) await window.api.debtsUpdate(data);
    else await window.api.debtsAdd(data);
    toast(isEdit ? 'تم الحفظ' : 'تمت الإضافة');
    closeModal();
    renderDebtsPage();
  };
}

/* ============ تهريب HTML ============ */
function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

/* ============ بدء التشغيل ============ */
renderPage();
