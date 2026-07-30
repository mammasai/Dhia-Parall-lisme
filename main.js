const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

let db;
let dbPath;
let mainWindow;

/* ==================================================================
   طبقة تخزين بسيطة تعتمد على ملف JSON واحد (بلا أي تصريف/compile)
   ================================================================== */
const EMPTY_DB = {
  employees: [],
  attendance: [],
  wages: [],
  invoices: [],
  invoice_items: [],
  debts: [],
  seq: { employees: 0, attendance: 0, wages: 0, invoices: 0, invoice_items: 0, debts: 0 }
};

function loadDb() {
  if (fs.existsSync(dbPath)) {
    try {
      const raw = fs.readFileSync(dbPath, 'utf-8');
      const parsed = JSON.parse(raw);
      return { ...structuredClone(EMPTY_DB), ...parsed };
    } catch (err) {
      console.error('تعذرت قراءة قاعدة البيانات، سيتم إنشاء نسخة جديدة', err);
      try { fs.copyFileSync(dbPath, dbPath + '.corrupted-' + Date.now()); } catch (_) {}
    }
  }
  return structuredClone(EMPTY_DB);
}

function saveDb() {
  fs.writeFileSync(dbPath, JSON.stringify(db, null, 2), 'utf-8');
}

function nextId(table) {
  db.seq[table] = (db.seq[table] || 0) + 1;
  return db.seq[table];
}

function initDb() {
  const userDataPath = app.getPath('userData');
  if (!fs.existsSync(userDataPath)) fs.mkdirSync(userDataPath, { recursive: true });
  dbPath = path.join(userDataPath, 'workshop-data.json');
  db = loadDb();
  saveDb();
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 1024,
    minHeight: 700,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  // mainWindow.webContents.openDevTools();
}

app.whenReady().then(() => {
  initDb();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

/* ---------------- IPC: العمال Employees ---------------- */
ipcMain.handle('employees:list', () => {
  return [...db.employees].sort((a, b) => a.name.localeCompare(b.name, 'ar'));
});

ipcMain.handle('employees:add', (e, data) => {
  const emp = {
    id: nextId('employees'),
    name: data.name,
    phone: data.phone || '',
    position: data.position || '',
    daily_wage: Number(data.daily_wage) || 0,
    notes: data.notes || '',
    created_at: new Date().toISOString()
  };
  db.employees.push(emp);
  saveDb();
  return { id: emp.id };
});

ipcMain.handle('employees:update', (e, data) => {
  const emp = db.employees.find(x => x.id === data.id);
  if (emp) {
    Object.assign(emp, {
      name: data.name,
      phone: data.phone || '',
      position: data.position || '',
      daily_wage: Number(data.daily_wage) || 0,
      notes: data.notes || ''
    });
    saveDb();
  }
  return { ok: true };
});

ipcMain.handle('employees:delete', (e, id) => {
  db.employees = db.employees.filter(x => x.id !== id);
  db.attendance = db.attendance.filter(x => x.employee_id !== id);
  db.wages = db.wages.filter(x => x.employee_id !== id);
  saveDb();
  return { ok: true };
});

/* ---------------- IPC: الحضور Attendance ---------------- */
ipcMain.handle('attendance:listByEmployee', (e, employeeId) => {
  return db.attendance
    .filter(a => a.employee_id === employeeId)
    .sort((a, b) => (a.work_date < b.work_date ? 1 : -1));
});

ipcMain.handle('attendance:add', (e, data) => {
  const rec = {
    id: nextId('attendance'),
    employee_id: data.employee_id,
    work_date: data.work_date,
    time_in: data.time_in || '',
    time_out: data.time_out || ''
  };
  db.attendance.push(rec);
  saveDb();
  return { id: rec.id };
});

ipcMain.handle('attendance:update', (e, data) => {
  const rec = db.attendance.find(x => x.id === data.id);
  if (rec) {
    Object.assign(rec, { work_date: data.work_date, time_in: data.time_in || '', time_out: data.time_out || '' });
    saveDb();
  }
  return { ok: true };
});

ipcMain.handle('attendance:delete', (e, id) => {
  db.attendance = db.attendance.filter(x => x.id !== id);
  saveDb();
  return { ok: true };
});

/* ---------------- IPC: الأجور Wages ---------------- */
ipcMain.handle('wages:listByEmployee', (e, employeeId) => {
  return db.wages
    .filter(w => w.employee_id === employeeId)
    .sort((a, b) => (a.wage_date < b.wage_date ? 1 : -1));
});

ipcMain.handle('wages:listAll', () => {
  return db.wages
    .map(w => {
      const emp = db.employees.find(x => x.id === w.employee_id);
      return { ...w, employee_name: emp ? emp.name : 'عامل محذوف' };
    })
    .sort((a, b) => {
      if (a.paid !== b.paid) return a.paid ? 1 : -1;
      return a.wage_date < b.wage_date ? 1 : -1;
    });
});

ipcMain.handle('wages:add', (e, data) => {
  const rec = {
    id: nextId('wages'),
    employee_id: data.employee_id,
    amount: Number(data.amount) || 0,
    wage_date: data.wage_date,
    paid: data.paid ? 1 : 0,
    paid_date: data.paid ? (data.paid_date || null) : null,
    notes: data.notes || ''
  };
  db.wages.push(rec);
  saveDb();
  return { id: rec.id };
});

ipcMain.handle('wages:togglePaid', (e, data) => {
  const rec = db.wages.find(x => x.id === data.id);
  if (rec) {
    rec.paid = data.paid ? 1 : 0;
    rec.paid_date = data.paid ? (data.paid_date || null) : null;
    saveDb();
  }
  return { ok: true };
});

ipcMain.handle('wages:delete', (e, id) => {
  db.wages = db.wages.filter(x => x.id !== id);
  saveDb();
  return { ok: true };
});

/* ---------------- IPC: الفواتير Invoices ---------------- */
ipcMain.handle('invoices:list', (e, search) => {
  let list = [...db.invoices];
  if (search) {
    const q = search.toLowerCase();
    list = list.filter(inv =>
      (inv.client_name || '').toLowerCase().includes(q) ||
      (inv.car_number || '').toLowerCase().includes(q) ||
      (inv.invoice_number || '').toLowerCase().includes(q) ||
      (inv.company || '').toLowerCase().includes(q)
    );
  }
  return list.sort((a, b) => (a.invoice_date < b.invoice_date ? 1 : -1));
});

ipcMain.handle('invoices:get', (e, id) => {
  const invoice = db.invoices.find(x => x.id === id);
  const items = db.invoice_items.filter(x => x.invoice_id === id);
  return { invoice, items };
});

ipcMain.handle('invoices:create', (e, data) => {
  const total = (data.items || []).reduce((sum, it) => sum + (Number(it.unit_price) * Number(it.quantity)), 0);
  const invoice = {
    id: nextId('invoices'),
    company: data.company,
    invoice_number: data.invoice_number || '',
    client_name: data.client_name || '',
    client_phone: data.client_phone || '',
    car_number: data.car_number || '',
    car_type: data.car_type || '',
    invoice_date: data.invoice_date,
    total,
    notes: data.notes || ''
  };
  db.invoices.push(invoice);

  for (const it of (data.items || [])) {
    db.invoice_items.push({
      id: nextId('invoice_items'),
      invoice_id: invoice.id,
      part_name: it.part_name,
      unit_price: Number(it.unit_price),
      quantity: Number(it.quantity)
    });
  }
  saveDb();
  return { id: invoice.id, total };
});

ipcMain.handle('invoices:delete', (e, id) => {
  db.invoices = db.invoices.filter(x => x.id !== id);
  db.invoice_items = db.invoice_items.filter(x => x.invoice_id !== id);
  saveDb();
  return { ok: true };
});

/* ---------------- IPC: الديون Debts ---------------- */
ipcMain.handle('debts:list', (e, search) => {
  let list = [...db.debts];
  if (search) {
    const q = search.toLowerCase();
    list = list.filter(d =>
      (d.car_number || '').toLowerCase().includes(q) ||
      (d.client_name || '').toLowerCase().includes(q) ||
      (d.phone || '').toLowerCase().includes(q)
    );
  }
  return list.sort((a, b) => {
    if (a.paid !== b.paid) return a.paid ? 1 : -1;
    return a.debt_date < b.debt_date ? 1 : -1;
  });
});

ipcMain.handle('debts:add', (e, data) => {
  const rec = {
    id: nextId('debts'),
    car_number: data.car_number,
    client_name: data.client_name,
    phone: data.phone || '',
    price: Number(data.price) || 0,
    work_description: data.work_description || '',
    debt_date: data.debt_date,
    paid: data.paid ? 1 : 0,
    paid_date: data.paid ? (data.paid_date || null) : null
  };
  db.debts.push(rec);
  saveDb();
  return { id: rec.id };
});

ipcMain.handle('debts:update', (e, data) => {
  const rec = db.debts.find(x => x.id === data.id);
  if (rec) {
    Object.assign(rec, {
      car_number: data.car_number,
      client_name: data.client_name,
      phone: data.phone || '',
      price: Number(data.price) || 0,
      work_description: data.work_description || '',
      debt_date: data.debt_date
    });
    saveDb();
  }
  return { ok: true };
});

ipcMain.handle('debts:togglePaid', (e, data) => {
  const rec = db.debts.find(x => x.id === data.id);
  if (rec) {
    rec.paid = data.paid ? 1 : 0;
    rec.paid_date = data.paid ? (data.paid_date || null) : null;
    saveDb();
  }
  return { ok: true };
});

ipcMain.handle('debts:delete', (e, id) => {
  db.debts = db.debts.filter(x => x.id !== id);
  saveDb();
  return { ok: true };
});

/* ---------------- طباعة الفاتورة PDF ---------------- */
ipcMain.handle('invoice:printPdf', async (e, html) => {
  const printWin = new BrowserWindow({ show: false, webPreferences: { offscreen: true } });
  await printWin.loadURL('data:text/html;charset=UTF-8,' + encodeURIComponent(html));

  const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
    title: 'حفظ الفاتورة',
    defaultPath: `فاتورة-${Date.now()}.pdf`,
    filters: [{ name: 'PDF', extensions: ['pdf'] }]
  });

  if (canceled || !filePath) {
    printWin.destroy();
    return { ok: false };
  }

  const pdfData = await printWin.webContents.printToPDF({
    printBackground: true,
    pageSize: 'A4',
    margins: { top: 0, bottom: 0, left: 0, right: 0 }
  });
  fs.writeFileSync(filePath, pdfData);
  printWin.destroy();
  return { ok: true, path: filePath };
});
